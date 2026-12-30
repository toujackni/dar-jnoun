// Tous les dessins : sols, murs, meubles, personnages, obscurité.
import { W, H, ROOMS, DOORS, EXIT, SPOTS, SOLIDS, LAMPS, BELL, isWall, roomAt, ray } from './map.js';
export const COLORS = ['#f2a81d', '#2fb38a', '#e4572e', '#8fc7ff', '#d77fd0', '#e9e2cf', '#9ccc3c', '#c9864b'];
const T = 64, seedy = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tint = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
const star = (g, x, y, r, c) => { g.fillStyle = c; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); };
const FLOOR = { kitchen: ['#b8674a', '#a95a40'], salon: ['#c9a676', '#bf9a69'], library: ['#8a5a3a', '#7d5034'], hammam: ['#5aa79c', '#4e988e'], workshop: ['#a98d6b', '#9d8261'], garden: ['#4f7d46', '#477340'], mirrors: ['#6c5a92', '#624f88'], kids: ['#cf9d4e', '#c59244'], cellar: ['#6f6a78', '#65606e'], room1: ['#94603f', '#885638'], room2: ['#94603f', '#885638'], hall: ['#e6dcc6', '#34304f'], store: ['#7b7480', '#706976'], court: ['#c98a5e', '#c08053'], none: ['#a08a72', '#977f68'] };
const WALL = '#3d3464', FACE = '#e3cfaa';

export function drawMap() {
  const c = mk(W * T, H * T), g = c.getContext('2d'); g.fillStyle = WALL; g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (isWall(x, y)) continue; const r = roomAt(x, y), id = r ? r.id : 'none', X = x * T, Y = y * T, open = id === 'court' && x > 15 && x < 30 && y > 10 && y < 23;
    const [a, b] = FLOOR[id]; g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(X, Y, T, T);
    if (open) { g.fillStyle = '#e9e4d4'; g.fillRect(X, Y, T, T); star(g, X + T / 2, Y + T / 2, 15, (x + y) % 2 ? '#1f8a6c' : '#2b3bd1'); star(g, X + T / 2, Y + T / 2, 6, '#e9e4d4'); g.fillStyle = '#f2a81d'; for (const [i, j] of [[0, 0], [T, 0], [0, T], [T, T]]) { g.save(); g.translate(X + i, Y + j); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore(); } }
    else if (id === 'hammam') { g.fillStyle = '#ffffff30'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(X + i * 16 + 1, Y + j * 16 + 1, 14, 14); }
    else if (id === 'garden') { g.strokeStyle = '#7fb069'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const u = X + seedy(x + i, y) * T, v = Y + seedy(x, y + i * 3) * T; g.beginPath(); g.moveTo(u, v); g.lineTo(u - 4, v - 10); g.moveTo(u, v); g.lineTo(u + 5, v - 8); g.stroke(); } }
    else if (['library', 'room1', 'room2', 'workshop'].includes(id)) { g.fillStyle = '#00000026'; for (let i = 0; i < 3; i++) g.fillRect(X, Y + i * 21 + 20, T, 2); g.fillRect(X + ((y * 3 + x) % 4) * 16, Y, 2, 20); }
    else { g.strokeStyle = '#0000001f'; g.lineWidth = 2; g.strokeRect(X + 1, Y + 1, T - 2, T - 2); }
    if (id === 'cellar' || id === 'store') { g.fillStyle = '#00000022'; if (seedy(x, y) > .6) g.fillRect(X + seedy(y, x) * 40, Y + seedy(x + 3, y) * 40, 18, 3); }
  }
  // tapis
  const rug = (x, y, w, h, a, b) => { g.fillStyle = a; g.fillRect(x * T, y * T, w * T, h * T); g.strokeStyle = b; g.lineWidth = 6; g.strokeRect(x * T + 10, y * T + 10, w * T - 20, h * T - 20); for (let i = 1; i < w * 1.4; i++) star(g, (x + i * w / Math.ceil(w * 1.4)) * T, (y + h / 2) * T, 11, b); g.fillStyle = b; for (let i = 0; i < h * 6; i++) { g.fillRect(x * T - 8, y * T + i * T / 6 + 3, 8, 4); g.fillRect((x + w) * T, y * T + i * T / 6 + 3, 8, 4); } };
  rug(13.4, 3.2, 6.6, 2.8, '#9c2f38', '#f2c35a'); rug(26.4, 3.6, 4, 2.6, '#23407f', '#e9d9a8'); rug(15, 28.4, 3.4, 2.6, '#7a2f6b', '#f0c98a'); rug(27.4, 28.4, 3.6, 2.2, '#1f6b57', '#f0dca0'); rug(36.6, 19.4, 4, 3, '#c9462f', '#ffe2a0'); rug(37, 10.4, 5, 3, '#31245c', '#b9a5f0');
  // murs : dessus sombre, face éclairée avec un bandeau de zellige
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isWall(x, y)) {
    const X = x * T, Y = y * T; if (seedy(x, y) > .7) { g.fillStyle = '#ffffff0a'; g.fillRect(X + 8, Y + 10, 34, 18); }
    if (y + 1 < H && !isWall(x, y + 1)) { g.fillStyle = FACE; g.fillRect(X, Y + 14, T, T - 14); g.fillStyle = '#c9b189'; g.fillRect(X, Y + 14, T, 5); g.fillStyle = '#1f8a6c'; g.fillRect(X, Y + 42, T, 22); for (let i = 0; i < 4; i++) { g.save(); g.translate(X + 8 + i * 16, Y + 53); g.rotate(Math.PI / 4); g.fillStyle = i % 2 ? '#fff4dc' : '#2b3bd1'; g.fillRect(-5, -5, 10, 10); g.restore(); } g.fillStyle = '#00000050'; g.fillRect(X, Y + T, T, 9); }
    g.fillStyle = '#5a4d8c'; if (!isWall(x, y - 1)) g.fillRect(X, Y, T, 4); if (!isWall(x - 1, y)) g.fillRect(X, Y, 4, T); if (!isWall(x + 1, y)) g.fillRect(X + T - 4, Y, 4, T);
  }
  for (const d of DOORS) { g.fillStyle = '#6b3f22'; if (d.v) { g.fillRect(d.x * T, d.y * T - 6, T, 10); g.fillRect(d.x * T, (d.y + 2) * T - 4, T, 10); } else { g.fillRect(d.x * T - 5, d.y * T, 11, T); g.fillRect((d.x + 2) * T - 6, d.y * T, 11, T); } g.fillStyle = '#ffffff14'; g.fillRect(d.x * T, d.y * T, (d.v ? 1 : 2) * T, (d.v ? 2 : 1) * T); }
  return c;
}
export function drawMini(s) { const c = mk(W * s, H * s), g = c.getContext('2d'); g.fillStyle = '#0d0b26c0'; g.fillRect(0, 0, c.width, c.height); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!isWall(x, y)) { g.fillStyle = x > 15 && x < 30 && y > 10 && y < 23 ? '#8f9bff' : '#5561d8'; g.fillRect(x * s, y * s, s, s); } g.fillStyle = '#f2a81d'; g.fillRect(EXIT.x * s, 31 * s, 2 * s, 2 * s); return c; }

// ---- meubles (unité : la case) ----
const box = (g, w, h, z, top, front) => { g.fillStyle = '#00000045'; g.fillRect(-.04, h - .1, w + .08, .22); g.fillStyle = front; g.fillRect(0, h - z, w, z); g.fillStyle = top; g.fillRect(0, -z, w, h); g.fillStyle = '#ffffff22'; g.fillRect(0, -z, w, .05); };
const el = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
export function furniture(g, o, done, t) {
  const { k, w, h } = o; g.save(); g.translate(o.x, o.y);
  switch (k) {
    case 'chest': box(g, w, h, .34, done ? '#2a1810' : '#a4632f', '#7d4620'); if (done) { g.fillStyle = '#8b5226'; g.fillRect(0, -.62, w, .3); } g.fillStyle = '#e0b04a'; for (const x of [.16, w - .26]) g.fillRect(x, -.34, .1, h + (done ? -.3 : 0) + .34); g.fillRect(w / 2 - .1, h - .32, .2, .2); break;
    case 'jar': el(g, w / 2, h - .08, .42, .16, '#00000050'); g.fillStyle = '#b5533a'; g.beginPath(); g.moveTo(.3, -.3); g.bezierCurveTo(-.12, .1, .05, .82, .32, .9); g.lineTo(.68, .9); g.bezierCurveTo(.95, .82, 1.12, .1, .7, -.3); g.fill(); g.fillStyle = '#fff4dc'; g.fillRect(.08, .22, .84, .08); g.fillStyle = '#2b3bd1'; for (let i = 0; i < 5; i++) g.fillRect(.13 + i * .16, .34, .08, .08); el(g, .5, -.3, .24, .1, done ? '#1a0d0a' : '#8f3f2b'); break;
    case 'shelf': box(g, w, h, .75, '#7a4a28', '#4a2b17'); for (let r = 0; r < 2; r++) for (let i = 0; i < w * 3 - 1; i++) { g.fillStyle = done && i % 2 ? '#2b1a10' : ['#e4572e', '#f2a81d', '#2fb38a', '#8fc7ff', '#fff4dc'][(i * 3 + r) % 5]; g.fillRect(.14 + i * .31, h - .68 + r * .34, .18, .24); } break;
    case 'books': box(g, w, h, .85, '#6b3f22', '#3a2113'); for (let r = 0; r < 2; r++) for (let i = 0; i < w * 6 - 1; i++) { if (done && (i + r) % 3 === 0) continue; g.fillStyle = ['#9c2f38', '#23407f', '#1f6b57', '#c9864b', '#7a2f6b'][(i * 7 + r * 2) % 5]; g.fillRect(.1 + i * .16, h - .8 + r * .38, .12, .32); } break;
    case 'sofa': box(g, w, h, .3, '#9c2f38', '#7a2029'); g.fillStyle = '#b8434c'; g.fillRect(0, -.55, w, .4); for (let i = 0; i < w; i++) { g.fillStyle = i % 2 ? '#f2c35a' : '#2b3bd1'; g.beginPath(); g.roundRect(i + .16, done ? -.02 : -.2, .66, .42, .1); g.fill(); } break;
    case 'oven': box(g, w, h, .7, '#c98a5e', '#a95a40'); g.fillStyle = '#1a0d0a'; g.beginPath(); g.arc(w / 2, h - .06, .42, Math.PI, 0); g.fill(); if (!done) { el(g, w / 2, h - .14, .2 + Math.sin(t * 7) * .03, .12, '#f2761d'); el(g, w / 2, h - .12, .1, .08, '#ffe07a'); } break;
    case 'basin': box(g, w, h, .3, '#e9e4d4', '#1f8a6c'); g.fillStyle = done ? '#2d5f70' : '#59b5cf'; g.fillRect(.15, -.18, w - .3, h - .24); g.strokeStyle = '#ffffff60'; g.lineWidth = .04; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(.6 + i * .9, .2, .14 + (t * .3 + i * .3) % .3, 0, 7); g.stroke(); } break;
    case 'basket': el(g, w / 2, h - .1, .46, .2, '#00000045'); g.fillStyle = '#b98a4a'; g.beginPath(); g.roundRect(.06, .05, .88, h - .15, .2); g.fill(); g.strokeStyle = '#8a6230'; g.lineWidth = .05; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(.08, .3 + i * .18); g.lineTo(.92, .3 + i * .18); g.stroke(); } el(g, .5, .1, .4, .17, done ? '#3a2612' : '#e9e2cf'); break;
    case 'mirror': box(g, w, h, .3, '#8a5a2a', '#6b3f22'); g.fillStyle = '#e0b04a'; g.beginPath(); g.ellipse(w / 2, -.35, w / 2, .8, 0, 0, 7); g.fill(); g.fillStyle = done ? '#2a2650' : '#a9c8e8'; g.beginPath(); g.ellipse(w / 2, -.35, w / 2 - .12, .67, 0, 0, 7); g.fill(); g.strokeStyle = '#ffffff90'; g.lineWidth = .05; g.beginPath(); g.moveTo(w / 2 - .2, -.1); g.lineTo(w / 2 + .15, -.7); g.stroke(); break;
    case 'bed': box(g, w, h, .25, '#e9e2cf', '#7d4620'); g.fillStyle = '#2b3bd1'; g.fillRect(0, .55, w, h - .8); g.fillStyle = '#f2a81d'; g.fillRect(0, .55, w, .14); star(g, w / 2, h * .55, .22, '#f2a81d'); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(.2, done ? .2 : -.12, w - .4, .5, .14); g.fill(); break;
    case 'toys': box(g, w, h, .3, '#2fb38a', '#1f7a5e'); for (let i = 0; i < 3; i++) el(g, .4 + i * .6, done ? .1 : -.25, .2, .2, ['#e4572e', '#f2a81d', '#8fc7ff'][i]); break;
    case 'well': el(g, w / 2, h - .3, w / 2 + .1, .55, '#00000045'); g.fillStyle = '#9a93a6'; g.beginPath(); g.ellipse(w / 2, h - .5, w / 2, .6, 0, 0, 7); g.fill(); g.fillRect(0, .3, w, h - .8); el(g, w / 2, .3, w / 2, .5, '#b9b2c4'); el(g, w / 2, .3, w / 2 - .22, .34, '#0d0b26'); g.fillStyle = '#6b3f22'; g.fillRect(.05, -1.1, .12, 1.4); g.fillRect(w - .17, -1.1, .12, 1.4); g.fillRect(-.1, -1.2, w + .2, .16); break;
    case 'fountain': { el(g, w / 2, h / 2 + .2, w / 2 + .1, h / 2 + .1, '#00000040'); star(g, w / 2, h / 2, .98, '#1f8a6c'); star(g, w / 2, h / 2, .84, '#e9e4d4'); star(g, w / 2, h / 2, .72, '#3f9fc4'); g.strokeStyle = '#ffffff70'; g.lineWidth = .04; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(w / 2, h / 2, .2 + (t * .35 + i * .4) % .8, 0, 7); g.stroke(); } el(g, w / 2, h / 2 - .1, .3, .2, '#e9e4d4'); g.fillStyle = '#d9eefb'; for (let i = 0; i < 6; i++) { const u = (t * 1.3 + i / 6) % 1; el(g, w / 2 + Math.cos(i * 1.05) * u * .5, h / 2 - .3 - Math.sin(u * Math.PI) * .5 + u * .3, .05, .06, '#d9eefb'); } break; }
    case 'tree': el(g, w / 2, h / 2 + .1, .8, .4, '#00000050'); g.fillStyle = '#6b3f22'; g.fillRect(w / 2 - .12, -.8, .24, 1.2); for (const [i, j, r] of [[-.45, -1.1, .6], [.45, -1.1, .6], [0, -1.6, .7], [0, -.95, .6]]) el(g, w / 2 + i, j, r, r * .85, i ? '#2f6b45' : '#3a8055'); for (const [i, j] of [[-.5, -1.2], [.3, -.8], [.5, -1.4], [-.1, -1.7], [0, -1.1]]) el(g, w / 2 + i, j, .1, .1, '#f28a1d'); break;
    case 'pillar': box(g, w, h, .2, '#e9e4d4', '#c9b189'); g.fillStyle = '#e3cfaa'; g.fillRect(.1, -1.5, w - .2, h + 1.2); g.fillStyle = '#1f8a6c'; g.fillRect(.1, -.4, w - .2, .3); g.fillStyle = '#c9b189'; g.fillRect(0, -1.66, w, .22); break;
    case 'table': box(g, w, h, .3, '#a4632f', '#7d4620'); el(g, w / 2, h / 2 - .32, .34, .2, '#c9cfd6'); el(g, w / 2, h / 2 - .5, .13, .15, '#dfe5ea'); break;
    case 'bench': box(g, w, h, .3, '#8a5a3a', '#6b3f22'); g.fillStyle = '#c9cfd6'; g.fillRect(.2, .2, .5, .08); g.fillRect(.3, .7, .08, .5); break;
  }
  g.restore();
}
export function exitDoor(g, placed, t) {
  g.save(); g.translate(EXIT.x, 32); const open = placed >= 5; if (open) { g.fillStyle = '#ffe9b0'; g.fillRect(0, -.1, 2, 1.2); g.fillStyle = '#ffd36a60'; g.beginPath(); g.moveTo(0, 0); g.lineTo(2, 0); g.lineTo(3, -2.6); g.lineTo(-1, -2.6); g.fill(); g.fillStyle = '#7d4620'; g.fillRect(-.3, -.1, .34, 1); g.fillRect(1.96, -.1, .34, 1); }
  else { g.fillStyle = '#7d4620'; g.fillRect(-.05, -.12, 2.1, .95); g.fillStyle = '#5a3015'; g.fillRect(.97, -.12, .06, .95); g.fillStyle = '#e0b04a'; for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) el(g, .14 + i * .285, .02 + j * .66, .05, .05, '#e0b04a'); for (let i = 0; i < 5; i++) { const x = .3 + i * .35; el(g, x, .34, .14, .15, i < placed ? '#ffd36a' : '#2a1810'); if (i < placed) { g.fillStyle = '#7d4620'; g.fillRect(x - .02, .28, .04, .14); } } }
  g.restore();
}
export function lockedDoor(g, d, t) { g.save(); g.translate(d.x, d.y); g.fillStyle = '#4a2b8f'; if (d.v) g.fillRect(.2, 0, .6, 2); else g.fillRect(0, .1, 2, .8); g.strokeStyle = '#b9a5f0'; g.lineWidth = .07; g.globalAlpha = .6 + Math.sin(t * 8) * .3; for (let i = 0; i < 3; i++) { g.beginPath(); if (d.v) { g.moveTo(.2, .3 + i * .6); g.lineTo(.8, .6 + i * .6); } else { g.moveTo(.3 + i * .6, .1); g.lineTo(.6 + i * .6, .9); } g.stroke(); } g.restore(); }
export function bell(g, t) { g.save(); g.translate(BELL.x, BELL.y); el(g, 0, .1, .5, .22, '#00000045'); g.fillStyle = '#6b3f22'; g.fillRect(-.45, -.9, .1, 1); g.fillRect(.35, -.9, .1, 1); g.fillRect(-.5, -.98, 1, .1); g.rotate(Math.sin(t * 2) * .04); g.fillStyle = '#e0b04a'; g.beginPath(); g.moveTo(-.1, -.88); g.quadraticCurveTo(-.2, -.4, -.32, -.3); g.lineTo(.32, -.3); g.quadraticCurveTo(.2, -.4, .1, -.88); g.fill(); el(g, 0, -.26, .08, .08, '#8a6230'); g.restore(); }

// ---- personnages ----
export function person(g, c, t, o = {}) { // o : dir (rad), mv, ghost, busy, name
  const col = COLORS[c % 8], bob = o.mv ? Math.abs(Math.sin(t * 9)) * .07 : Math.sin(t * 2) * .012, sway = o.mv ? Math.sin(t * 9) * .06 : 0, dx = Math.cos(o.dir || 0), up = Math.sin(o.dir || 0) < -.55; g.save();
  if (o.ghost) g.globalAlpha *= .6; else el(g, 0, .02, .36, .15, '#00000066'); g.translate(0, -bob - (o.ghost ? .15 + Math.sin(t * 2.4) * .06 : 0)); const main = o.ghost ? '#cfe2ff' : col, dark = o.ghost ? '#93b4e8' : tint(col, -.28);
  if (!o.ghost) { g.fillStyle = '#5a3015'; g.beginPath(); g.ellipse(-.13 + sway, 0, .11, .06, 0, 0, 7); g.ellipse(.13 - sway, 0, .11, .06, 0, 0, 7); g.fill(); }
  g.fillStyle = main; g.beginPath(); g.moveTo(-.2, -.72); g.quadraticCurveTo(-.34, -.4, -.34, -.04); if (o.ghost) for (let i = 0; i < 4; i++) g.quadraticCurveTo(-.34 + i * .17 + .085, .08 + Math.sin(t * 5 + i) * .04, -.34 + (i + 1) * .17, -.02); else g.quadraticCurveTo(0, .06, .34, -.04); g.quadraticCurveTo(.34, -.4, .2, -.72); g.fill();
  g.strokeStyle = dark; g.lineWidth = .045; g.beginPath(); g.moveTo(0, -.6); g.lineTo(0, -.06); g.stroke(); g.fillStyle = dark; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * .29, -.42 + (o.busy ? Math.sin(t * 12 + s) * .05 : 0), .085, .2, s * -.25, 0, 7); g.fill(); }
  g.fillStyle = main; g.beginPath(); g.moveTo(-.29, -.82); g.quadraticCurveTo(-.3, -1.2, dx * -.08, -1.36); g.quadraticCurveTo(.3, -1.2, .29, -.82); g.quadraticCurveTo(0, -.58, -.29, -.82); g.fill();
  if (!up) { el(g, dx * .06, -.9, .19, .2, o.ghost ? '#eef5ff' : '#1a1433'); if (!o.ghost) el(g, dx * .06, -.88, .165, .17, ['#e8b98c', '#c98f62', '#8f5f3f', '#dba679'][c % 4]); for (const s of [-1, 1]) { el(g, dx * .11 + s * .075, -.91, .035, o.busy ? .015 : .045, o.ghost ? '#3a5fae' : '#1a1433'); } }
  else { g.strokeStyle = dark; g.beginPath(); g.moveTo(0, -1.3); g.lineTo(0, -.75); g.stroke(); }
  if (!o.ghost) { const s = dx < 0 ? -1 : 1; g.fillStyle = '#3a2612'; g.fillRect(s * .4 - .02, -.5, .04, .1); el(g, s * .4, -.32, .09, .12, '#ffcf5a'); el(g, s * .4, -.32, .045, .07, '#fff7d8'); g.strokeStyle = '#6b3f22'; g.lineWidth = .025; g.strokeRect(s * .4 - .08, -.43, .16, .22); } g.restore();
}
export function jinn(g, t, stun) {
  g.save(); el(g, 0, .02, .5, .2, '#00000080'); if (stun) g.translate(Math.sin(t * 40) * .05, 0);
  for (let i = 0; i < 9; i++) { const u = (t * .5 + i / 9) % 1; g.globalAlpha = (1 - u) * .5; el(g, Math.sin(i * 2.4 + t) * .45, -.1 - u * 1.9, .26 * (1 - u) + .06, .22 * (1 - u) + .06, i % 2 ? '#2a1c5e' : '#151033'); } g.globalAlpha = 1;
  g.fillStyle = '#120c2e'; g.beginPath(); g.moveTo(-.3, -1.2); for (let i = 0; i <= 5; i++) g.lineTo(-.45 - Math.sin(t * 6 + i) * .05, -1 + i * .2); for (let i = 0; i <= 6; i++) g.lineTo(-.45 + i * .15, .02 + (i % 2 ? .1 : 0) + Math.sin(t * 8 + i) * .04); for (let i = 5; i >= 0; i--) g.lineTo(.45 + Math.sin(t * 6 + i + 2) * .05, -1 + i * .2); g.lineTo(.3, -1.2); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(0, -1.32, .3, .34, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-.2, -1.55); g.quadraticCurveTo(-.42, -1.7, -.34, -2); g.quadraticCurveTo(-.18, -1.8, -.06, -1.62); g.moveTo(.2, -1.55); g.quadraticCurveTo(.42, -1.7, .34, -2); g.quadraticCurveTo(.18, -1.8, .06, -1.62); g.fill();
  g.strokeStyle = '#120c2e'; g.lineWidth = .1; g.lineCap = 'round'; for (const s of [-1, 1]) { const a = Math.sin(t * 5 + s) * .08; g.beginPath(); g.moveTo(s * .3, -1); g.quadraticCurveTo(s * .75, -1 + a, s * .68, -.55 + a); g.stroke(); g.lineWidth = .04; for (const k of [-.1, 0, .1]) { g.beginPath(); g.moveTo(s * .68 + k, -.55 + a); g.lineTo(s * .7 + k * 1.6, -.36 + a); g.stroke(); } g.lineWidth = .1; }
  const e = stun ? '#8f86b8' : '#ff3b2e'; g.shadowColor = e; g.shadowBlur = stun ? 0 : 18; for (const s of [-1, 1]) { g.fillStyle = e; g.beginPath(); g.ellipse(s * .12, -1.34, .075, .05, s * .4, 0, 7); g.fill(); } g.shadowBlur = 0; g.restore();
}
export function corpse(g, c, t) { g.save(); el(g, 0, .05, .6, .2, '#00000066'); g.fillStyle = COLORS[c % 8]; g.beginPath(); g.ellipse(0, -.08, .55, .2, .1, 0, 7); g.fill(); el(g, .5, -.12, .2, .18, tint(COLORS[c % 8], -.2)); g.fillStyle = '#fff4dc'; g.fillRect(-.72, -.3, .08, .3); el(g, -.68, -.38 + Math.sin(t * 9) * .01, .05, .09, '#ffcf5a'); g.restore(); }

// ---- obscurité : on découpe la lumière dans un calque de nuit ----
let D = null;
export function darkness(g, VW, VH, cam, U, me, R, o) { // o : locks, dark, all (fantôme), t
  const s = .5, w = Math.ceil(VW * s), h = Math.ceil(VH * s); if (!D || D.width !== w || D.height !== h) D = mk(w, h); const d = D.getContext('2d'), X = x => (x - cam.x) * U * s + w / 2, Y = y => (y - cam.y) * U * s + h / 2;
  d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, w, h); d.fillStyle = o.all ? '#1a2466b0' : o.dark ? '#07051cfb' : '#0c0a2ceb'; d.fillRect(0, 0, w, h); d.globalCompositeOperation = 'destination-out';
  const glow = (x, y, r, a) => { const G = d.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * U * s); G.addColorStop(0, `rgba(0,0,0,${a})`); G.addColorStop(.55, `rgba(0,0,0,${a * .6})`); G.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = G; };
  if (!o.dark) for (const [x, y] of LAMPS) { const r = 3.3 + Math.sin(o.t * 3 + x) * .08; if (Math.abs(X(x) - w / 2) > w || Math.abs(Y(y) - h / 2) > h) continue; glow(x, y, r, .5); d.beginPath(); d.arc(X(x), Y(y), r * U * s, 0, 7); d.fill(); }
  const n = 200; R += Math.sin(o.t * 5) * .06; glow(me.x, me.y - .3, R, 1); d.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), k = Math.min(R, ray(me.x, me.y - .05, c, q, R, o.locks) + (q < 0 ? .75 : .28)); d.lineTo(X(me.x + c * k), Y(me.y + q * k)); } d.fill();
  if (o.exit) { glow(23, 31.6, 2.6, .8); d.beginPath(); d.arc(X(23), Y(31.6), 2.6 * U * s, 0, 7); d.fill(); }
  g.drawImage(D, 0, 0, VW, VH);
  // chaleur de la lanterne
  if (!o.all) { const px = (me.x - cam.x) * U + VW / 2, py = (me.y - .3 - cam.y) * U + VH / 2, G = g.createRadialGradient(px, py, 0, px, py, R * U); G.addColorStop(0, '#ffb34738'); G.addColorStop(1, '#ffb34700'); g.globalCompositeOperation = 'lighter'; g.fillStyle = G; g.fillRect(0, 0, VW, VH); g.globalCompositeOperation = 'source-over'; }
}
export function lamps(g, t, dark) { for (const [x, y] of LAMPS) { g.fillStyle = '#3a2612'; g.fillRect(x - .02, y - .9, .04, .3); el(g, x, y - .45, .15, .2, dark ? '#3a3550' : '#ffc14d'); if (!dark) el(g, x, y - .45, .07, .1, '#fff7d8'); g.strokeStyle = '#6b3f22'; g.lineWidth = .04; g.strokeRect(x - .14, y - .64, .28, .38); } }
export { SPOTS, SOLIDS };
