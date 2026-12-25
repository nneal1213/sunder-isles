// Makes random maps: two different islands that are equally good to play on.
import { MAPS } from './settings.js';
import { rng, mix } from './util.js';
import { coastAt, height, hill, standable, covered, REACH } from './terrain.js';

const TAU = Math.PI * 2, SPOKES = 96, round = v => Math.round(v * 100) / 100;

function coastline(r, area) {
  const long = mix(1.05, 1.6, r()), tilt = (r() - .5) * .9;
  const waves = [2, 3, 4, 5, 6, 8, 11].map(k => [k, (r() - .5) * .42 / k, r() * TAU]);
  // Bays cut in, headlands push out
  const bumps = Array.from({ length: 2 + (r() * 4 | 0) }, () => [r() * TAU, (r() < .6 ? -1 : 1) * mix(.12, .32, r()), mix(.16, .4, r())]);
  const R = Array.from({ length: SPOKES }, (_, i) => {
    const a = i / SPOKES * TAU, b = a - tilt;
    let k = 1 / Math.hypot(Math.cos(b) / long, Math.sin(b) * 1);
    for (const [n, m, f] of waves) k *= 1 + m * Math.cos(n * a + f);
    for (const [c, m, w] of bumps) { const d = Math.atan2(Math.sin(a - c), Math.cos(a - c)); k *= 1 + m * Math.exp(-d * d / (2 * w * w)); }
    return k;
  });
  const size = R => { let s = 0; for (let i = 0; i < SPOKES; i++) s += R[i] * R[(i + 1) % SPOKES]; return s * Math.sin(TAU / SPOKES) / 2; };
  const k = Math.sqrt(area / size(R));
  return R.map(v => round(v * k));
}
const extent = (R, f) => Math.max(...R.map((v, i) => f(i / SPOKES * TAU) * v));

function hills(r, coast) {
  const out = [], n = MAPS.hills[0] + (r() * (MAPS.hills[1] - MAPS.hills[0] + 1) | 0);
  for (let i = 0; i < 40 && out.length < n; i++) {
    const h = mix(...MAPS.hillHeight, r()), steep = MAPS.hillSlope * mix(.85, 1, r()), b = 1.25 * h / steep, a = b * mix(1, 1.8, r());
    const ang = r() * TAU, d = Math.sqrt(r()) * Math.max(0, coastAt({ coast }, ang) - b * .7), x = Math.cos(ang) * d, z = Math.sin(ang) * d;
    if (out.some(q => Math.hypot(q.x - x, q.z - z) < (q.b + b) * .6)) continue;
    // Long hills mostly run across the island, so they shelter what is behind them
    out.push({ x: round(x), z: round(z), h: round(h), a: round(a), b: round(b), turn: round((r() - .5) * 1.8) });
  }
  return out;
}

/* A bare game state, enough for the terrain functions to measure an empty map */
export const bare = map => ({ map, pl: [0, 1].map(() => ({ keep: null, hits: 0, cats: [], craters: [], dents: [] })) });

export function measure(map, p) {
  const G = bare(map), cz = (p ? -1 : 1) * map.gap / 2, m = { land: 0, high: 0, room: 0, cover: 0 };
  for (let x = -REACH.x + 1; x < REACH.x; x += 3) for (let z = -REACH.z + 1; z < REACH.z; z += 3) {
    if (height(G, p, x, z + cz) <= 0) continue;
    m.land++;
    if (hill(G, p, x, z + cz) > 6) m.high++;
    if (standable(G, p, x, z + cz)) { m.room++; if (covered(G, p, x, z + cz)) m.cover++; }
  }
  return m;
}
export function unfair(a, b) {
  const f = MAPS.fair, gap = k => Math.abs(a[k] - b[k]) / Math.max(1, a[k], b[k]), land = Math.max(a.land, b.land);
  if (gap('land') > f.land) return 'land';
  if (gap('high') > f.high) return 'high';
  if (gap('room') > f.room) return 'room';
  if (Math.abs(a.cover - b.cover) / land > f.cover) return 'cover';
  if (Math.min(a.room / a.land, b.room / b.land) < MAPS.minRoom) return 'cramped';
  return null;
}

export function randomMap(seed = Math.random() * 1e9 | 0) {
  const r = rng(seed), area = mix(...MAPS.area, r()), pool = [[], []];
  const make = p => {
    for (;;) {
      const coast = coastline(r, area);
      if (extent(coast, a => Math.abs(Math.cos(a))) > MAPS.halfWidth || extent(coast, a => Math.abs(Math.sin(a))) > MAPS.halfDepth || Math.min(...coast) < MAPS.minRadius) continue;
      const island = { coast, hills: hills(r, coast) };
      // Measured alone, with a stand-in for the other island
      return { island, m: measure({ gap: 180, islands: [island, island] }, p) };
    }
  };
  // Keep making islands for each side until some pair is fair
  for (let tries = 1; ; tries++) {
    const p = tries % 2, one = make(p);
    for (const other of pool[1 - p]) {
      if (unfair(one.m, other.m)) continue;
      const [A, B] = p ? [other, one] : [one, other];
      const front = extent(A.island.coast, a => -Math.sin(a)) + extent(B.island.coast, a => Math.sin(a));
      const gap = Math.min(MAPS.gap[1], Math.max(MAPS.gap[0], front + mix(...MAPS.water, r())));
      return { format: 1, seed, gap: round(gap), islands: [A.island, B.island] };
    }
    pool[p].push(one);
  }
}
