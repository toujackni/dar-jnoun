// Le riad : murs, portes, meubles. Partagé par l'hôte, les joueurs et les robots. Unité = une case.
export const W = 46, H = 34;
export const ROOMS = [
  ['kitchen', 2, 2, 10, 6], ['salon', 12, 2, 21, 6], ['library', 23, 2, 33, 6], ['hammam', 35, 2, 43, 6],
  ['workshop', 2, 8, 10, 15], ['garden', 2, 17, 10, 25], ['court', 12, 8, 33, 25], ['mirrors', 35, 8, 43, 15], ['kids', 35, 17, 43, 25],
  ['cellar', 2, 27, 10, 31], ['room1', 12, 27, 19, 31], ['hall', 21, 27, 24, 31], ['room2', 26, 27, 33, 31], ['store', 35, 27, 43, 31]
].map(([id, x0, y0, x1, y1]) => ({ id, x0, y0, x1, y1 }));
// portes : deux cases de large, v = dans un mur vertical
export const DOORS = [[11, 4, 1], [6, 7, 0], [16, 7, 0], [28, 7, 0], [34, 4, 1], [39, 7, 0], [11, 11, 1], [11, 21, 1], [6, 16, 0], [34, 11, 1], [34, 21, 1], [39, 16, 0], [6, 26, 0], [11, 29, 1], [15, 26, 0], [22, 26, 0], [29, 26, 0], [34, 29, 1], [39, 26, 0]]
  .map(([x, y, v], i) => ({ i, x, y, v, cx: x + (v ? .5 : 1), cy: y + (v ? 1 : .5) }));
export const EXIT = { x: 22, y: 32, cx: 23, cy: 31.4 };
// meubles à fouiller : type, x, y, largeur, hauteur
export const SPOTS = [
  ['oven', 2, 2, 2, 1], ['jar', 6, 2, 1, 1], ['shelf', 8, 2, 2, 1], ['jar', 2, 6, 1, 1],
  ['sofa', 12, 2, 3, 1], ['chest', 20, 2, 2, 1], ['books', 24, 2, 3, 1], ['books', 30, 2, 3, 1], ['chest', 33, 5.4, 1, .9],
  ['basin', 38, 2, 3, .95], ['basket', 43, 6, 1, .9], ['shelf', 2, 8, 2, 1], ['basket', 2, 13, 1, .9], ['chest', 4.6, 11, 2, 1],
  ['jar', 2, 17, 1, 1], ['jar', 9, 24.6, 1, 1], ['well', 5, 20.4, 2, 1.6], ['mirror', 37, 8, 1.4, .8], ['mirror', 41, 8, 1.4, .8], ['chest', 42, 14, 2, 1],
  ['bed', 41.4, 18, 2, 3], ['basket', 35, 24, 1, .9], ['toys', 37, 17, 2, .9], ['jar', 2, 27, 1, 1], ['chest', 5, 30.6, 2, 1], ['jar', 9.6, 30.8, 1, 1],
  ['bed', 12, 28.6, 2, 3], ['shelf', 17, 27, 2, 1], ['bed', 32, 28.6, 2, 3], ['chest', 26, 30.8, 2, 1], ['basket', 43, 27, 1, .9], ['shelf', 35, 31, 3, .9]
].map(([k, x, y, w, h], i) => ({ i, k, x, y, w, h, cx: x + w / 2, cy: y + h / 2 }));
export const SOLIDS = [ // décor non fouillable
  ['fountain', 21.5, 15.2, 3, 2.6], ['tree', 16.6, 12, .9, .7], ['tree', 28.6, 12, .9, .7], ['tree', 16.6, 20.6, .9, .7], ['tree', 28.6, 20.6, .9, .7],
  ...[14, 18, 22, 27, 31].flatMap(x => [['pillar', x + .1, 10.2, .7, .6], ['pillar', x + .1, 23, .7, .6]]), ...[14.5, 18.5].flatMap(y => [['pillar', 14.1, y - 1, .7, .6], ['pillar', 31.1, y - 1, .7, .6]]),
  ['table', 16, 4, 2.4, 1.2], ['table', 27.4, 4.4, 2, 1], ['bench', 7.4, 12.6, 1, 2]
].map(([k, x, y, w, h]) => ({ k, x, y, w, h }));
export const LAMPS = [[6, 4], [17, 3.4], [28, 3.2], [39, 5], [6, 10], [4, 23], [23, 13], [23, 20], [39, 12], [38, 21], [6, 29], [16, 29.4], [23, 29], [30, 29], [39, 29], [13, 17], [32.8, 17]];
export const BELL = { x: 23, y: 18.9 };

const wall = new Uint8Array(W * H).fill(1);
for (const r of ROOMS) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) wall[y * W + x] = 0;
for (const d of DOORS) for (let k = 0; k < 2; k++) wall[(d.y + (d.v ? k : 0)) * W + d.x + (d.v ? 0 : k)] = 0;
export const isWall = (x, y) => x < 0 || y < 0 || x >= W || y >= H || wall[y * W + x] === 1;
export const roomAt = (x, y) => ROOMS.find(r => x >= r.x0 && x < r.x1 + 1 && y >= r.y0 && y < r.y1 + 1) || null;
const boxes = [...SPOTS, ...SOLIDS];
export const R = .32;
const doorBox = d => d.v ? [d.x + .25, d.y, .5, 2] : [d.x, d.y + .25, 2, .5];
const hitBox = (x, y, bx, by, bw, bh, r) => { const dx = x - Math.max(bx, Math.min(bx + bw, x)), dy = y - Math.max(by, Math.min(by + bh, y)); return dx * dx + dy * dy < r * r; };
export function blocked(x, y, locks, r = R) {
  for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) if (isWall(tx, ty) && hitBox(x, y, tx, ty, 1, 1, r)) return true;
  for (const b of boxes) if (hitBox(x, y, b.x, b.y, b.w, b.h, r)) return true;
  if (locks) for (const i of locks) if (hitBox(x, y, ...doorBox(DOORS[i]), r)) return true;
  return false;
}
// avance en glissant le long des murs
export function move(p, dx, dy, locks) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .15)); dx /= n; dy /= n;
  for (let i = 0; i < n; i++) {
    const inside = blocked(p.x, p.y, locks); // coincé (porte refermée dessus) : on laisse sortir
    if (inside || !blocked(p.x + dx, p.y, locks)) p.x += dx; else if (!dy) { for (const s of [.1, -.1]) if (!blocked(p.x + dx, p.y + s * 3, locks)) { p.y += s * .7; break; } }
    if (inside || !blocked(p.x, p.y + dy, locks)) p.y += dy; else if (!dx) { for (const s of [.1, -.1]) if (!blocked(p.x + s * 3, p.y + dy, locks)) { p.x += s * .7; break; } }
  }
  p.x = Math.max(1.5, Math.min(W - 1.5, p.x)); p.y = Math.max(1.5, Math.min(H - 1.2, p.y));
}
// rayon dans la grille ; renvoie la distance jusqu'au premier mur
export function ray(x, y, dx, dy, max, locks) {
  let tx = Math.floor(x), ty = Math.floor(y); const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ix = dx ? Math.abs(1 / dx) : 1e9, iy = dy ? Math.abs(1 / dy) : 1e9;
  let ax = dx ? (dx > 0 ? tx + 1 - x : x - tx) * ix : 1e9, ay = dy ? (dy > 0 ? ty + 1 - y : y - ty) * iy : 1e9, d = 0;
  while (d < max) { if (ax < ay) { d = ax; ax += ix; tx += sx; } else { d = ay; ay += iy; ty += sy; } if (isWall(tx, ty) || locks && locks.length && locks.some(i => { const o = DOORS[i]; return o.v ? tx === o.x && (ty === o.y || ty === o.y + 1) : ty === o.y && (tx === o.x || tx === o.x + 1); })) return Math.min(d, max); }
  return max;
}
export function sees(ax, ay, bx, by, max, locks) { const d = Math.hypot(bx - ax, by - ay); return d <= max && (d < .01 || ray(ax, ay, (bx - ax) / d, (by - ay) / d, d, locks) >= d - .02); }

// chemins des robots
const free = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) free[y * W + x] = !blocked(x + .5, y + .5, null, .3) ? 1 : 0;
export const isFree = (x, y) => x >= 0 && y >= 0 && x < W && y < H && free[y * W + x] === 1;
export function nearFree(x, y) { let b = null, bd = 1e9; for (let ty = Math.floor(y) - 3; ty <= y + 3; ty++) for (let tx = Math.floor(x) - 3; tx <= x + 3; tx++) if (isFree(tx, ty)) { const d = Math.hypot(tx + .5 - x, ty + .5 - y); if (d < bd) { bd = d; b = [tx, ty]; } } return b; }
export function path(ax, ay, bx, by, locks) {
  const s = nearFree(ax, ay), e = nearFree(bx, by); if (!s || !e) return null; const S = s[1] * W + s[0], E = e[1] * W + e[0], from = new Int32Array(W * H).fill(-1), q = [S]; from[S] = S;
  const shut = new Set(); if (locks) for (const i of locks) { const d = DOORS[i]; shut.add(d.y * W + d.x); shut.add((d.y + (d.v ? 1 : 0)) * W + d.x + (d.v ? 0 : 1)); }
  for (let h = 0; h < q.length && from[E] < 0; h++) { const c = q[h], x = c % W, y = c / W | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = (y + j) * W + x + i; if (!isFree(x + i, y + j) || from[n] >= 0 || shut.has(n) || i && j && (!isFree(x + i, y) || !isFree(x, y + j))) continue; from[n] = c; q.push(n); } }
  if (from[E] < 0) return null; const o = []; for (let c = E; c !== S; c = from[c]) o.push([c % W + .5, (c / W | 0) + .5]); return o.reverse();
}
export const START = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2 + .2; return { x: 23 + Math.cos(a) * 3.1, y: 16.6 + Math.sin(a) * 2.7 }; });
