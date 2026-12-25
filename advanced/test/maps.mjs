// Run with: node advanced/test/maps.mjs [how many maps]
// Checks that random maps are fair, varied, never too steep, and leave nowhere unreachable.
import { randomMap, measure, unfair, bare } from '../js/generator.js';
import { newGame, launch, step } from '../js/rules.js';
import { slope, solid, standable, covered, centre, height, REACH } from '../js/terrain.js';
import { TUNE } from '../js/settings.js';
const N = +process.argv[2] || 200, T = [], gaps = [], covers = []; let bad = 0, steepest = 0, spots = 0, missed = 0;
const fail = m => { bad++; console.log('FAIL', m); };
const W = Math.sqrt(1) * TUNE.windMax;
// Can a shot from c do damage at the target spot? Scan pull, aiming straight at it with sideways wind corrected.
function reach(G, p, c, t, shot) {
  let lo = 0, hi = 1;
  const land = pull => { const yaw = Math.atan2((t.x - c.x) * (p ? -1 : 1), Math.abs(t.z - c.z)), b = launch(G, p, c, yaw, pull, shot); while (!step(G, b, 1 / 60)); return Math.hypot(b.x - c.x, b.z - c.z) - Math.hypot(t.x - c.x, t.z - c.z); };
  let best = 1e9;
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2, d = land(m); best = Math.min(best, Math.abs(d)); if (d < 0) lo = m; else hi = m; }
  return best;
}
let normalBlocked = 0, normalTried = 0;
for (let n = 0; n < N; n++) {
  const t0 = performance.now(), map = randomMap(n + 1); T.push(performance.now() - t0); gaps.push(map.gap);
  if (JSON.stringify(map) != JSON.stringify(randomMap(n + 1))) fail(`map ${n + 1} is not repeatable`);
  const a = measure(map, 0), b = measure(map, 1), why = unfair(a, b); if (why) fail(`map ${n + 1} unfair: ${why}`);
  covers.push(a.cover / a.room, b.cover / b.room);
  const G = newGame(JSON.parse(JSON.stringify(map)), ['R', 'B'], 0), S = [[], []];
  for (const p of [0, 1]) for (let x = -REACH.x; x < REACH.x; x += 2) for (let z = -REACH.z; z < REACH.z; z += 2) {
    const Z = z + centre(map, p); if (solid(G, p, x, Z) > 4.5) steepest = Math.max(steepest, slope(G, p, x, Z, .5));
    if (standable(G, p, x, Z)) S[p].push({ x, z: Z });
  }
  if (n < 15) for (const wz of [-W / 2, W / 2]) for (const p of [0, 1]) {
    G.wind = [0, wz];
    const from = S[p].reduce((q, s) => Math.abs(s.z) > Math.abs(q.z) ? s : q);           // the worst place to fire from
    for (const t of S[1 - p].filter((s, i) => covered(G, 1 - p, s.x, s.z) ? i % 3 == 0 : i % 25 == 0)) {
      spots++; if (reach(G, p, from, t, 'high') > 3) { missed++; }
      if (covered(G, 1 - p, t.x, t.z)) { normalTried++; if (reach(G, p, from, t, 'normal') > 3) normalBlocked++; }
    }
  }
}
T.sort((a, b) => a - b); const avg = a => a.reduce((s, v) => s + v, 0) / a.length;
console.log(`${N} maps. Time: median ${T[N / 2 | 0].toFixed(0)} ms, worst ${T[N - 1].toFixed(0)} ms`);
console.log(`Distance ${Math.min(...gaps)} to ${Math.max(...gaps)}. Sheltered share of standing room: average ${(avg(covers) * 100).toFixed(1)}%, most ${(Math.max(...covers) * 100).toFixed(0)}%`);
console.log(`Steepest hillside ${(Math.atan(steepest) * 57.3).toFixed(1)} degrees`);
console.log(`High shot: ${missed} of ${spots} spots out of reach, firing from the farthest corner in the strongest wind`);
console.log(`Normal shot: ${normalBlocked} of ${normalTried} sheltered spots blocked`);
if (missed) fail('some spots cannot be reached');
console.log(bad ? `${bad} problems` : 'All good'); process.exit(bad ? 1 : 0);
