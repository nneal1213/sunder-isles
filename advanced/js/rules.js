// The rules of the game. Plain data in, plain data out: no drawing, sound or menus.
// Two computers running this file on the same shots get the same match.
import { TUNE } from './settings.js';
import { mix } from './util.js';
import { height, ground, hill, countLand, standable, face, keepMax } from './terrain.js';

export function newGame(map, names, starter, sink = TUNE.sink, keepHits = TUNE.keepHits) {
  const G = {
    map, names, starter, sink, keepHits, turn: starter, placer: starter, phase: 'title', wind: [0, 0], round: 0, sel: 0,
    pl: [0, 1].map(() => ({ keep: null, hits: 0, cats: [], craters: [], dents: [], full: 0, land: 1 })),
    shots: [], last: [null, null], say: '', began: 0, ended: 0, winner: null,
  };
  for (const p of [0, 1]) G.pl[p].full = countLand(G, p);
  newWind(G);
  return G;
}
export function newWind(G, random = Math.random) {
  const a = random() * Math.PI * 2, s = mix(TUNE.windMin, TUNE.windMax, random());
  G.wind = [Math.cos(a) * s, Math.sin(a) * s * .5]; G.round++;
}

/* Setup */
export function canPlace(G, x, z) {
  const P = G.pl[G.placer];
  return P.cats.length < TUNE.cats && standable(G, G.placer, x, z)
    && (!P.keep || Math.hypot(x - P.keep[0], z - P.keep[1]) >= 14) && P.cats.every(c => Math.hypot(x - c.x, z - c.z) >= 11);
}
export function place(G, x, z) {
  const P = G.pl[G.placer];
  if (!P.keep) P.keep = [x, z]; else P.cats.push({ x, z, dead: false, yaw: 0, pull: 0, shot: 'normal' });
}

/* Boulder flight */
export function launch(G, p, c, yaw, pull, shot = 'normal') {
  const S = TUNE.shots[shot], f = face(p), v = mix(S.vMin, S.vMax, pull), h = Math.cos(S.angle) * v, dx = Math.sin(yaw) * f, dz = -Math.cos(yaw) * f;
  return { x: c.x + dx * 2, y: Math.max(1, height(G, p, c.x, c.z)) + 9, z: c.z + dz * 2, vx: dx * h, vy: Math.sin(S.angle) * v, vz: dz * h, t: 0 };
}
export function step(G, b, dt) {      // null while flying, then 'keep', 'land' or 'sea'
  b.vx += G.wind[0] * dt; b.vz += G.wind[1] * dt; b.vy -= TUNE.gravity * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.t += dt;
  if (b.t > .6) for (const p of [0, 1]) {
    const P = G.pl[p];
    if (P.keep && P.hits < keepMax(G) && Math.hypot(b.x - P.keep[0], b.z - P.keep[1]) < 5 && b.y < height(G, p, ...P.keep) + 12.5) return 'keep';
  }
  const g = ground(G, b.x, b.z);
  return b.y <= g + .3 ? g > 0 ? 'land' : 'sea' : null;
}

/* Damage. Returns what happened, and the words for it. */
export function strike(G, b, kind) {
  const p = b.z > 0 ? 0 : 1, P = G.pl[p], who = G.names[p], own = p == G.turn, max = keepMax(G);
  const R = { p, kind, keep: 0, cats: 0, land: 0, hill: 0, own: false, hit: true, text: '' }, out = [];
  const h = hill(G, p, b.x, b.z), away = c => Math.hypot(b.x - c.x, b.z - c.z);
  const slant = c => Math.hypot(away(c), hill(G, p, c.x, c.z) - h);     // steep ground shelters from the blast
  if (P.keep && P.hits < max && (kind == 'keep' || slant({ x: P.keep[0], z: P.keep[1] }) < TUNE.keepSize)) {
    P.hits++; R.keep = 1;
    out.push(P.hits >= max ? `${who}'s keep falls!` : `${who}'s keep is hit! ${max - P.hits == 1 ? 'One more hit' : max - P.hits + ' more hits'} will topple it.`);
    if (own) out.push('That was your own keep!');
  } else {
    const onHill = kind != 'sea' && h > TUNE.hillSinks, reach = onHill ? slant : away;
    const lost = P.cats.filter(c => !c.dead && reach(c) < TUNE.crater);
    if (onHill) { P.dents.push([b.x, b.z, Math.max(0, h - TUNE.dentDepth)]); R.hill = 1; }
    else {
      P.craters.push([b.x, b.z]);
      const now = countLand(G, p) / P.full;
      if (now >= P.land && !lost.length) { P.craters.pop(); R.hit = false; R.text = 'Splash! The sea swallows it.'; return R; }
      R.land = P.land - now; P.land = now;
    }
    for (const c of lost) { c.dead = true; R.cats++; out.push(`${who} loses a catapult.`); }
    if (onHill) out.push(`${who}'s hill is blasted lower.`);
    else if (!lost.length) out.push(R.land > .005 ? `A bite out of ${who}'s island.` : `A sliver of ${who}'s shore crumbles away.`);
    if (own) out.push('That was your own island!');
  }
  R.own = own; R.text = out.join(' ');
  return R;
}
export function lost(G, p) {
  const P = G.pl[p];
  if (P.hits >= keepMax(G)) return 'keep';
  if (P.cats.every(c => c.dead)) return 'cats';
  if (1 - P.land >= G.sink) return 'land';
  return null;
}
/* After a shot: null if play goes on, otherwise the winner (or -1 if both fell) */
export function outcome(G) {
  const a = lost(G, 0), b = lost(G, 1);
  return a && b ? -1 : a ? 1 : b ? 0 : null;
}
export function nextTurn(G, random) { G.turn = 1 - G.turn; if (G.turn == G.starter) newWind(G, random); }
