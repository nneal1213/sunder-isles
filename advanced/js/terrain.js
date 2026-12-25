// The shape of the ground: coastlines, craters, hills and the scars on them.
// Knows nothing about drawing. A map is plain data:
//   { format: 1, seed, gap, islands: [island, island] }
//   island = { coast: [radii, evenly spaced by angle], hills: [{ x, z, h, a, b, turn }] }
// Island coordinates are relative to the island's centre. Island 0 (Red) sits at +z, island 1 (Blue) at -z.
import { TUNE } from './settings.js';
import { clamp } from './util.js';

const TAU = Math.PI * 2;
export const REACH = { x: 68, z: 53 };          // half-size of the box each island lives in
export const face = p => p ? -1 : 1;            // Red looks toward -z, Blue toward +z
export const centre = (map, p) => face(p) * map.gap / 2;
export const keepMax = G => G.keepHits ?? TUNE.keepHits;

export function coastAt(island, a) {
  const R = island.coast, n = R.length, u = ((a / TAU) % 1 + 1) % 1 * n, i = u | 0, f = u - i;
  return R[i % n] * (1 - f) + R[(i + 1) % n] * f;
}

/* Distance to the coastline, measured once per island on a grid and then looked up */
const CELL = 1.5, fields = new WeakMap();
function field(island) {
  let F = fields.get(island);
  if (F) return F;
  const n = 144, X = [], Z = [];
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = coastAt(island, a); X.push(Math.cos(a) * r); Z.push(Math.sin(a) * r); }
  const w = Math.ceil(2 * REACH.x / CELL) + 1, h = Math.ceil(2 * REACH.z / CELL) + 1, d = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i * CELL - REACH.x, z = j * CELL - REACH.z;
    let best = 1e9;
    for (let k = 0; k < n; k++) {
      const ex = X[k + 1] - X[k], ez = Z[k + 1] - Z[k], px = x - X[k], pz = z - Z[k];
      const t = clamp((px * ex + pz * ez) / (ex * ex + ez * ez), 0, 1), qx = px - ex * t, qz = pz - ez * t;
      best = Math.min(best, qx * qx + qz * qz);
    }
    d[j * w + i] = Math.sqrt(best) * (Math.hypot(x, z) < coastAt(island, Math.atan2(z, x)) ? 1 : -1);
  }
  fields.set(island, F = { w, h, d });
  return F;
}
function shore(island, x, z) {
  const F = field(island), u = (x + REACH.x) / CELL, v = (z + REACH.z) / CELL;
  if (u < 0 || v < 0 || u >= F.w - 1 || v >= F.h - 1) return -20;
  const i = u | 0, j = v | 0, f = u - i, g = v - j, d = F.d, o = j * F.w + i;
  return (d[o] * (1 - f) + d[o + 1] * f) * (1 - g) + (d[o + F.w] * (1 - f) + d[o + F.w + 1] * f) * g;
}

/* How far inside the land a point is. Above 0 is land. x and z are world coordinates. */
export function solid(G, p, x, z) {
  const P = G.pl[p];
  let d = shore(G.map.islands[p], x, z - centre(G.map, p));
  for (const c of P.craters) d = Math.min(d, Math.hypot(x - c[0], z - c[1]) - TUNE.crater);
  if (P.keep && P.hits < keepMax(G) && P.craters.length) d = Math.max(d, 6.5 - Math.hypot(x - P.keep[0], z - P.keep[1]));
  return d;
}

/* Hill height above the flat ground. Every step below keeps the steepest slope at or under the
   limit in settings: joining with a smooth maximum, holding hills back from the shore, and scars
   that cut in as cones. That is what guarantees that a high shot can reach every spot. */
// A cone with a rounded top and foot. Its steepest part is 1.25 times height over radius.
const dome = t => t < .2 ? t * t / .32 : t < .8 ? (t - .1) / .8 : 1 - (1 - t) * (1 - t) / .32;
export function hill(G, p, x, z, d = solid(G, p, x, z)) {
  if (d <= 3) return 0;
  const lx = x, lz = z - centre(G.map, p);
  let h = 0;
  for (const q of G.map.islands[p].hills) {
    const c = Math.cos(q.turn), s = Math.sin(q.turn), dx = lx - q.x, dz = lz - q.z;
    const t = 1 - Math.hypot((dx * c + dz * s) / q.a, (dz * c - dx * s) / q.b);
    if (t <= 0) continue;
    const k = q.h * dome(t), m = Math.max(0, 2 - Math.abs(h - k)) / 2;
    h = Math.max(h, k) + (h > 0 ? m * m * .5 : 0);
  }
  if (!h) return 0;
  h = Math.min(h, d - 3);
  for (const s of G.pl[p].dents) h = Math.min(h, s[2] + TUNE.dentSlope * Math.hypot(x - s[0], z - s[1]));
  return h;
}
export function height(G, p, x, z) {
  const d = solid(G, p, x, z);
  if (d <= 0) return Math.max(-4, d * 1.5);
  const t = clamp(d / 3, 0, 1);
  return 5 * t * t * (3 - 2 * t) + .3 * Math.sin(x * .21) * Math.cos((z - centre(G.map, p)) * .24) * t + hill(G, p, x, z, d);
}
export const ground = (G, x, z) => Math.max(height(G, z > 0 ? 0 : 1, x, z), 0);
export function slope(G, p, x, z, e = 1.2) {
  return Math.hypot(height(G, p, x + e, z) - height(G, p, x - e, z), height(G, p, x, z + e) - height(G, p, x, z - e)) / (2 * e);
}
export const standable = (G, p, x, z) => solid(G, p, x, z) > 5 && slope(G, p, x, z) < TUNE.placeSlope;
export function countLand(G, p) {
  let n = 0; const cz = centre(G.map, p);
  for (let x = -REACH.x; x < REACH.x; x += 1.5) for (let z = -REACH.z; z < REACH.z; z += 1.5) if (solid(G, p, x, z + cz) > 0) n++;
  return n;
}
/* Is there a hill between this spot and a normal shot coming down from the enemy's side? */
export function covered(G, p, x, z) {
  const y = height(G, p, x, z);
  for (let d = 2; d < 34; d += 2) if (height(G, p, x, z - face(p) * d) > y + d * .8) return true;
  return false;
}
