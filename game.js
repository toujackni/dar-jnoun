// Règles et robots. Tourne chez l'hôte : c'est lui qui connaît les rôles, les clés et qui valide tout.
import { SPOTS, DOORS, EXIT, BELL, START, W, move, blocked, sees, path, roomAt } from './map.js';
export const MAX = 8, FILL = 6, KEYS = 5, SPEED = 3.3, HUNT_SPEED = 4.3, HUNT = 9000, KILL_CD = 22000, DARK = 12000, DARK_CD = 42000, LOCK = 11000, LOCK_CD = 26000, STUN = 3500, MEET = 70000, SEARCH = 2100, REACH = 1.15, SALT_R = 2.7, KILL_R = 1.15, LIGHT = 6.6, LIGHT_J = 8.6, LIGHT_DARK = 3;
export const NIGHTS = [6, 8, 10];
const BOTS = ['Zineb', 'Hamza', 'Salma', 'Driss', 'Nora', 'Simo', 'Hiba', 'Anas'];
export const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
const rnd = a => a[Math.floor(Math.random() * a.length)], dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const near = (p, s) => Math.hypot(Math.max(s.x - p.x, 0, p.x - s.x - s.w), Math.max(s.y - p.y, 0, p.y - s.y - s.h));

export class Host {
  // out(to, message) : to = null pour tout le monde
  constructor(out) { this.out = out; this.p = []; this.ph = 'lobby'; this.night = 8; this.bots = true; this.next = 1; this.reset(); this.last = Date.now(); this.tick = setInterval(() => this.step(), 50); this.n = 0; }
  reset() { this.end = 0; this.placed = 0; this.keys = new Set(); this.done = new Set(); this.locks = []; this.dark = 0; this.bodies = []; this.ep = (this.ep || 0) + 1; this.meet = null; this.win = null; this.until = 0; this.over = 0; }
  close() { clearInterval(this.tick); }

  // ---- ce que chacun reçoit ----
  state() {
    const now = Date.now(), show = this.ph === 'end';
    return { t: 'st', ph: this.ph, night: this.night, bots: this.bots, left: Math.max(0, (this.ph === 'play' ? this.end : this.until) - now), total: this.night * 60000, placed: this.placed, done: [...this.done], locks: this.locks.map(l => l.i), dark: Math.max(0, this.dark - now), bodies: this.bodies.map(b => ({ id: b.id, x: b.x, y: b.y })), ep: this.ep, win: this.win,
      meet: this.meet && { by: this.meet.by, body: this.meet.body, voted: Object.keys(this.meet.votes).map(Number), res: this.meet.res },
      players: this.p.map(p => ({ id: p.id, name: p.name, c: p.c, bot: p.bot, on: p.on, host: p.host, alive: p.alive, out: p.escaped, bell: p.bell, role: show || (this.meet && this.meet.res && this.meet.res.id === p.id) ? p.role : undefined })) };
  }
  push() { this.out(null, this.state()); }
  mine(p) { if (p.conn == null) return; const n = Date.now(); this.out(p.conn, { t: 'me', id: p.id, role: this.ph === 'lobby' ? null : p.role, keys: p.keys, salt: p.salt, form: Math.max(0, p.form - n), kill: Math.max(0, p.killAt - n), darkCd: Math.max(0, p.darkAt - n), lockCd: Math.max(0, p.lockAt - n), stun: Math.max(0, p.stun - n) }); }
  snap() { const n = Date.now(); return { t: 's', ep: this.ep, p: this.p.filter(p => !p.escaped).map(p => [p.id, Math.round(p.x * 50), Math.round(p.y * 50), p.dir, (p.mv ? 1 : 0) | (p.form > n ? 2 : 0) | (p.stun > n ? 4 : 0) | (p.busy > n ? 8 : 0)]) }; }
  say(ev) { this.out(null, { t: 'ev', ...ev }); }

  // ---- arrivée et départ ----
  add(o) {
    const used = new Set(this.p.map(p => p.c)); let c = 0; while (used.has(c)) c++;
    const p = { id: this.next++, c, bot: false, on: true, host: false, conn: null, token: '', role: 'human', alive: true, escaped: false, keys: 0, salt: 0, form: 0, killAt: 0, darkAt: 0, lockAt: 0, stun: 0, busy: 0, bell: 1, x: 23, y: 20, dir: 0, mv: false, seen: 0, ...o };
    this.p.push(p); return p;
  }
  join(conn, d, host = false) {
    const token = String(d.token || '').slice(0, 40); if (!token) return; let p = this.p.find(p => p.token === token);
    if (p) { p.conn = conn; p.on = true; p.bot = false; if (host) p.host = true; }
    else {
      if (this.ph !== 'lobby') return this.out(conn, { t: 'no', e: 'started' }); if (this.p.filter(p => !p.bot).length >= MAX) return this.out(conn, { t: 'no', e: 'full' });
      let name = clean(d.name, 12) || 'Joueur ' + this.next, base = name, i = 2; while (this.p.some(q => q.name === name)) name = base.slice(0, 10) + ' ' + i++;
      p = this.add({ token, conn, name, host });
    }
    this.out(conn, { t: 'you', id: p.id }); this.push(); this.mine(p);
  }
  gone(conn, bye) {
    const p = this.p.find(p => p.conn === conn); if (!p) return; p.conn = null; p.on = false;
    if (this.ph === 'lobby') { const drop = () => { if (!p.on && this.ph === 'lobby') { this.p = this.p.filter(q => q !== p); this.push(); } }; bye ? drop() : setTimeout(drop, 20000); }
    else { p.bot = true; p.ai = null; } // un robot garde sa place ; il la rend si le joueur revient
    this.push();
  }
  on(conn, d) {
    if (!d || typeof d !== 'object') return; if (d.t === 'join') return this.join(conn, d);
    const p = this.p.find(p => p.conn === conn && conn != null); if (!p) return; const n = Date.now(), play = this.ph === 'play', act = play && p.alive && !p.escaped && p.stun < n;
    switch (d.t) {
      case 'pos': return this.pos(p, d);
      case 'night': if (p.host && this.ph === 'lobby' && NIGHTS.includes(d.v)) { this.night = d.v; this.push(); } return;
      case 'bots': if (p.host && this.ph === 'lobby') { this.bots = !!d.v; this.push(); } return;
      case 'start': if (p.host && this.ph === 'lobby' && this.can()) this.start(); return;
      case 'again': if (p.host && this.ph === 'end') { this.p = this.p.filter(q => q.on && q.token); this.ph = 'lobby'; this.reset(); this.p.forEach(q => { q.role = 'human'; q.alive = true; q.escaped = false; }); this.push(); this.p.forEach(q => this.mine(q)); } return;
      case 'chat': { const m = clean(d.m, 90); if (!m || n - (p.chatAt || 0) < 700) return; p.chatAt = n; return this.chat(p, { m }); }
      case 'vote': return this.vote(p, d.id);
      case 'search0': if (act) p.sAt = [d.i, n]; return;
      case 'search': if (act && p.sAt && p.sAt[0] === d.i && n - p.sAt[1] > SEARCH - 350) this.search(p, d.i); return;
      case 'place': if (act) this.place(p); return;
      case 'report': if (act) this.report(p); return;
      case 'bell': if (act) this.bell(p); return;
      case 'salt': if (act) this.salt(p); return;
      case 'hunt': if (act) this.hunt(p); return;
      case 'kill': if (act) this.kill(p); return;
      case 'dark': if (act) this.dim(p); return;
      case 'lock': if (act) this.shut(p); return;
    }
  }
  pos(p, d) {
    if (d.ep !== this.ep || this.ph !== 'play' || p.escaped || ![d.x, d.y].every(Number.isFinite)) return; const n = Date.now(), x = d.x / 50, y = d.y / 50, dt = Math.min(1.5, (n - (p.seen || n - 100)) / 1000), v = p.form > n ? HUNT_SPEED : SPEED; p.seen = n; p.dir = d.d | 0; p.mv = !!d.m;
    p.slack = Math.min(2.2, (p.slack ?? 1) + v * 1.15 * dt); const q = Math.hypot(x - p.x, y - p.y); // petite réserve pour les à-coups du réseau
    if (p.stun > n || q > p.slack || p.alive && blocked(x, y, null, .25)) return this.out(p.conn, { t: 'fix', x: Math.round(p.x * 50), y: Math.round(p.y * 50) });
    p.slack -= q; p.x = x; p.y = y;
  }

  // ---- partie ----
  can() { const n = this.p.filter(p => !p.bot).length; return n >= (this.bots ? 1 : 4); }
  start() {
    this.reset(); this.p = this.p.filter(p => !p.bot);
    if (this.bots) { const names = BOTS.filter(b => !this.p.some(p => p.name === b)).sort(() => Math.random() - .5); while (this.p.length < FILL) this.add({ bot: true, name: names.pop() }); }
    const j = rnd(this.p), n = Date.now(); this.p.forEach(p => Object.assign(p, { role: p === j ? 'jinn' : 'human', alive: true, escaped: false, keys: 0, salt: 0, form: 0, stun: 0, busy: 0, bell: 1, killAt: n + 20000, darkAt: n + 22000, lockAt: n + 18000, ai: null, sus: {}, sure: 0 }));
    this.keys = new Set(SPOTS.map(s => s.i).sort(() => Math.random() - .5).slice(0, KEYS)); this.seat(); this.ph = 'role'; this.until = n + 5500; this.push(); this.p.forEach(p => this.mine(p));
  }
  seat() { const live = this.p.filter(p => p.alive && !p.escaped).sort(() => Math.random() - .5); live.forEach((p, i) => { const s = START[i % 8]; p.x = s.x; p.y = s.y; p.mv = false; p.slack = 1; if (p.ai) p.ai = null; }); }
  humans() { return this.p.filter(p => p.role === 'human' && p.alive && !p.escaped); }
  jinn() { return this.p.find(p => p.role === 'jinn'); }
  finish(win) { if (this.ph === 'end') return; this.ph = 'end'; this.win = { side: win, out: this.p.filter(p => p.escaped).map(p => p.id) }; this.push(); }
  check() { if (this.ph !== 'play') return; const j = this.jinn(); if (!j.alive) return this.finish('human'); if (!this.humans().length) this.finish(this.p.some(p => p.escaped) ? 'human' : 'jinn'); }
  hide(k = 1) { // une clé change de cachette ; quelques meubles se referment pour brouiller les pistes
    const pool = SPOTS.map(s => s.i).filter(i => !this.keys.has(i)).sort(() => Math.random() - .5); for (let i = 0; i < k; i++) { const s = pool.pop(); this.keys.add(s); this.done.delete(s); } [...this.done].sort(() => Math.random() - .5).slice(0, 2 * k).forEach(i => this.done.delete(i));
  }
  search(p, i) {
    const s = SPOTS[i]; p.sAt = null; if (!s || near(p, s) > REACH || this.done.has(i)) return; const key = this.keys.has(i); this.done.add(i); let r = 'none';
    if (key) { this.keys.delete(i); if (p.role === 'jinn') { this.hide(); r = 'moved'; } else { p.keys++; r = 'key'; } } else if (p.role === 'human' && p.salt < 2 && Math.random() < .3) { p.salt++; r = 'salt'; }
    if (p.conn != null) this.out(p.conn, { t: 'found', i, r }); this.mine(p); this.push(); if (!this.humansCanWin()) this.hide();
  }
  humansCanWin() { return this.keys.size + this.placed + this.p.reduce((a, p) => a + p.keys, 0) >= KEYS; }
  place(p) {
    if (p.role !== 'human' || !p.keys || Math.hypot(p.x - EXIT.cx, p.y - EXIT.cy) > 2.2) return; this.placed = Math.min(KEYS, this.placed + p.keys); p.keys = 0; this.mine(p); this.say({ k: this.placed >= KEYS ? 'open' : 'placed', n: this.placed }); this.push();
  }
  report(p) { const b = this.bodies.find(b => dist(b, p) < 2.4); if (b) this.call(p, b.id); }
  bell(p) { if (p.bell && dist(p, BELL) < 2 && this.humans().length) { p.bell = 0; this.call(p, null); } }
  call(p, body) {
    this.ph = 'meet'; this.meet = { by: p.id, body, votes: {}, res: null, at: Date.now() }; this.night0 = this.end - Date.now(); this.until = Date.now() + MEET; this.bodies = []; this.locks = []; this.dark = 0; this.ep++; this.p.forEach(q => { q.form = 0; q.stun = 0; }); this.seat(); this.push(); this.p.forEach(q => { this.mine(q); if (q.bot && q.alive && !q.escaped) this.plan(q); });
  }
  vote(p, id) {
    if (this.ph !== 'meet' || this.meet.res || !p.alive || p.escaped || this.meet.votes[p.id] !== undefined) return; const v = this.p.find(q => q.id === id); if (id !== 0 && (!v || !v.alive || v.escaped)) return;
    this.meet.votes[p.id] = id; this.push(); if (this.p.filter(q => q.alive && !q.escaped && (q.bot || q.on)).every(q => this.meet.votes[q.id] !== undefined)) this.until = Math.min(this.until, Date.now() + 900);
  }
  tally() {
    const c = {}; Object.values(this.meet.votes).forEach(v => c[v] = (c[v] || 0) + 1); const r = Object.entries(c).map(([k, v]) => [+k, v]).sort((a, b) => b[1] - a[1]), top = r[0], tie = !top || top[0] === 0 || r[1] && r[1][1] === top[1]; const v = tie ? null : this.p.find(p => p.id === top[0]);
    if (v) { v.alive = false; if (v.keys) { this.hide(v.keys); v.keys = 0; } } this.meet.res = { id: v ? v.id : 0, count: r }; this.until = Date.now() + 5500; this.push(); if (v) this.mine(v);
  }
  chat(p, o) { // les fantômes ne parlent qu'entre eux
    const g = !p.alive && this.ph !== 'end' && this.ph !== 'lobby'; if (!g && this.ph === 'play') return; const m = { t: 'chat', id: p.id, g, ...o };
    if (g) this.p.filter(q => !q.alive && q.conn != null).forEach(q => this.out(q.conn, m)); else this.out(null, m);
    if (!g && this.ph === 'meet' && o.m) { const s = o.m.toLowerCase(), v = this.p.find(q => q !== p && q.alive && s.includes(q.name.toLowerCase())); if (v) this.p.forEach(b => { if (b.bot && b !== v && b.role === 'human') b.sus[v.id] = (b.sus[v.id] || 0) + .7; }); }
  }
  // ---- pouvoirs ----
  hunt(p) { const n = Date.now(); if (p.role !== 'jinn' || p.form > n || p.killAt > n) return; p.form = n + HUNT; this.mine(p); this.say({ k: 'hunt', x: p.x, y: p.y }); this.witness(p); }
  kill(p) {
    const n = Date.now(); if (p.role !== 'jinn' || p.form < n) return; const v = this.humans().filter(q => dist(p, q) < KILL_R + (q.bot ? 0 : .5) && sees(p.x, p.y, q.x, q.y, 3)).sort((a, b) => dist(p, a) - dist(p, b))[0]; if (!v) return;
    v.alive = false; v.busy = 0; this.bodies.push({ id: v.id, x: v.x, y: v.y, at: n }); if (v.keys) { this.hide(v.keys); v.keys = 0; } p.form = n + 1300; p.killAt = n + KILL_CD; this.say({ k: 'kill', x: v.x, y: v.y, id: v.id }); this.witness(p); this.mine(p); this.mine(v); this.push(); this.check();
  }
  dim(p) { const n = Date.now(); if (p.role !== 'jinn' || p.darkAt > n) return; p.darkAt = n + DARK_CD; this.dark = n + DARK; this.say({ k: 'dark' }); this.mine(p); this.push(); }
  shut(p) { const n = Date.now(); if (p.role !== 'jinn' || p.lockAt > n) return; const l = DOORS.map(d => [Math.hypot(d.cx - p.x, d.cy - p.y), d.i]).sort((a, b) => a[0] - b[0]).filter(x => x[0] < 11).slice(0, 3); if (!l.length) return; p.lockAt = n + LOCK_CD; this.locks = l.map(x => ({ i: x[1], u: n + LOCK })); this.say({ k: 'lock' }); this.mine(p); this.push(); }
  salt(p) { const n = Date.now(); if (!p.salt || p.role !== 'human') return; p.salt--; const j = this.jinn(); this.say({ k: 'salt', x: p.x, y: p.y }); if (j.form > n && dist(p, j) < SALT_R) { j.stun = n + STUN; j.form = Math.max(j.form, n + STUN); j.killAt = Math.max(j.killAt, n + 14000); setTimeout(() => { if (this.ph === 'play' && j.form > Date.now()) { j.form = Date.now() + 1; this.mine(j); } }, STUN); this.mine(j); } this.mine(p); }
  witness(j) { this.p.forEach(b => { if (b.bot && b.role === 'human' && b.alive && sees(b.x, b.y, j.x, j.y, 7, this.shutNow())) b.sure = j.id; }); }
  shutNow() { return this.locks.map(l => l.i); }

  // ---- boucle ----
  step() {
    const n = Date.now(), dt = Math.min(.2, (n - this.last) / 1000); this.last = n; this.n++;
    if (this.ph === 'role' && n > this.until) { this.ph = 'play'; this.end = n + this.night * 60000; this.push(); }
    else if (this.ph === 'meet') { this.p.forEach(p => { const q = p.bot && p.plan && p.plan[0]; if (q && n > q.at) { p.plan.shift(); q.vote !== undefined ? this.vote(p, q.vote) : this.chat(p, q); } }); if (n > this.until) { if (!this.meet.res) this.tally(); else { this.meet = null; this.ph = 'play'; this.end = n + this.night0; const j = this.jinn(); j.killAt = Math.max(j.killAt, n + 15000); this.push(); this.p.forEach(p => this.mine(p)); this.check(); } } }
    else if (this.ph === 'play') {
      const k = this.locks.length; this.locks = this.locks.filter(l => l.u > n); if (k !== this.locks.length) this.push(); if (this.dark && n > this.dark) { this.dark = 0; this.push(); }
      for (const p of this.p) { if (p.bot && !p.escaped) p.alive ? this.think(p, n, dt) : this.drift(p, dt); if (this.ph !== 'play') break; if (p.form && p.form < n) { p.form = 0; this.mine(p); } if (p.alive && !p.escaped && p.role === 'human' && this.placed >= KEYS && p.y > 31.2 && Math.abs(p.x - 23) < 1.2) { p.escaped = true; this.say({ k: 'escape', id: p.id }); this.push(); this.check(); } }
      if (this.ph === 'play' && n > this.end) this.finish(this.p.some(p => p.escaped) ? 'human' : 'jinn');
      if (this.n % 3 === 0) this.out(null, this.snap());
    }
  }
  drift(p, dt) { p.a = (p.a ?? Math.random() * 6) + dt * (Math.random() - .5) * 3; p.x = Math.max(2, Math.min(W - 2, p.x + Math.cos(p.a) * dt * 1.4)); p.y = Math.max(2, Math.min(31, p.y + Math.sin(p.a) * dt * 1.4)); p.mv = true; }

  // ---- robots ----
  go(p, x, y, dt, v = SPEED * .86) {
    const a = p.ai, n = Date.now(), key = Math.round(x) + ',' + Math.round(y); if (a.key !== key || !a.path || n > a.re) { a.key = key; a.path = path(p.x, p.y, x, y, p.form > n ? null : this.shutNow()) || path(p.x, p.y, x, y); a.re = n + 1200; }
    const w = a.path && a.path[0]; if (!w) { p.mv = false; return true; } const dx = w[0] - p.x, dy = w[1] - p.y, d = Math.hypot(dx, dy); if (d < .22) { a.path.shift(); return !a.path.length; }
    const ox = p.x, oy = p.y, s = Math.min(d, v * dt); move(p, dx / d * s, dy / d * s, p.form > n ? null : this.shutNow()); p.mv = Math.hypot(p.x - ox, p.y - oy) > .01; p.dir = Math.round(Math.atan2(dy, dx) * 100); if (!p.mv) a.re = 0; return false;
  }
  think(p, n, dt) {
    const a = p.ai ||= { wait: n + 300 + Math.random() * 1800, busy: 0 }; if (p.stun > n || a.wait > n) { p.mv = false; return; } const locks = this.shutNow(), eye = this.dark > n ? LIGHT_DARK + 1 : 6.5, spot = q => dist(p, q) < eye && sees(p.x, p.y, q.x, q.y, eye, locks);
    if (p.role === 'jinn') return this.thinkJinn(p, a, n, dt, spot);
    const j = this.jinn(), scary = j.form > n && spot(j);
    if (scary) { if (p.salt && dist(p, j) < 2.1 && j.stun < n) { if (Math.random() < .06) this.salt(p); } a.flee = n + 2600; a.search = null; if (!a.run || n > a.runT || dist(a.run, j) < 6) { a.run = rnd(DOORS.map(d => ({ x: d.cx, y: d.cy })).filter(d => dist(d, j) > dist(p, j) + 3).sort((x, y) => dist(x, p) - dist(y, p)).slice(0, 4)) || { x: 23, y: 20 }; a.runT = n + 2200; } }
    if (a.flee > n && a.run) { this.go(p, a.run.x, a.run.y, dt, SPEED); return; }
    const b = this.bodies.find(b => b.id !== p.id && spot(b)); if (b) { this.p.forEach(q => { if (q !== p && q.alive && dist(q, b) < 4.5 && spot(q)) p.sus[q.id] = (p.sus[q.id] || 0) + 1.2; }); if (dist(p, b) < 1.8) { if (Math.random() < .12) this.report(p); } else this.go(p, b.x, b.y, dt); return; }
    if (this.placed >= KEYS) { this.go(p, 23, 31.5, dt, SPEED); return; }
    if (p.keys) { if (Math.hypot(p.x - EXIT.cx, p.y - EXIT.cy) < 1.8) { this.place(p); a.wait = n + 500; } else this.go(p, 23, 30.6, dt); return; }
    this.rummage(p, a, n, dt);
  }
  rummage(p, a, n, dt) {
    if (a.search == null || this.done.has(a.search)) { const l = SPOTS.filter(s => !this.done.has(s.i) && !this.p.some(q => q !== p && q.ai && q.ai.search === s.i)).map(s => [Math.hypot(s.cx - p.x, s.cy - p.y) + Math.random() * 20, s.i]).sort((x, y) => x[0] - y[0]); if (!l.length) { this.go(p, 23, 20, dt); return; } a.search = l[0][1]; a.busy = 0; }
    const s = SPOTS[a.search]; if (near(p, s) < .95) { p.mv = false; p.busy = n + 300; a.busy ||= n + SEARCH + 500 + Math.random() * 1600; if (n > a.busy) { const i = a.search; a.search = null; a.busy = 0; if (p.role === 'human' || Math.random() < .5) this.search(p, i); a.wait = n + 1500 + Math.random() * 6000; } }
    else if (this.go(p, s.cx, s.cy, dt) && near(p, s) >= .95) { a.search = null; a.wait = n + 400; }
  }
  thinkJinn(p, a, n, dt, spot) {
    const prey = this.humans().map(q => [dist(p, q), q]).sort((x, y) => x[0] - y[0]);
    if (p.form > n) { const v = prey.find(x => spot(x[1])) || prey[0]; if (!v) return; if (v[0] < KILL_R) { if (Math.random() < .3) this.kill(p); } else this.go(p, v[1].x, v[1].y, dt, HUNT_SPEED * .93); return; }
    if (p.killAt < n) {
      const alone = prey.filter(([d, q]) => !this.humans().some(o => o !== q && dist(o, q) < 5.5)), late = this.placed >= 3 || this.end - n < 100000, v = (alone[0] || (late || Math.random() < .002) && prey[0] || [])[1];
      if (v) { const d = dist(p, v); if (d < 3.6 && spot(v)) { if (Math.random() < .08) { if (p.lockAt < n && Math.random() < .5) this.shut(p); this.hunt(p); } else p.mv = false; return; } if (d < 24) { this.go(p, v.x, v.y, dt); return; } }
    } else if (p.darkAt < n && Math.random() < .002) this.dim(p); else if (p.lockAt < n && this.placed > 1 && Math.random() < .002) this.shut(p);
    if (this.placed >= KEYS) { this.go(p, 23, 29.5, dt); return; } this.rummage(p, a, n, dt);
  }
  plan(p) { // ce que le robot dira et votera
    const n = Date.now(), live = this.p.filter(q => q !== p && q.alive && !q.escaped), j = this.jinn(), L = [], room = roomAt(p.lastX ?? p.x, p.lastY ?? p.y); let v = 0;
    const known = p.role === 'human' && p.sure && live.find(q => q.id === p.sure);
    if (known) { L.push({ k: 'saw', a: known.id }); v = known.id; }
    else if (p.role === 'jinn') { const t = rnd(live); L.push(Math.random() < .5 && t ? { k: 'sus', a: t.id } : { k: 'busy' }); v = Math.random() < .6 && t ? t.id : 0; }
    else { const s = live.map(q => [p.sus[q.id] || 0, q]).sort((x, y) => y[0] - x[0])[0]; if (s && s[0] > .9) { L.push({ k: 'sus', a: s[1].id }); v = s[1].id; } else L.push({ k: rnd(['idk', 'busy', 'skip']) }); }
    const t = n + 3500 + Math.random() * 9000; p.plan = [...L.map(o => ({ at: t, ...o })), { at: n + 22000 + Math.random() * 16000, vote: v }];
    if (p.role === 'human' && !known) { const vote = p.plan[p.plan.length - 1]; Object.defineProperty(vote, 'vote', { enumerable: true, get: () => { const s = live.filter(q => q.alive).map(q => [p.sus[q.id] || 0, q.id]).sort((x, y) => y[0] - x[0])[0]; return s && s[0] > .9 ? s[1] : 0; } }); }
    if (known) this.p.forEach(b => { if (b.bot && b !== p && b.role === 'human') b.sus[known.id] = (b.sus[known.id] || 0) + 1; });
  }
  // ---- relève : si l'hôte part, un autre téléphone reprend la partie là où elle en est ----
  dump() { const n = Date.now(), rel = v => v ? v - n : 0; return { t: 'bk', n: this.next, ph: this.ph, night: this.night, bots: this.bots, end: rel(this.end), night0: this.night0 || 0, until: rel(this.until), placed: this.placed, keys: [...this.keys], done: [...this.done], bodies: this.bodies, ep: this.ep, win: this.win, meet: this.meet, p: this.p.map(({ ai, plan, conn, ...p }) => ({ ...p, form: rel(p.form), killAt: rel(p.killAt), darkAt: rel(p.darkAt), lockAt: rel(p.lockAt), stun: rel(p.stun) })) }; }
  load(b) { const n = Date.now(); Object.assign(this, { next: b.n, ph: b.ph, night: b.night, bots: b.bots, end: b.end ? n + b.end : 0, night0: b.night0, until: b.until ? n + b.until : 0, placed: b.placed, keys: new Set(b.keys), done: new Set(b.done), bodies: b.bodies, ep: b.ep + 1, win: b.win, meet: b.meet }); this.p = b.p.map(p => ({ ...p, form: p.form > 0 ? n + p.form : 0, killAt: n + p.killAt, darkAt: n + p.darkAt, lockAt: n + p.lockAt, stun: p.stun > 0 ? n + p.stun : 0, seen: 0, conn: null, on: false, host: false, bot: p.bot || !p.token, ai: null })); if (this.ph !== 'lobby') setTimeout(() => { this.p.forEach(p => { if (!p.on && !p.bot) { p.bot = true; } }); this.push(); }, 9000); }
}
