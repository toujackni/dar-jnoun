// Deux façons de relier les téléphones, même protocole :
//  - NetLink : par internet (Android + iPhone). Direct de téléphone à téléphone si le réseau l'accepte (PeerJS),
//    sinon en passant par un serveur de messages public (MQTT), qui marche aussi en 4G.
//    Sur le serveur public tout est chiffré (AES-GCM) avec une clé tirée du code de la partie.
//  - LanLink : l'app Android de l'hôte sert de relais sur le Wi-Fi ou le partage de connexion (sans internet)
import { Host } from './game.js';
const token = (() => { let t; try { t = sessionStorage.jnounToken; if (!t) sessionStorage.jnounToken = t = rnd(); } catch { t = rnd(); } return t; })();
function rnd() { return [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); }

const PRE = 'dar-l-jnoun-1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX_PEERS = 11;
const BROKERS = window.JNOUN_MQTT || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const newCode = () => [...crypto.getRandomValues(new Uint32Array(5))].map(n => ABC[n % ABC.length]).join('');
const te = new TextEncoder(), td = new TextDecoder(), err = m => new Error(m), wait = ms => new Promise(r => setTimeout(r, ms));
// un tuyau entre l'hôte et un joueur, quel que soit le moyen de transport
class Chan {
  constructor(send, end) { this.tx = send; this.end = end; this.up = true; this.seen = Date.now(); }
  send(o) { if (this.up) try { this.tx(o); } catch {} }
  got(d) { this.seen = Date.now(); if (d && typeof d === 'object') this.ondata && this.ondata(d); }
  close() { if (this.up) { this.up = false; setTimeout(this.end, 300); } } // laisse partir le dernier message
  lost() { if (this.up) { this.up = false; this.end(); this.onclose && this.onclose(); } }
}
const keys = new Map(); // code -> { id public, clé }
const secret = code => { if (!keys.has(code)) keys.set(code, (async () => {
  const k = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(PRE), iterations: 150000 }, k, 384));
  return { id: PRE + [...b.slice(32)].map(v => v.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
})()); return keys.get(code); };
// chiffre et déchiffre en gardant l'ordre des messages
function sealer(key) {
  let a = Promise.resolve(), b = Promise.resolve();
  return { seal(o, f) { a = a.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), d = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(o)))), r = new Uint8Array(12 + d.length); r.set(iv); r.set(d, 12); f(r); }).catch(() => {}); },
    open(u, f) { b = b.then(async () => { let o; try { o = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12)))); } catch { return; } f(o); }).catch(() => {}); } };
}
// ---- direct (WebRTC) ----
let libP; const lib = () => window.Peer ? Promise.resolve() : libP ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'peer.js'; s.onload = ok; s.onerror = () => { libP = null; no(err('net')); }; document.head.append(s); });
const popt = () => ({ config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] }, ...window.JNOUN_PEER });
const wrap = (c, end) => { const x = new Chan(o => c.open && c.send(o), end); c.on('data', d => x.got(d)); c.on('close', () => x.lost()); c.on('error', () => x.lost()); return x; };
async function peerHost(code, welcome) {
  await lib(); const { id } = await secret(code); return new Promise((ok, no) => {
    let stop = 0, on = 0; const p = new window.Peer(id, popt()), off = () => { stop = 1; setTimeout(() => p.destroy(), 400); }, to = setTimeout(() => { if (!on) { off(); no(err('net')); } }, 15000);
    p.on('open', () => { on = 1; clearTimeout(to); ok(off); });
    p.on('error', e => { if (!on) { clearTimeout(to); off(); no(err(e.type === 'unavailable-id' ? 'taken' : 'net')); } });
    p.on('disconnected', () => { if (on && !stop) setTimeout(() => { if (!stop && !p.destroyed && p.disconnected) try { p.reconnect(); } catch {} }, 3000); });
    p.on('connection', c => welcome(wrap(c, () => { try { c.close(); } catch {} })));
  });
}
async function peerJoin(code) {
  await lib(); const { id } = await secret(code); return new Promise((ok, no) => {
    let done = 0; const p = new window.Peer(popt()), fail = m => { if (!done) { done = 1; clearTimeout(to); p.destroy(); no(err(m)); } }, to = setTimeout(() => fail('net'), 14000);
    p.on('error', e => fail(e.type === 'peer-unavailable' ? 'nocode' : 'net'));
    p.on('open', () => { const c = p.connect(id, { reliable: true, serialization: 'json' }), x = wrap(c, () => p.destroy()); c.on('open', () => { if (!done) { done = 1; clearTimeout(to); ok(x); } }); c.on('close', () => fail('net')); });
  });
}
// ---- par serveur de messages (MQTT 3.1.1 sur WebSocket, le strict nécessaire) ----
const str = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function mqtt(url, topics, onmsg, onclose) {
  return new Promise((ok, no) => {
    let on = 0, buf = new Uint8Array(0), beat; const ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer';
    const pkt = (h, body) => { const l = []; let n = body.length; do { let x = n % 128; n = n >> 7; if (n) x |= 128; l.push(x); } while (n); const o = new Uint8Array(1 + l.length + body.length); o[0] = h; o.set(l, 1); o.set(body, 1 + l.length); if (ws.readyState === 1) ws.send(o); };
    const to = setTimeout(() => ws.close(), 9000), api = { pub(t, o) { const a = str(t), b = o, x = new Uint8Array(a.length + b.length); x.set(a); x.set(b, a.length); pkt(0x30, x); }, close() { onclose = null; clearInterval(beat); ws.close(); } };
    ws.onopen = () => pkt(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('hr' + rnd().slice(0, 18))]);
    ws.onclose = () => { clearTimeout(to); clearInterval(beat); if (!on) no(err('net')); else onclose && onclose(); };
    ws.onmessage = e => {
      const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length); all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) {
        let i = 1, n = 0, k = 1, b; if (buf.length < 2) return; do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) * k; k *= 128; } while (b & 128); if (buf.length < i + n) return;
        const type = buf[0] >> 4, body = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (type === 2) { if (body[1]) return ws.close(); pkt(0x82, [0, 1, ...topics.flatMap(t => [...str(t), 0])]); }
        else if (type === 9) { on = 1; clearTimeout(to); beat = setInterval(() => pkt(0xc0, []), 20000); ok(api); }
        else if (type === 3) { const l = body[0] << 8 | body[1]; onmsg(body.slice(2 + l)); }
      }
    };
  });
}
const mqHost = url => async (code, welcome) => {
  const { id: at, key } = await secret(code), z = sealer(key); let stop = 0, m; const cs = new Map(), pub = (t, o) => z.seal(o, u => m && m.pub(at + t, u));
  const on = d => {
    if (!d || typeof d.c !== 'string' || d.c.length > 40) return; let x = cs.get(d.c);
    if (!x) { if (cs.size > 40 || d.m && d.m.t === 'bye') return; const c = d.c; x = new Chan(o => pub('/c/' + c, o), () => cs.delete(c)); x.all = o => pub('/a', o); x.url = url; cs.set(c, x); welcome(x); }
    x.got(d.m);
  };
  const dial = async () => { m = await mqtt(url, [at + '/h'], u => z.open(u, on), () => { m = null; again(); }); if (stop) m.close(); }, again = () => { if (!stop) setTimeout(() => { if (!stop) dial().catch(again); }, 3000); };
  await dial(); return () => { stop = 1; setTimeout(() => m && m.close(), 700); };
};
const mqJoin = url => async code => {
  const { id: at, key } = await secret(code), z = sealer(key), id = rnd(); let x, hi; const first = new Promise(r => hi = r);
  const m = await mqtt(url, [at + '/c/' + id, at + '/a'], u => z.open(u, d => { if (d.t !== 'd') hi(); x.got(d); }), () => x.lost()); x = new Chan(o => z.seal({ c: id, m: o }, u => m.pub(at + '/h', u)), () => m.close());
  for (let i = 0; i < 6; i++) { x.send({ t: 'ping' }); if (await Promise.race([first.then(() => 1), wait(900)])) return x; } x.close(); throw err('nocode');
};

class NetLink {
  constructor(host, code) { this.host = host; this.code = code || ''; this.peers = new Map(); this.next = 1; }
  open() { this.drop(); return this.host ? this.serve() : this.enter(); }
  async serve() {
    const fixed = this.code; for (let i = 0; i < 4; i++) {
      const code = fixed || newCode(), all = new Set(), off = new Set(); let taken = 0, dead = 0; const add = stop => dead ? stop() : off.add(stop), kill = () => { dead = 1; off.forEach(f => f()); };
      const tries = [peerHost, ...BROKERS.map(mqHost)].map(f => f(code, c => this.welcome(c, all)).then(add, e => { if (e.message === 'taken') taken = 1; throw e; }));
      if (fixed) tries.forEach(t => t.catch(() => {}));
      try { await Promise.any(tries); } catch { kill(); if (taken) { if (fixed) await wait(1500); continue; } throw err('net'); }
      await Promise.race([Promise.allSettled(tries), wait(2000)]); if (taken && !fixed) { kill(); continue; }
      this.code = code; this.off = kill; this.beat = setInterval(() => { for (const c of all) if (Date.now() - c.seen > 15000) c.lost(); }, 3000); return;
    }
    throw err('net');
  }
  async enter() {
    // le direct est plus rapide : on lui laisse 3,5 s d'avance, puis on prend le premier qui répond
    const direct = peerJoin(this.code), relay = Promise.any(BROKERS.map(u => mqJoin(u)(this.code)));
    direct.catch(() => {}); relay.catch(() => {});
    const pick = async () => { const d = await Promise.race([direct.catch(() => null), wait(3500)]); return d || Promise.any([direct, relay]); };
    let c; try { c = await pick(); } catch { const no = (await Promise.allSettled([direct, ...[relay.catch(e => { throw (e.errors || [e]).find(x => x.message === 'nocode') || err('net'); })]])).some(r => r.reason && r.reason.message === 'nocode'); throw err(no ? 'nocode' : 'net'); }
    for (const p of [direct, relay]) p.then(x => { if (x !== c) x.close(); }, () => {});
    this.c = c; c.ondata = d => { if (d.t !== 'pong') this.onmsg(d); }; c.onclose = () => { if (this.c === c) { this.drop(); this.onclose(); } };
    c.seen = Date.now(); this.beat = setInterval(() => { if (Date.now() - c.seen > 9000) return c.lost(); c.send({ t: 'ping' }); }, 2500);
  }
  welcome(c, all) {
    let id = 0; all.add(c);
    c.ondata = d => {
      if (d.t === 'ping') c.send({ t: 'pong' });
      else if (d.t === 'join' && !id) { if (this.peers.size >= MAX_PEERS) return c.send({ t: 'err', e: 'full' }); id = this.next++; this.peers.set(id, c); c.send({ t: 'joined' }); }
      else if (d.t === 'up' && id) this.onmsg({ t: 'from', id, d: d.d });
      else if (d.t === 'bye' && id) { this.gone(id, true); id = 0; c.close(); all.delete(c); }
    };
    c.onclose = () => { all.delete(c); if (id) this.gone(id); };
  }
  gone(id, bye) { if (this.peers.delete(id)) this.onmsg({ t: 'gone', id, bye }); }
  send(o) {
    if (!this.host) return this.c && this.c.send(o);
    if (o.t === 'host') setTimeout(() => this.onmsg({ t: 'hosted', code: this.code }), 0);
    else if (o.t === 'down') { if (o.to == null) { const done = new Set(); for (const c of this.peers.values()) { if (!c.all) c.send({ t: 'd', d: o.d }); else if (!done.has(c.url)) { done.add(c.url); c.all({ t: 'd', d: o.d }); } } } else { const c = this.peers.get(o.to); if (c) c.send({ t: 'd', d: o.d }); } }
    else if (o.t === 'bye') for (const c of this.peers.values()) c.send({ t: 'hostgone' });
  }
  drop() { clearInterval(this.beat); if (this.c) { const c = this.c; this.c = null; c.close(); } if (this.off) { this.off(); this.off = null; } this.peers.clear(); }
  close() { this.drop(); }
}
let lanSink = null;
window.__lan = (k, d) => { if (lanSink) lanSink(k, d); };
class LanLink {
  constructor(ip) { this.ip = ip; }
  open() {
    return new Promise((ok, no) => {
      let up = 0;
      lanSink = (k, d) => {
        if (k === 'open') { up = 1; ok(); }
        else if (k === 'msg') { let o; try { o = JSON.parse(d); } catch { return; } this.onmsg(o); }
        else if (k === 'close') { lanSink = null; up ? this.onclose() : no(new Error('net')); }
      };
      window.JnounNative.connect(this.ip);
    });
  }
  send(o) { window.JnounNative.send(JSON.stringify(o)); }
  close() { lanSink = null; window.JnounNative.close(); }
}

export class Session {
  // on(event, data) : 'msg' | 'code' | 'net' | 'over' | 'host'
  constructor(on) { this.on = on; this.id = 0; this.code = ''; this.dead = false; this.backup = null; }
  async start(kind, { ip, code, name, host }) {
    this.host = host; this.name = name; this.code = code || ''; this.kind = kind; this.ip = ip;
    if (kind === 'solo') { this.game = new Host((to, d) => { if (to === null || to === 'me') this.local(d); }); this.game.join('me', { token, name }, true); return; }
    if (kind === 'lan' && host) window.JnounNative.serve(name); this.wire(host); await this.link.open(); if (this.dead) return this.link.close();
    const first = new Promise((ok, no) => { this.ok = ok; this.no = no; }), to = setTimeout(() => this.no(new Error('net')), 15000);
    this.hello(); try { await first; } finally { clearTimeout(to); }
  }
  wire(host) { const l = this.link = this.kind === 'lan' ? new LanLink(this.ip) : new NetLink(host, this.code); l.onmsg = d => { if (this.link === l) this.recv(d); }; l.onclose = () => { if (this.link === l) this.lost(); }; if (host && !this.game) this.game = new Host((to, d) => { if (to === null || to === 'me') this.local(d); if (to !== 'me') this.link.send({ t: 'down', to, d }); }); }
  hello() { this.link.send(this.host ? { t: 'host' } : { t: 'join', code: this.code }); }
  recv(d) {
    switch (d.t) {
      case 'hosted': this.code = d.code; if (!this.id || this.took) { this.took = 0; this.game.join('me', { token, name: this.name }, true); } this.on('code', d.code); this.on('net', true); this.keep(); return this.ok && this.ok();
      case 'joined': return this.link.send({ t: 'up', d: { t: 'join', token, name: this.name } });
      case 'from': return this.game && this.game.on(d.id, d.d);
      case 'gone': return this.game && this.game.gone(d.id, d.bye);
      case 'd': return this.local(d.d);
      case 'err': this.no && this.no(new Error(d.e)); if (this.id) this.finish(d.e); return;
      case 'hostgone': return this.kind === 'lan' ? this.finish('hostgone') : this.lost(1);
    }
  }
  // l'hôte confie une copie de la partie au premier joueur connecté, au cas où il partirait
  keep() { clearInterval(this.kt); if (this.kind === 'web') this.kt = setInterval(() => { const g = this.game; if (!g || this.dead) return; const h = g.p.find(p => p.on && p.conn != null && p.conn !== 'me'); if (h) g.out(h.conn, g.dump()); }, 2500); }
  local(d) {
    if (!d || this.dead) return;
    if (d.t === 'bk') { this.backup = d; this.bkAt = Date.now(); return; }
    if (d.t === 'you') { this.id = d.id; this.on('net', true); this.ok && this.ok(); this.on('msg', d); }
    else if (d.t === 'no') { this.no && this.no(new Error(d.e)); if (this.id) this.finish(d.e); }
    else this.on('msg', d);
  }
  send(d) { if (this.host) this.game && this.game.on('me', d); else this.link && this.link.send({ t: 'up', d }); }
  async lost(left) {
    if (this.dead || this.busy) return; this.busy = 1; this.on('net', false);
    if (this.host && this.kind === 'lan') return this.finish('net');
    const end = Date.now() + 45000, heir = !this.host && this.kind === 'web' && this.backup && Date.now() - this.bkAt < 60000; this.link && this.link.close(); let n = 0, away = left;
    while (!this.dead && Date.now() < end) {
      // l'héritier reprend tout de suite si l'hôte a quitté, si le code ne répond plus, ou après deux essais ratés
      if (heir && (away || n >= 2)) { try { this.host = true; this.game = null; this.wire(true); await this.link.open(); if (this.dead) return this.link.close(); this.game.load(this.backup); this.backup = null; this.took = 1; this.busy = 0; this.hello(); this.on('host'); return; } catch { this.host = false; if (this.game) this.game.close(); this.game = null; left = away = 0; n = -3; } }
      try { this.wire(false); if (left) await wait(1800); const l = this.link; await Promise.race([l.open(), wait(8500).then(() => { throw err('net'); })]); if (this.dead) return l.close(); this.busy = 0; this.hello(); return; } catch (e) { const l = this.link; this.link = null; l && l.close(); n++; if (e.message === 'nocode' && n > -2) away = 1; await new Promise(r => setTimeout(r, 1000)); }
    }
    this.finish('hostgone');
  }
  finish(why) { if (this.dead) return; this.leave(); this.on('over', why); }
  leave() { this.dead = true; clearInterval(this.kt); if (this.host && this.kind === 'web' && this.game && this.link) { const h = this.game.p.find(p => p.on && p.conn != null && p.conn !== 'me'); if (h) this.game.out(h.conn, this.game.dump()); } this.game && this.game.close(); try { this.link && this.link.send({ t: 'bye' }); this.link && this.link.close(); } catch {} if (this.kind === 'lan' && this.host) window.JnounNative.stop(); }
}
