import { t, lang, setLang } from './i18n.js';
import { Session } from './net.js';
import * as G from './game.js';
import * as M from './map.js';
import * as A from './art.js';
import { sfx, unlock, ambience } from './sfx.js';

const $ = id => document.getElementById(id), ui = $('ui'), cv = $('cv'), g = cv.getContext('2d'), NATIVE = window.JnounNative || null;
const store = { get(k) { try { return localStorage['jnoun' + k] || ''; } catch { return ''; } }, set(k, v) { try { localStorage['jnoun' + k] = v; } catch {} } };
function h(tag, a = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) { if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, String(v)); continue; } if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'svg') e.innerHTML = v; else if (k === 'cls') e.className = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c); return e;
}
const btn = (x, cls, fn, a = {}) => h('button', { type: 'button', cls, onclick: fn, ...a }, x);
let S = null, st = null, me = null, my = {}, page = 'home', kind = 'web', offline = false, chat = [], unread = 0;
function show(n, ...e) { page = n; ui.replaceChildren(...e); }
let tt; function toast(m) { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2800); }
const I = {
  search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/>', key: '<circle cx="8" cy="8" r="4.500"/><path d="M11.500 11.500 20 20M16.500 16.500l2.500-2.500M18.800 18.800l1.700-1.700"/>', report: '<path d="M3 10v4h4l7 5V5L7 10zM17.500 9a4 4 0 0 1 0 6M20 6.500a8 8 0 0 1 0 11"/>', bell: '<path d="M6 16.500c1.500-1.500 1.500-4 1.500-7a4.500 4.500 0 0 1 9 0c0 3 0 5.500 1.500 7zM10 19.500a2 2 0 0 0 4 0M12 5V3"/>',
  salt: '<path d="M8 8h8l1.500 12.500h-11zM9 8V5.500a3 3 0 0 1 6 0V8"/><path d="M10.500 5.300h.01M13.500 5.300h.01M10 13h.01M13.500 15h.01M11 17.500h.01"/>', hunt: '<path d="M5 21c-1-7 0-10 1.500-12L5 3l4.500 3.200a7 7 0 0 1 5 0L19 3l-1.500 6C19 11 20 14 19 21l-3-2-2 2-2-2-2 2-2-2z" fill="currentColor"/><path d="M8.500 11.500l2 1M15.500 11.500l-2 1" stroke="#18238c"/>', kill: '<path d="M6 20C4 13 5 8 7 3c0 5 1 6 2.500 7C9 6 10 4 12 2c-.5 4 .5 6 1.500 8C15 8 16 6 16.500 4c2 5 2 10 0 16z" fill="currentColor"/>', dark: '<path d="M9 3h6M8 6h8l1.500 10h-11zM8 19.500h8M12 6V3"/><path d="M4 4l16 17"/>', lock: '<rect x="5" y="10.500" width="14" height="10" rx="1.500" fill="currentColor"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>',
  quit: '<path d="M6 6l12 12M18 6 6 18"/>', chat: '<path d="M4 5h16v11H11l-4.500 4v-4H4z"/>', men: '<circle cx="12" cy="7.500" r="4" fill="currentColor"/><path d="M4.500 21a7.500 7.500 0 0 1 15 0z" fill="currentColor"/>', send: '<path d="M4 12h15M13 6l6 6-6 6"/>', turn: '<rect x="2" y="10" width="20" height="11" rx="2"/><path d="M19 15.500h.01M5 6.500A9 9 0 0 1 17.500 5M18 1.800V5.500h-3.700"/>', walk: '<path d="M4 12h15M13 6l6 6-6 6"/>'
};
const ico = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
// portrait d'un joueur
function face(p, o = {}) { const c = h('canvas', { width: 150, height: 168 }), x = c.getContext('2d'); x.scale(92, 92); x.translate(.815, o.jinn ? 2.12 * .82 : 1.62); if (o.jinn) { x.scale(.82, .82); A.jinn(x, 1.3); } else A.person(x, p.c, 0, { ghost: o.ghost }); return c; }

// ---- plein écran ----
window.__inset = (l, a, r, b) => { const y = document.documentElement.style; y.setProperty('--l', l + 'px'); y.setProperty('--t', a + 'px'); y.setProperty('--r', r + 'px'); y.setProperty('--b', b + 'px'); };
if (NATIVE && NATIVE.insets) try { window.__inset(...JSON.parse(NATIVE.insets())); } catch {}
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent), ALONE = navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
async function full() { if (NATIVE || document.fullscreenElement || !document.documentElement.requestFullscreen) return; try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await window.screen.orientation.lock('landscape'); } catch {} }
const turn = () => h('div', { cls: 'turn' }, h('span', { svg: ico('turn') }), h('h2', {}, t('turn')), h('p', {}, t('turnH')));
let lock; async function wake() { try { lock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S) { wake(); unlock(); } });

// ---- accueil ----
function door() {
  let z = ''; for (let a = -20; a <= 200; a += 13.750) { const r = a * Math.PI / 180, x = 200 + 150 * Math.cos(r), y = 200 - 150 * Math.sin(r); z += `<g transform="translate(${x} ${y})"><path d="M-9-9H9V9H-9z" fill="#fff4dc"/><path d="M-9-9H9V9H-9z" transform="rotate(45)" fill="#fff4dc"/><circle r="4.500" fill="#1f8a6c"/></g>`; } for (const x of [59, 341]) for (let y = 292; y < 430; y += 36) z += `<g transform="translate(${x} ${y})"><path d="M-9-9H9V9H-9z" fill="#fff4dc"/><path d="M-9-9H9V9H-9z" transform="rotate(45)" fill="#fff4dc"/><circle r="4.500" fill="#1f8a6c"/></g>`;
  const lamp = x => `<path d="M${x} 0V60" stroke="#fff4dc" stroke-width="2"/><path d="M${x - 15} 78 ${x} 58 ${x + 15} 78 ${x + 11} 112H${x - 11}z" fill="#f2a81d"/><path d="M${x - 7} 84h14l-2 22h-10z" fill="#fff4dc"/>`;
  return `<svg viewBox="0 0 400 430" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M-400 0H800V430H-400z" fill="#18238c"/><path d="M36 430V262A170 170 0 1 1 364 262V430z" fill="#1f8a6c"/>${z}<path d="M84 430V258H77A128 128 0 1 1 323 258H316V430z" fill="#f2a81d"/><path d="M96 430V250H91A115 115 0 1 1 309 250H304V430z" fill="#0d0b26"/>
  <path d="M96 250H91A115 115 0 0 1 160 93V430H96z" fill="#8b4a22"/><path d="M304 250H309A115 115 0 0 0 252 98V430H304z" fill="#8b4a22"/><g fill="#e0b04a">${[150, 200, 250, 300, 350, 400].map(y => `<circle cx="112" cy="${y + 10}" r="5"/><circle cx="142" cy="${y + 10}" r="5"/><circle cx="270" cy="${y + 10}" r="5"/><circle cx="292" cy="${y + 10}" r="5"/>`).join('')}</g>
  <path d="M172 430C168 360 176 330 184 306 170 290 168 262 176 244 170 230 172 214 182 204 184 220 192 230 206 230 220 230 228 220 230 204 240 214 242 230 236 244 244 262 242 290 228 306 236 330 244 360 240 430z" fill="#1c1450"/><path d="M184 262q12-9 18 4-11 5-18-4zM228 262q-12-9-18 4 11 5 18-4z" fill="#ff3b2e"/><path d="M160 338q-10-6-8-20M160 346q-14-2-16-14M160 354q-12 4-19-5" stroke="#1c1450" stroke-width="7" stroke-linecap="round" fill="none"/>${lamp(24)}${lamp(376)}</svg>`;
}
function home() {
  leave(); document.body.classList.remove('live'); const name = h('input', { id: 'name', maxlength: 12, placeholder: t('name'), 'aria-label': t('name'), autocomplete: 'off', value: store.get('Name'), oninput: e => store.set('Name', e.target.value.trim()) });
  const go = fn => () => { unlock(); if (!store.get('Name')) { toast(t('namefirst')); name.focus(); return; } fn(); };
  show('home', h('div', { cls: 'page home' }, h('div', { cls: 'art', svg: door() }), h('div', { cls: 'langs' }, [['fr', 'FR'], ['en', 'EN'], ['ar', 'ع']].map(([l, x]) => btn(x, '', () => { setLang(l); home(); }, { 'aria-pressed': lang() === l, 'aria-label': { fr: 'Français', en: 'English', ar: 'العربية' }[l] }))),
    h('h1', {}, t('title')), h('p', { cls: 'tag' }, IOS && !ALONE && !NATIVE ? t('iosfull') : t('tag')), name, h('div', { cls: 'row' }, btn(t('create'), 'big main', go(create)), btn(t('join'), 'big alt', go(() => joinPage()))), btn(t('solo'), 'big dk', go(() => enter('solo', { host: true })))));
}
const server = () => NATIVE ? (store.get('Srv') || window.JNOUN_SERVER || '') : location.href.split('#')[0].replace(/index\.html$/, '').replace(/\/$/, '');
function create() {
  if (!NATIVE) return enter('web', { host: true });
  show('create', h('div', { cls: 'page' }, h('h1', {}, t('how')), h('div', { cls: 'scroll' }, h('button', { cls: 'choice', type: 'button', onclick: () => enter('web', { host: true }) }, h('b', {}, t('web')), t('webD')), h('button', { cls: 'choice', type: 'button', onclick: () => enter('lan', { host: true, ip: '127.0.0.1' }) }, h('b', {}, t('lan')), t('lanD')), btn(t('srv') + (server() ? ' : ' + server().replace(/^https?:\/\//, '') : ''), 'line', askServer)), btn(t('back'), 'big line', home)));
}
function askServer() {
  const i = h('input', { type: 'url', dir: 'ltr', value: server(), placeholder: 'https://…', id: 'srv', autocapitalize: 'off' });
  show('server', h('form', { cls: 'page', onsubmit: e => { e.preventDefault(); let v = i.value.trim(); if (v && !/^https?:\/\//.test(v)) v = 'https://' + v; try { if (v) { const u = new URL(v); v = (u.origin + u.pathname).replace(/index\.html$/, '').replace(/\/+$/, ''); } } catch { return i.focus(); } store.set('Srv', v); create(); } }, h('h1', {}, t('srv')), h('div', { cls: 'scroll' }, h('p', {}, t('srvD')), i), h('button', { cls: 'big main' }, t('save')), btn(t('back'), 'big line', create)));
}
function joinPage(pre = '') {
  const code = h('input', { id: 'code', cls: 'code', maxlength: 5, autocomplete: 'off', autocapitalize: 'characters', 'aria-label': t('code'), value: pre }), list = h('div', { cls: 'list' }), web = () => { const c = code.value.trim().toUpperCase(); c.length === 5 ? enter('web', { code: c }) : code.focus(); };
  const scan = () => { list.replaceChildren(h('div', {}, t('scanning'))); window.__found = j => { let r = []; try { r = JSON.parse(j); } catch {} if (page === 'join') list.replaceChildren(...(r.length ? r.map(x => h('div', {}, h('b', {}, String(x.name).slice(0, 12)), btn(t('join'), 'main', () => enter('lan', { ip: String(x.ip) })))) : [h('div', {}, t('none'))]), h('div', {}, btn(t('again'), 'line', scan))); }; NATIVE.scan(); };
  show('join', h('div', { cls: 'page' }, h('h1', {}, t('join')), h('div', { cls: 'scroll' }, h('form', { onsubmit: e => { e.preventDefault(); web(); } }, h('label', { for: 'code' }, t('code')), code), NATIVE && h('div', {}, h('label', {}, t('near')), list)), btn(t('join'), 'big main', web), btn(t('back'), 'big line', home))); if (NATIVE) scan(); else if (!pre) code.focus();
}
async function enter(k, o) {
  unlock(); full(); wake(); kind = k; me = null; st = null; my = {}; chat = []; const s = S = new Session(event), sub = h('p', {}); if (k !== 'solo') show('wait', h('div', { cls: 'page' }, h('h1', {}, t('connecting')), h('div', { cls: 'scroll' }, sub), btn(t('cancel'), 'big line', home)));
  const w = setTimeout(() => { sub.textContent = t('waking'); }, 4000); try { await s.start(k, { name: store.get('Name'), ...o }); if (S !== s) return; if (o.code) history.replaceState(null, '', '#' + o.code); if (k === 'solo') s.send({ t: 'start' }); } catch (e) { if (S !== s) return; const x = 'e_' + e.message; home(); toast(t(x) === x ? t('e_net') : t(x)); } finally { clearTimeout(w); }
}
function leave() { cancelAnimationFrame(raf); raf = 0; ambience(false); if (S) { S.leave(); S = null; } st = null; me = null; offline = false; if (location.hash) history.replaceState(null, '', location.pathname); }
const ask = (a, b, yes, fn) => { const d = h('div', { cls: 'dialog', role: 'dialog', 'aria-modal': 'true' }, h('div', {}, h('h2', {}, a), b && h('p', {}, b), h('div', { cls: 'row' }, btn(t('stay'), 'big alt', () => d.remove()), btn(yes, 'big main', () => { d.remove(); fn(); })))); document.body.append(d); };
const quit = () => ask(t('quitQ'), S && S.host && kind !== 'solo' && st && st.players.filter(p => !p.bot && p.on).length > 1 ? t(kind === 'lan' ? 'quitL' : 'quitH') : '', t('quit'), home);

// ---- messages reçus ----
const by = id => st && st.players.find(p => p.id === id), mine = () => by(me);
function event(k, d) {
  if (k === 'net') { offline = !d; const e = $('off'); if (e) e.hidden = d; } else if (k === 'host') toast(t('took')); else if (k === 'over') { S = null; home(); toast(t('e_' + d) === 'e_' + d ? t('e_net') : t('e_' + d)); }
  else if (k === 'code') { if (page === 'lobby') lobby(); } else if (k === 'msg') recv(d);
}
function recv(d) {
  if (d.t === 'you') me = d.id;
  else if (d.t === 'me') { const n = performance.now(), was = my; my = d; for (const x of ['form', 'kill', 'darkCd', 'lockCd', 'stun']) my[x] = d[x] ? n + d[x] : 0; if (page === 'role' && was.role !== d.role) rolePage(); if (page === 'play') hud(); }
  else if (d.t === 'st') { const p = st; st = d; st.at = performance.now(); if (!me) return; if (!p || p.ep !== d.ep) { sync = true; peers.clear(); hold = null; } phase(p ? p.ph : ''); }
  else if (d.t === 's') snap(d); else if (d.t === 'fix') { self.x = d.x / 50; self.y = d.y / 50; } else if (d.t === 'ev') happen(d); else if (d.t === 'found') { hold = null; pop(t('f_' + d.r), d.r === 'none' ? '' : 1); d.r === 'key' ? sfx.key() : d.r === 'salt' ? sfx.salt() : d.r === 'moved' ? sfx.key() : sfx.none(); }
  else if (d.t === 'chat') { chat.push(d); if (chat.length > 120) chat.shift(); sfx.chat(); document.querySelectorAll('.log').forEach(fill); if (page === 'play' && d.g && !document.querySelector('.gc')) { unread = 1; hud(); } }
}
function phase(was) {
  const ph = st.ph; if (ph !== was) document.querySelectorAll('.dialog').forEach(e => e.remove());
  if (ph === 'lobby') { if (was && was !== 'lobby') chat = []; document.body.classList.remove('live'); ambience(false); lobby(); }
  else if (ph === 'role') { if (was !== ph) { chat = []; ghosted = 0; rolePage(); } }
  else if (ph === 'play') { if (page !== 'play') play(); hud(); } else if (ph === 'meet') { if (was !== ph) { sfx.bell(); chat = []; } meet(); } else if (ph === 'end') { if (was !== ph) { const w = st.win.side === (mine() && mine().role === 'jinn' ? 'jinn' : 'human'); sfx.win(w); ambience(false); } ending(); }
}

// ---- chat ----
const line = m => { const p = by(m.id); return h('p', { dir: 'auto', style: m.g ? 'opacity:.7' : null }, h('b', { style: `color:${p ? A.COLORS[p.c % 8] : '#fff'}` }, p ? p.name : '?'), m.k ? t('b_' + m.k, m.a && by(m.a) ? by(m.a).name : '') : String(m.m)); };
function fill(e) { const l = chat.filter(m => e.dataset.g ? m.g || page === 'meet' : !m.g); e.replaceChildren(...(l.length ? l.map(line) : [h('p', { cls: 'hint' }, t('empty'))])); e.scrollTop = 1e6; }
let draft = ''; function chatBox(ghost, off) {
  const log = h('div', { cls: 'log', 'data-g': ghost ? '1' : null }), i = h('input', { id: 'say', maxlength: 90, placeholder: t('say'), 'aria-label': t('say'), autocomplete: 'off', enterkeyhint: 'send', value: draft, dir: 'auto', oninput: e => draft = e.target.value });
  const f = off ? null : h('form', { onsubmit: e => { e.preventDefault(); const m = i.value.trim(); if (m && S) { S.send({ t: 'chat', m }); i.value = draft = ''; } } }, i, h('button', { cls: 'main', 'aria-label': t('send'), svg: ico('send') })); const c = h('div', { cls: 'chat' }, f, log); fill(log); return c;
}
const keepFocus = fn => { const a = document.activeElement, on = a && a.id === 'say', p = on ? a.selectionStart : 0; fn(); if (on) { const e = $('say'); if (e) { e.focus({ preventScroll: true }); try { e.setSelectionRange(p, p); } catch {} } } };

// ---- salle d'attente ----
function lobby() {
  const m = mine(); if (!m) return; const n = st.players.length, can = st.bots || n >= 4, seg = (vals, cur, fn, lab) => h('div', { cls: 'seg' }, vals.map(v => btn(lab(v), '', () => fn(v), { 'aria-pressed': v === cur, disabled: !m.host })));
  const y = document.querySelector('.lob .scroll'), sy = y ? y.scrollTop : 0;
  keepFocus(() => show('lobby', h('div', { cls: 'page lob' }, h('header', {}, kind === 'web' ? h('div', {}, h('small', {}, t('code')), h('span', { cls: 'c' }, S.code)) : h('div', {}, h('h2', {}, t('lanOn'))), kind === 'web' && btn(t('share'), 'alt', share), h('button', { type: 'button', cls: 'line', 'aria-label': t('quit'), onclick: quit, svg: `<span style="display:block;width:22px;height:22px">${ico('quit')}</span>` })),
    h('div', { cls: 'scroll' }, h('div', { cls: 'ppl' }, st.players.map(p => h('div', { cls: (p.on ? '' : 'off') + (p.id === me ? ' me' : '') }, face(p), p.name)), Array.from({ length: Math.max(0, (n <= 4 ? 4 : 8) - n) }, () => h('div', { cls: 'free' }))),
      h('div', { cls: 'set' }, h('span', {}, t('night')), seg(G.NIGHTS, st.night, v => S.send({ t: 'night', v }), v => t('min', v))), h('div', { cls: 'set' }, h('span', {}, t('bots')), seg([true, false], st.bots, v => S.send({ t: 'bots', v }), v => t(v ? 'yes' : 'no')))),
    chatBox(), h('div', { cls: 'foot' }, m.host ? [!can && h('p', {}, t('need4')), btn(t('start'), 'big main', () => S.send({ t: 'start' }), { disabled: !can })] : h('p', {}, t('waithost'))))));
  const e = document.querySelector('.lob .scroll'); if (e) e.scrollTop = sy;
}
async function share() { const base = server(), url = base + '/#' + S.code, x = t('shareT', S.code); try { if (NATIVE) return NATIVE.share(base ? x + ' ' + url : x); if (navigator.share) return await navigator.share({ title: t('title'), text: x, url }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); toast(t('copied')); } catch { toast(url); } }
function rolePage() { const m = mine(), j = my.role === 'jinn'; if (!m || !my.role) return show('role', h('div', { cls: 'role' })); if (page !== 'role' || !document.querySelector('.role h1')) sfx.role(j); document.body.classList.remove('live'); show('role', h('div', { cls: 'role' + (j ? ' jinn' : '') }, face(m, { jinn: j }), h('h1', {}, t(j ? 'r_jinn' : 'r_human')), h('p', {}, t(j ? 'r_jinnD' : 'r_humanD')), turn())); }

// ---- partie : déplacements ----
const self = { x: 23, y: 20, dir: 0, mv: false }, peers = new Map(), keysDown = new Set(); let sync = true, raf = 0, last = 0, sent = 0, stick = null, hold = null, H = {}, ghosted = 0, parts = [], beat = 0, stepAt = 0, cam = { x: 23, y: 20 }, mapC = null, miniC = null, was = '';
function snap(d) {
  if (!st || d.ep !== st.ep) return; const n = performance.now();
  for (const [id, x, y, dir, f] of d.p) { if (id === me) { if (sync) { self.x = x / 50; self.y = y / 50; cam = { x: self.x, y: self.y }; sync = false; } continue; } let p = peers.get(id); if (!p) peers.set(id, p = { b: [] }); p.b.push([n, x / 50, y / 50, dir / 100, f]); if (p.b.length > 12) p.b.shift(); }
}
function where(p, n) { // position lissée, avec un léger retard
  const b = p.b, at = n - 190; if (!b.length || n - b[b.length - 1][0] > 4000) return null; let i = b.length - 1; while (i > 0 && b[i][0] > at) i--; const a = b[i], c = b[i + 1] || a, k = c === a ? 0 : Math.max(0, Math.min(1, (at - a[0]) / (c[0] - a[0]))); if (Math.hypot(c[1] - a[1], c[2] - a[2]) > 3) return { x: c[1], y: c[2], dir: c[3], f: c[4] }; return { x: a[1] + (c[1] - a[1]) * k, y: a[2] + (c[2] - a[2]) * k, dir: c[3], f: c[4] };
}
const locksNow = () => my.form > performance.now() ? null : st.locks, seeR = n => st.dark && st.dark - (n - st.at) > 0 ? G.LIGHT_DARK : my.role === 'jinn' ? G.LIGHT_J : G.LIGHT;
function options(n) { // ce que fait le gros bouton ici
  const m = mine(); if (!m || !m.alive || m.out || my.stun > n) return null; if (st.bodies.some(b => Math.hypot(b.x - self.x, b.y - self.y) < 2.2)) return { k: 'report' }; if (my.keys && Math.hypot(self.x - M.EXIT.cx, self.y - M.EXIT.cy) < 2.1) return { k: 'place' };
  const s = my.form > n ? null : M.SPOTS.filter(s => !st.done.includes(s.i)).map(s => [G.near(self, s), s.i]).sort((a, b) => a[0] - b[0])[0]; if (s && s[0] < G.REACH - .1) return { k: 'search', i: s[1] }; if (m.bell && Math.hypot(self.x - M.BELL.x, self.y - M.BELL.y) < 1.8) return { k: 'bell' }; return null;
}
function doAct() { unlock(); const n = performance.now(), o = options(n); if (!o || hold) return; if (o.k === 'search') { hold = { i: o.i, at: n, x: self.x, y: self.y }; S.send({ t: 'search0', i: o.i }); } else { S.send({ t: o.k }); if (o.k === 'place') sfx.place(); } }
function play() {
  document.body.classList.add('live'); ambience(true); unread = 0; const R = (k, cls, fn) => h('button', { type: 'button', cls: 'rb ' + cls, 'aria-label': t(k), onpointerdown: e => { e.preventDefault(); unlock(); ambience(true); fn(); }, onkeydown: e => { if (e.key === 'Enter' && !e.repeat) fn(); }, svg: ico(k) }); H = {}; stick = null;
  const lab = (b, k) => { b.append(h('span', {}, t(k))); return b; }, j = my.role === 'jinn'; miniC ||= A.drawMini(3);
  show('play', h('div', { cls: 'play' }, H.pad = h('div', { cls: 'pad', onpointerdown: padDown, onpointermove: padMove, onpointerup: padUp, onpointercancel: padUp }), H.stick = h('div', { cls: 'stick idle' }, h('i', {})),
    h('div', { cls: 'mini' }, H.mini = h('canvas', { width: M.W * 3, height: M.H * 3 }), H.room = h('b', { dir: 'auto' })), h('div', { cls: 'sky' }, h('div', { cls: 'tr' }, H.moon = h('i', {})), H.keys = h('div', { cls: 'keys' })), H.my = h('div', { cls: 'mykey', hidden: true }),
    h('div', { cls: 'tr2' }, H.cnt = h('div', { cls: 'cnt', 'aria-label': t('alive') }, h('span', { svg: ico('men') }), H.n = h('b', {})), H.gc = R('chat', '', ghostChat), R('quit', '', quit)),
    H.vig = h('div', { cls: 'vig' }), H.pop = h('div', { cls: 'pop', 'aria-live': 'polite', dir: 'auto' }), h('div', { cls: 'off', id: 'off', hidden: !offline }, t('reconnect')),
    H.ctl = h('div', {}, H.act = h('button', { type: 'button', cls: 'rb act none', onpointerdown: e => { e.preventDefault(); doAct(); }, onkeydown: e => { if (e.key === 'Enter' && !e.repeat) doAct(); } }, H.actI = h('i', { style: 'display:block' }), H.actT = h('span', {}), h('i', { svg: '<svg class="ring" viewBox="0 0 104 104"><circle class="p" cx="52" cy="52" r="47" stroke-dasharray="295" stroke-dashoffset="295"/></svg>' })),
      j ? [H.hunt = lab(R('hunt', 'b1 kill', () => { my.form > performance.now() ? S.send({ t: 'kill' }) : S.send({ t: 'hunt' }); }), 'hunt'), H.dark = lab(R('dark', 'b2', () => S.send({ t: 'dark' })), 'dark'), H.lock = lab(R('lock', 'b3', () => S.send({ t: 'lock' })), 'lock')] : H.salt = lab(R('salt', 'b1 saltn', () => S.send({ t: 'salt' })), 'salt')), turn()));
  was = ''; hud(); if (!raf) { last = 0; raf = requestAnimationFrame(frame); } if (!store.get('Tuto')) { store.set('Tuto', '1'); pop(t('t1'), 1, 4200); setTimeout(() => page === 'play' && pop(t('t2'), 1, 4500), 4600); }
}
function ghostChat() { const o = document.querySelector('.gc'); if (o) return o.remove(); unread = 0; const c = chatBox(1); c.classList.add('gc'); ui.firstChild.append(c); hud(); }
let popT; function pop(x, good, ms = 2600) { if (!H.pop) return; H.pop.textContent = x; H.pop.style.color = good ? '#ffd36a' : ''; clearTimeout(popT); popT = setTimeout(() => { if (H.pop) H.pop.textContent = ''; }, ms); }
const keyI = on => h('span', { cls: on ? 'on' : '', svg: ico('key') });
function hud() {
  if (page !== 'play' || !st) return; const m = mine(); if (!m) return; const live = m.alive && !m.out; H.n.textContent = st.players.filter(p => p.alive && !p.out).length; if (H.kp !== st.placed) { H.kp = st.placed; H.keys.replaceChildren(...Array.from({ length: 5 }, (_, i) => keyI(i < st.placed))); H.keys.setAttribute('aria-label', `${t('keys')} ${st.placed}/5`); }
  H.my.hidden = !my.keys || !live; if (my.keys) H.my.replaceChildren(h('span', { svg: ico('key') }), '× ' + my.keys); H.ctl.hidden = !live; H.gc.hidden = m.alive; H.gc.style.background = unread ? '#e23a2c' : ''; if (H.salt) { H.salt.hidden = !my.salt; H.salt.dataset.n = my.salt || 0; }
  if (!live && !ghosted) { ghosted = 1; pop(t(m.out ? 'outside' : 'ghost'), 1, 6000); }
}
function cool(b, until, n) { if (!b) return; const s = Math.ceil((until - n) / 1000); if (b.s === s) return; b.s = s; let e = b.querySelector('em'); if (s > 0) { if (!e) b.append(e = h('em', {})); e.textContent = s; } else if (e) e.remove(); }
function padDown(e) { if (e.clientX > innerWidth * .56) return; if (document.activeElement) document.activeElement.blur(); stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; H.pad.setPointerCapture(e.pointerId); H.stick.className = 'stick'; H.stick.style.left = e.clientX + 'px'; H.stick.style.top = e.clientY + 'px'; }
function padMove(e) { if (!stick || e.pointerId !== stick.id) return; let x = e.clientX - stick.x, y = e.clientY - stick.y; const d = Math.hypot(x, y), k = d > 44 ? 44 / d : 1; x *= k; y *= k; stick.dx = d < 7 ? 0 : x / 44; stick.dy = d < 7 ? 0 : y / 44; H.stick.firstChild.style.transform = `translate(${x}px,${y}px)`; }
function padUp(e) { if (!stick || e.pointerId !== stick.id) return; stick = null; H.stick.className = 'stick idle'; H.stick.removeAttribute('style'); H.stick.firstChild.style.transform = ''; }
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keysDown.add(e.code); if (page === 'play' && !e.repeat && (e.code === 'Space' || e.code === 'KeyE')) { e.preventDefault(); doAct(); } }); addEventListener('keyup', e => keysDown.delete(e.code)); addEventListener('blur', () => keysDown.clear());
function happen(d) {
  if (d.k === 'hunt') { const q = Math.hypot(d.x - self.x, d.y - self.y); puff(d.x, d.y, '#3a2f7a', 22); if (q < 13) { sfx.hunt(Math.max(.15, 1 - q / 13)); if (my.role !== 'jinn' && q < 8) pop(t('x_hunt')); } }
  else if (d.k === 'kill') { const q = Math.hypot(d.x - self.x, d.y - self.y); puff(d.x, d.y, '#e23a2c', 16); if (d.id === me) { sfx.scream(1); pop(t('x_dead'), 0, 3000); hold = null; } else if (q < 12) sfx.scream(Math.max(.1, .9 - q / 13)); }
  else if (d.k === 'salt') { puff(d.x, d.y, '#ffffff', 40, 2.6); if (Math.hypot(d.x - self.x, d.y - self.y) < 9) sfx.salt(); } else if (d.k === 'dark') { sfx.dark(); pop(t('x_dark')); } else if (d.k === 'lock') { sfx.lock(); pop(t('x_lock')); } else if (d.k === 'placed') { sfx.place(); pop(t('x_placed', d.n), 1); } else if (d.k === 'open') { sfx.open(); pop(t('x_open'), 1, 5000); } else if (d.k === 'escape') { const p = by(d.id); sfx.key(); if (p) pop(t('x_escape', p.name), 1); }
}
function puff(x, y, c, n, r = 1.2) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = Math.random() * r; parts.push({ x, y: y - .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - .3, l: 1, c, s: .06 + Math.random() * .12 }); } if (parts.length > 160) parts.splice(0, parts.length - 160); }

function frame(n) {
  if (page !== 'play' || !st) { raf = 0; return; } raf = requestAnimationFrame(frame); const dt = Math.min(.1, (n - (last || n)) / 1000); last = n; const T = n / 1000, m = mine(); if (!m) return; const live = m.alive && !m.out;
  // déplacement
  let dx = stick ? stick.dx : 0, dy = stick ? stick.dy : 0; const K = c => keysDown.has(c); if (K('ArrowLeft') || K('KeyA')) dx -= 1; if (K('ArrowRight') || K('KeyD')) dx += 1; if (K('ArrowUp') || K('KeyW')) dy -= 1; if (K('ArrowDown') || K('KeyS')) dy += 1; const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; } self.mv = len > .05 && !(my.stun > n) && !sync;
  if (self.mv) { const v = (my.form > n ? G.HUNT_SPEED : live ? G.SPEED : 5) * dt; self.dir = Math.atan2(dy, dx); if (live) M.move(self, dx * v, dy * v, locksNow()); else { self.x = Math.max(1.5, Math.min(M.W - 1.5, self.x + dx * v)); self.y = Math.max(1.5, Math.min(M.H - 1.5, self.y + dy * v)); } if (live && n - stepAt > 330) { stepAt = n; sfx.step(); } }
  if (hold && (self.mv || !live)) hold = null; if (hold) { const u = (n - hold.at) / G.SEARCH; if (Math.floor(u * 7) !== hold.k) { hold.k = Math.floor(u * 7); sfx.rummage(); } if (u >= 1 && !hold.done) { hold.done = 1; S.send({ t: 'search', i: hold.i }); setTimeout(() => { if (hold && hold.done) hold = null; }, 1500); } }
  if (!m.out && !sync && (n - sent > 1000 || n - sent > 110 && (self.mv || was2 !== self.mv))) { sent = n; was2 = self.mv; S.send({ t: 'pos', x: Math.round(self.x * 50), y: Math.round(self.y * 50), d: Math.round(self.dir * 100), m: self.mv ? 1 : 0, ep: st.ep }); }
  // vue
  const dpr = Math.min(2, devicePixelRatio || 1), VW = innerWidth, VH = innerHeight; if (cv.width !== Math.round(VW * dpr) || cv.height !== Math.round(VH * dpr)) { cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr); } const U = Math.max(VH / 8.8, VW / 21); cam.x += (self.x - cam.x) * Math.min(1, dt * 9); cam.y += (self.y - .4 - cam.y) * Math.min(1, dt * 9);
  mapC ||= A.drawMap(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0d0b26'; g.fillRect(0, 0, VW, VH); g.save(); g.translate(VW / 2, VH / 2); g.scale(U, U); g.translate(-cam.x, -cam.y); g.imageSmoothingQuality = 'high'; g.drawImage(mapC, 0, 0, M.W, M.H);
  const dark = st.dark - (n - st.at) > 0, R = seeR(n), all = !live, vis = (x, y) => { if (all) return true; const d = Math.hypot(x - self.x, y - self.y); return d < 14 && (d < R - .2 || !dark && A_lit(x, y)) && M.sees(self.x, self.y, x, y, 14, st.locks); };
  A.exitDoor(g, st.placed, T); for (const i of st.locks) A.lockedDoor(g, M.DOORS[i], T);
  const L = [], X0 = cam.x - VW / U / 2 - 3, X1 = cam.x + VW / U / 2 + 3, Y0 = cam.y - VH / U / 2 - 3, Y1 = cam.y + VH / U / 2 + 4, on = o => o.x < X1 && o.x + o.w > X0 && o.y < Y1 && o.y + o.h > Y0;
  for (const s of M.SPOTS) if (on(s)) L.push([s.y + s.h, () => A.furniture(g, s, st.done.includes(s.i), T)]); for (const s of M.SOLIDS) if (on(s)) L.push([s.y + s.h, () => A.furniture(g, s, false, T)]); L.push([M.BELL.y, () => A.bell(g, T)]);
  for (const b of st.bodies) if (vis(b.x, b.y)) { const p = by(b.id); L.push([b.y, () => { g.save(); g.translate(b.x, b.y); A.corpse(g, p ? p.c : 0, T); g.restore(); }]); }
  let nearJ = 99; const draw = (p, q, f, isMe) => L.push([q.y, () => { g.save(); g.translate(q.x, q.y); const ghost = !p.alive; if (f & 2 && !ghost) A.jinn(g, T, f & 4); else { A.person(g, p.c, T + p.id, { dir: q.dir, mv: f & 1, busy: f & 8, ghost }); if (!isMe || ghost) { g.font = '600 .3px Readex, sans-serif'; g.textAlign = 'center'; g.lineWidth = .08; g.strokeStyle = '#0d0b26'; g.lineJoin = 'round'; g.strokeText(p.name, 0, -1.52); g.fillStyle = my.role === 'jinn' || !ghost ? '#fff4dc' : '#cfe2ff'; g.fillText(p.name, 0, -1.52); } } g.restore(); }]);
  for (const [id, b] of peers) { const p = by(id), q = p && !p.out && where(b, n); if (!q) continue; if (q.f & 2) nearJ = Math.min(nearJ, Math.hypot(q.x - self.x, q.y - self.y)); if (!p.alive && live) continue; if (vis(q.x, q.y)) draw(p, q, q.f, false); }
  if (!m.out) draw(m, self, (self.mv ? 1 : 0) | (my.form > n ? 2 : 0) | (my.stun > n ? 4 : 0) | (hold ? 8 : 0), true);
  L.sort((a, b) => a[0] - b[0]); for (const l of L) l[1](); A.lamps(g, T, dark);
  const o = live && !hold && options(n); if (o && o.k === 'search') { const s = M.SPOTS[o.i], z = Math.sin(T * 5) * .06; g.strokeStyle = '#ffd36a'; g.lineWidth = .06; g.beginPath(); g.roundRect(s.x - .12 - z, s.y - .3 - z, s.w + .24 + z * 2, s.h + .4 + z * 2, .15); g.stroke(); }
  parts = parts.filter(p => (p.l -= dt * 1.3) > 0); for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = p.l; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s * (2 - p.l), 0, 7); g.fill(); } g.globalAlpha = 1; g.restore();
  A.darkness(g, VW, VH, cam, U, self, all ? 12 : R, { locks: all ? null : st.locks, dark, all, t: T, exit: st.placed >= 5 });
  // interface
  if (H.kk !== (o ? o.k : '')) { H.kk = o ? o.k : ''; H.act.classList.toggle('none', !o); H.actI.innerHTML = ico(o ? o.k === 'place' ? 'key' : o.k : 'search'); H.actT.textContent = hold ? t('searching') : o ? t(o.k) : ''; H.act.setAttribute('aria-label', o ? t(o.k) : t('search')); } const ring = H.act.querySelector('.p'); ring.style.strokeDashoffset = hold ? 295 * (1 - Math.min(1, (n - hold.at) / G.SEARCH)) : 295; if (hold) { H.act.classList.remove('none'); H.actT.textContent = t('searching'); H.kk = 'hold'; }
  if (H.hunt) { const f = my.form > n; if (H.ff !== f) { H.ff = f; H.hunt.firstChild.outerHTML = ico(f ? 'kill' : 'hunt'); H.hunt.querySelector('span').textContent = t(f ? 'kill' : 'hunt'); } cool(H.hunt, f ? 0 : my.kill, n); cool(H.dark, my.darkCd, n); cool(H.lock, my.lockCd, n); }
  const fr = Math.min(1, Math.max(0, 1 - (st.left - (n - st.at)) / st.total)); H.moon.style.left = fr * 100 + '%'; const rm = M.roomAt(self.x, self.y), rn = rm ? rm.id : was; if (rn !== was) { was = rn; H.room.textContent = t(rn); }
  const x = H.mini.getContext('2d'); x.drawImage(miniC, 0, 0); for (const b of all ? [...peers] : []) { const p = by(b[0]), q = p && p.alive && where(b[1], n); if (q) { x.fillStyle = A.COLORS[p.c % 8]; x.fillRect(q.x * 3 - 2, q.y * 3 - 2, 5, 5); } } x.fillStyle = '#fff'; x.beginPath(); x.arc(self.x * 3, self.y * 3, 4.5, 0, 7); x.fill();
  const fear = live && my.role !== 'jinn' && nearJ < 9 ? 1 - nearJ / 9 : 0; H.vig.style.opacity = fear * (.45 + .3 * Math.sin(n / 160)); if (fear && n > beat) { beat = n + 950 - fear * 480; sfx.beat(.4 + fear * .6); }
}
let was2 = false; const A_lit = (x, y) => M.LAMPS.some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < 9.6);

// ---- réunion ----
let voted = null; function meet() {
  document.body.classList.remove('live'); const m = mine(), q = st.meet; if (!m || !q) return; const a = by(q.by), b = q.body != null && by(q.body); if (page !== 'meet') voted = null;
  if (q.res) { const v = by(q.res.id); if (H.vd === st.ep) return; H.vd = st.ep; if (v && v.role === 'jinn') sfx.hunt(.8); else sfx.none(); return show('meet', h('div', { cls: 'meet', style: v && v.role === 'jinn' ? 'background:#5e0f1a' : '' }, h('div', { cls: 'verdict', style: 'grid-row:1/-1' }, v && face(v, { jinn: v.role === 'jinn' }), h('h1', { dir: 'auto' }, v ? t(v.role === 'jinn' ? 'm_was' : 'm_wasnt', v.name) : t('m_none'))))); }
  const can = m.alive && !m.out && voted === null && !q.voted.includes(me), cast = id => () => { voted = id; sfx.vote(); S.send({ t: 'vote', id }); meet(); };
  keepFocus(() => show('meet', h('div', { cls: 'meet' }, h('header', {}, h('div', {}, h('h2', {}, t('m_q')), h('p', {}, b ? t('m_body', a ? a.name : '', b.name) : t('m_bell', a ? a.name : ''))), H.tm = h('b', { cls: 'tm' })),
    h('div', { cls: 'vote' }, st.players.filter(p => !p.out).map(p => h('button', { type: 'button', cls: (p.alive ? '' : 'ko') + (voted === p.id ? ' sel' : ''), disabled: !can || !p.alive || p.id === me, onclick: cast(p.id) }, face(p, { ghost: !p.alive }), h('b', { dir: 'auto' }, p.name), h('small', {}, q.voted.includes(p.id) ? t('voted') : p.id === me ? t('you') : ''))), m.alive ? btn(t('skip'), 'skip' + (voted === 0 ? ' sel' : ''), cast(0), { disabled: !can }) : h('p', { style: 'grid-column:1/-1' }, t('deadvote'))), chatBox(!m.alive), turn()))); clock();
}
function clock() { clearTimeout(clock.t); if (page !== 'meet' || !H.tm || !H.tm.isConnected) return; H.tm.textContent = Math.ceil(Math.max(0, st.left - (performance.now() - st.at)) / 1000); clock.t = setTimeout(clock, 250); }

// ---- fin ----
function ending() {
  const m = mine(); if (!m) return; cancelAnimationFrame(raf); raf = 0; document.body.classList.remove('live'); const w = st.win, j = st.players.find(p => p.role === 'jinn'), out = w.out.map(by).filter(Boolean).map(p => p.name).join(', ');
  const why = w.side === 'human' ? (j && !j.alive ? t('w_caught') : t('w_out', out)) : st.players.some(p => p.alive && p.role === 'human' && !p.out) ? t('w_dawn') : t('w_all');
  show('end', h('div', { cls: 'endw' + (w.side === 'jinn' ? ' jw' : '') }, h('div', { cls: 'page end' }, h('h1', {}, t('w_' + w.side)), h('div', { cls: 'scroll' }, h('p', { dir: 'auto' }, why), h('p', {}, h('b', { dir: 'auto' }, j ? t('jinnis', j.name) : '')), h('div', { cls: 'who' }, st.players.map(p => h('div', { cls: (p.alive ? '' : 'ko') + (p.role === 'jinn' ? ' j' : '') }, face(p, { jinn: p.role === 'jinn', ghost: !p.alive && p.role !== 'jinn' }), p.name)))),
    h('div', { cls: 'foot' }, m.host ? btn(t('rematch'), 'big main', () => { full(); S.send({ t: 'again' }); if (kind === 'solo') S.send({ t: 'start' }); }) : h('p', {}, t('waitre')), btn(t('home'), 'big line', home)))));
}
window.__back = () => { const d = document.querySelector('.dialog'); if (d) return d.remove(); if (page === 'home') return NATIVE && NATIVE.exit(); if (page === 'server') return create(); if (S && me && st && page !== 'end') return quit(); home(); };
document.addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
const pre = /^#([A-Za-z0-9]{5})$/.exec(location.hash); home();
if (pre) { const c = pre[1].toUpperCase(); if (store.get('Name')) joinPage(c); else { const b = document.querySelector('.home .alt'); b.replaceWith(btn(t('join') + ' ' + c, 'big alt', () => { unlock(); if (!store.get('Name')) { toast(t('namefirst')); $('name').focus(); } else enter('web', { code: c }); })); } }
