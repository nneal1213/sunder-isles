// The picture of each island: one canvas, laid flat on the map and draped over the 3D land.
import { TUNE } from './settings.js';
import { rng, clamp } from './util.js';
import { INK, LAND, COL } from './art.js';
import { solid, hill, height, coastAt, centre, face, keepMax, slope } from './terrain.js';

export const IW = 136, IH = 106, IR = 8;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const isle = [0, 1].map(() => canvas(IW * IR, IH * IR));
const tmp = canvas(IW * IR, IH * IR), small = canvas(IW * IR / 2, IH * IR / 2), half = canvas(IW * IR / 2, IH * IR / 2);
const relief = canvas(IW * 2, IH * 2);

export function trees(G, p) {
  const r = rng(G.map.seed + 7 + p), P = G.pl[p], cz = centre(G.map, p), o = [];
  for (let i = 0; i < 130 && o.length < 18; i++) {
    const x = (r() - .5) * 104, z = (r() - .5) * 78 + cz;
    if (shoreClear(G, p, x, z) && o.every(t => Math.hypot(t[0] - x, t[1] - z) > 5)) o.push([x, z]);
  }
  return o.filter(([x, z]) => solid(G, p, x, z) > 4 && (!P.keep || Math.hypot(x - P.keep[0], z - P.keep[1]) > 10)
    && P.cats.every(c => Math.hypot(x - c.x, z - c.z) > 8 && !(!c.dead && Math.abs(x - c.x) < 7 && (c.z - z) * face(p) > 0)));
}
// Judged on the untouched island, so the same trees stand all match until something fells them
function shoreClear(G, p, x, z) {
  const U = { map: G.map, pl: [0, 1].map(() => ({ craters: [], dents: [] })) };
  return solid(U, p, x, z) > 5 && slope(U, p, x, z) < .9;
}

export function paintIsle(G, p) {
  const P = G.pl[p], M = G.map.islands[p], cz = centre(G.map, p), t = tmp.getContext('2d'), W = IW * IR, H = IH * IR, seed = G.map.seed;
  const path = (c, k) => { c.beginPath(); for (let i = 0; i <= 192; i++) { const a = i / 192 * Math.PI * 2, r = coastAt(M, a) * k; c.lineTo(Math.cos(a) * r, Math.sin(a) * r + cz); } c.closePath(); };
  const disc = (x, z, r) => { t.beginPath(); t.arc(x, z, r, 0, 7); t.fill(); };
  t.setTransform(1, 0, 0, 1, 0, 0); t.globalAlpha = 1; t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, W, H); t.setTransform(IR, 0, 0, IR, W / 2, H / 2 - cz * IR);
  path(t, 1); t.fillStyle = LAND; t.fill();
  t.globalCompositeOperation = 'destination-out'; for (const c of P.craters) disc(c[0], c[1], TUNE.crater);
  t.globalCompositeOperation = 'source-over';
  if (P.keep && P.hits < keepMax(G) && P.craters.length) { t.fillStyle = '#c4a873'; disc(...P.keep, 6.5); }
  t.globalCompositeOperation = 'source-atop';
  t.strokeStyle = COL[p]; t.globalAlpha = .55; t.lineWidth = 4.5; path(t, 1); t.stroke();
  t.globalAlpha = .45; t.fillStyle = INK; { const r = rng(seed + p); for (let i = 0; i < 130; i++) disc((r() - .5) * 110, (r() - .5) * 84 + cz, .28); }
  t.globalAlpha = 1;
  paintHills(G, p, t, cz);
  for (const c of P.craters) {
    const g = t.createRadialGradient(c[0], c[1], TUNE.crater - .5, c[0], c[1], TUNE.crater + 3.6);
    g.addColorStop(0, 'rgba(50,24,6,.95)'); g.addColorStop(.35, 'rgba(110,62,22,.6)'); g.addColorStop(1, 'rgba(110,62,22,0)'); t.fillStyle = g; disc(c[0], c[1], TUNE.crater + 4);
  }
  // Ink ticks along the shore and the crater rims
  const hr = rng(seed + 31 + p), e = .15; t.strokeStyle = INK; t.lineCap = 'round';
  const tick = (x, z) => {
    if (Math.abs(solid(G, p, x, z)) > .6) return;
    let gx = solid(G, p, x + e, z) - solid(G, p, x - e, z), gz = solid(G, p, x, z + e) - solid(G, p, x, z - e); const l = Math.hypot(gx, gz); if (!l) return; gx /= l; gz /= l;
    const len = 1.1 + hr() * 1.9; t.globalAlpha = .75; t.lineWidth = .2 + hr() * .12; t.beginPath(); t.moveTo(x - gx * .3, z - gz * .3); t.lineTo(x + gx * len, z + gz * len); t.stroke();
  };
  for (let i = 0; i < 340; i++) { const a = (i + hr() * .6) / 340 * 6.2832, r = coastAt(M, a); tick(Math.cos(a) * r, Math.sin(a) * r + cz); }
  for (const c of P.craters) for (let i = 0; i < 54; i++) { const a = (i + hr() * .6) / 54 * 6.2832; tick(c[0] + Math.cos(a) * TUNE.crater, c[1] + Math.sin(a) * TUNE.crater); }
  t.globalAlpha = 1; t.globalCompositeOperation = 'source-over';
  // The double ink coastline: rings drawn behind the land
  const o = isle[p].getContext('2d'), s = small.getContext('2d'), v = half.getContext('2d'), hw = W / 2, hh = H / 2;
  o.clearRect(0, 0, W, H); s.clearRect(0, 0, hw, hh); s.drawImage(tmp, 0, 0, hw, hh);
  for (const [col, w] of [['#a5834e', 3], ['#dcc694', 2.6], ['#8a6535', 1.7], ['#d3b981', 1.3], [INK, .55]]) {
    v.globalCompositeOperation = 'source-over'; v.clearRect(0, 0, hw, hh);
    for (let i = 0; i < 48; i++) v.drawImage(small, Math.cos(i * 6.2832 / 48) * w * IR / 2, Math.sin(i * 6.2832 / 48) * w * IR / 2);
    v.globalCompositeOperation = 'source-in'; v.fillStyle = col; v.fillRect(0, 0, hw, hh); o.drawImage(half, 0, 0, W, H);
  }
  o.drawImage(tmp, 0, 0);
}

/* Hills: darker with height, shaded from one side, with contour rings and downhill pen strokes */
function paintHills(G, p, t, cz) {
  const w = relief.width, h = relief.height, H = new Float32Array(w * h), x = relief.getContext('2d'), D = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = hill(G, p, (i + .5) / 2 - IW / 2, (j + .5) / 2 - IH / 2 + cz);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = j * w + i, v = H[k]; if (v < .15) continue;
    // Lit from the top left of the battle map
    const light = clamp((H[k + 1] - H[k - 1] - (H[k + w] - H[k - w])) * .55, -1, 1), a = clamp(v / 20, 0, 1);
    const ring = [5, 10, 15].some(c => (v >= c) != (H[k + 1] >= c) || (v >= c) != (H[k + w] >= c));
    const q = k * 4, up = light > 0;
    D.data[q] = ring ? 70 : up ? 246 : 92; D.data[q + 1] = ring ? 42 : up ? 226 : 58; D.data[q + 2] = ring ? 16 : up ? 172 : 24;
    D.data[q + 3] = 255 * clamp(ring ? .55 : Math.abs(light) * (up ? .6 : .55) + a * .1, 0, .8);
  }
  x.putImageData(D, 0, 0); 
  for (const [lo, col] of [[2, .1], [7, .13], [12, .15]]) {     // flat washes, so height reads even without the shading
    t.fillStyle = `rgba(122,74,28,${col})`; t.beginPath();
    for (let j = 0; j < h; j++) { let a = -1; for (let i = 0; i <= w; i++) { const on = i < w && H[j * w + i] > lo; if (on && a < 0) a = i; if (!on && a >= 0) { t.rect(a / 2 - IW / 2, j / 2 - IH / 2 + cz, (i - a) / 2, .5); a = -1; } } }
    t.fill();
  }
  t.imageSmoothingEnabled = true; t.drawImage(relief, -IW / 2, -IH / 2 + cz, IW, IH);
  const r = rng(G.map.seed + 77 + p); t.strokeStyle = INK; t.lineCap = 'round';
  for (let u = -IW / 2; u < IW / 2; u += 2.1) for (let q = -IH / 2; q < IH / 2; q += 2.1) {
    const X = u + r() * 1.7, Z = q + cz + r() * 1.7, v = hill(G, p, X, Z); if (v < 1) continue;
    const gx = hill(G, p, X + .5, Z) - v, gz = hill(G, p, X, Z + .5) - v, s = Math.hypot(gx, gz) * 2; if (s < .3) continue;
    const len = .7 + s * 1.3; t.globalAlpha = clamp(s * .55, .2, .7); t.lineWidth = .16 + s * .1;
    t.beginPath(); t.moveTo(X, Z); t.lineTo(X - gx * 2 / s * len, Z - gz * 2 / s * len); t.stroke();
  }
  t.strokeStyle = '#4a1d08'; for (const s of G.pl[p].dents) {      // scars where boulders struck
    t.globalAlpha = .75; t.lineWidth = .4; for (let i = 0; i < 9; i++) { const a = i * .7 + r() * .5, b = 1.2 + r(), c = b + 1.4 + r() * 2; t.beginPath(); t.moveTo(s[0] + Math.cos(a) * b, s[1] + Math.sin(a) * b); t.lineTo(s[0] + Math.cos(a) * c, s[1] + Math.sin(a) * c); t.stroke(); }
  }
  t.globalAlpha = 1;
}
