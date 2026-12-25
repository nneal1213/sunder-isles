// The flat map: planning, secret placement, and the preview of a new random map.
import { S, $ } from './state.js';
import { rng } from './util.js';
import { INK, PAPER, COL, ink, shape, waveMark, drawKeep, drawCat, drawTree } from './art.js';
import { isle, trees, IW, IH, IR } from './paint.js';
import { centre, coastAt, keepMax } from './terrain.js';
import { canPlace } from './rules.js';

export const map = $('map');
const c = map.getContext('2d'), mv = { s: 1, x: 0, y: 0, cz: 0 };
let W = 1, H = 1, DPR = 1;
export const toMap = (x, z) => [mv.x - (z - mv.cz) * mv.s, mv.y + x * mv.s], fromMap = (X, Y) => [(Y - mv.y) / mv.s, mv.cz - (X - mv.x) / mv.s];
export const keepLook = (G, P) => P.hits >= keepMax(G) ? 3 : !P.hits ? 0 : P.hits > 1 && P.hits == keepMax(G) - 1 ? 2 : 1;   // sound, cracked, battered, fallen
export function sizeMap(w, h, dpr) { W = w; H = h; DPR = dpr; map.width = w * dpr; map.height = h * dpr; }

/* The box the islands fill, so that every map is drawn as large as it can be */
function bounds(G, ps) {
  const b = [1e9, -1e9, 1e9, -1e9];
  for (const p of ps) for (let i = 0; i < 96; i++) {
    const a = i / 96 * 6.2832, r = coastAt(G.map.islands[p], a) + 5, x = Math.cos(a) * r, z = Math.sin(a) * r + centre(G.map, p);
    b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z);
  }
  return b;
}
export function drawMap() {
  const G = S.G, one = G.phase == 'place', p0 = G.placer, ps = one ? [p0] : [0, 1], war = ['map', 'over'].includes(G.phase);
  const top = war ? $('top').offsetHeight + 22 : 20, bot = $('bottom').offsetHeight + 30, h = Math.max(120, H - top - bot), b = bounds(G, ps);
  mv.cz = (b[2] + b[3]) / 2; mv.s = Math.min(W / (b[3] - b[2] + 8), h / (b[1] - b[0])); mv.x = W / 2; mv.y = top + h / 2 - (b[0] + b[1]) / 2 * mv.s;
  const s = mv.s; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.globalAlpha = 1; c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  const r = rng(42); c.strokeStyle = '#a98a55';
  c.globalAlpha = .045; c.fillStyle = '#8a5a22'; for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse(r() * W, r() * H, 40 + r() * 130, 30 + r() * 80, r() * 3, 0, 7); c.fill(); }
  c.globalAlpha = .45; c.lineWidth = 1; for (let x = W / 2 % 96; x < W; x += 96) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = H / 2 % 96; y < H; y += 96) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.globalAlpha = .75; c.lineWidth = 1.2; for (let i = 0; i < W * H / 9000; i++) waveMark(c, r() * W, r() * H, 7 + r() * 4); c.globalAlpha = 1;
  const sym = (x, z, f, k = 1) => { const [X, Y] = toMap(x, z); c.save(); c.translate(X, Y); c.scale(k * s * .92, k * s * .92); f(); c.restore(); };
  if (!one && W > 620) serpent(s);
  for (const p of ps) {
    const [X, Y] = toMap(0, centre(G.map, p)), k = s / IR; c.save(); c.transform(0, k, -k, 0, X, Y); c.drawImage(isle[p], -IW * IR / 2, -IH * IR / 2); c.restore();
    const P = G.pl[p], items = trees(G, p).map(([x, z]) => [x, z, () => drawTree(c)]);
    if (P.keep) items.push([...P.keep, () => drawKeep(c, p, keepLook(G, P)), 1.15]);
    P.cats.forEach(q => items.push([q.x, q.z, () => drawCat(c, p, q.dead), 1.15]));
    items.sort((a, b) => a[0] - b[0]);
    if (G.phase == 'map' && p == G.turn) P.cats.forEach((q, i) => { if (i != G.sel || q.dead) return; const [X, Y] = toMap(q.x, q.z); c.beginPath(); c.ellipse(X, Y - 3 * s, 11 * s, 9 * s, 0, 0, 7); c.fillStyle = 'rgba(255,244,204,.8)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = COL[p]; c.stroke(); });
    for (const [x, z, f, k] of items) sym(x, z, f, k);
  }
  if (war) G.last.forEach((l, p) => {
    if (!l) return; c.strokeStyle = COL[p]; c.lineWidth = 2.4; c.setLineDash([3, 7]); c.lineCap = 'round'; c.beginPath(); l.path.forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](...toMap(x, z))); c.stroke(); c.setLineDash([]);
    const [X, Y] = toMap(...l.path[l.path.length - 1]); c.lineWidth = 3.5; c.beginPath(); c.moveTo(X - 7, Y - 7); c.lineTo(X + 7, Y + 7); c.moveTo(X + 7, Y - 7); c.lineTo(X - 7, Y + 7); c.stroke();
  });
  if (one && S.hover) { const [x, z] = S.hover, ok = canPlace(G, x, z), k = G.pl[p0].keep; c.globalAlpha = ok ? .75 : .28; sym(x, z, () => k ? drawCat(c, p0) : drawKeep(c, p0, 0), 1.15); c.globalAlpha = 1; }
}
function serpent(s) {
  c.save(); c.translate(W / 2, mv.y + 34 * s); c.scale(s * .8, s * .8); ink(c, .8);
  for (const [x, k] of [[-13, 3], [-5, 4.4], [5, 5]]) { c.beginPath(); c.arc(x, 0, k, Math.PI, 0); c.arc(x, 0, k * .5, 0, Math.PI, true); c.closePath(); c.fillStyle = '#8f9a5c'; c.fill(); c.stroke(); }
  shape(c, '#8f9a5c', [[12, 0], [12, -9], [14, -12], [19, -11], [20, -9], [15.5, -8.4], [15, 0]]); c.beginPath(); c.arc(15, -10.2, .6, 0, 7); c.fillStyle = INK; c.fill(); c.restore();
}
