// The first-person view from behind the catapult, drawn with Three.js.
import * as THREE from 'three';
import { S, $, calm } from './state.js';
import { TUNE } from './settings.js';
import { rng, clamp, mix } from './util.js';
import { INK, PAPER, COL, ink, shape, drawKeep, drawCat, drawCatFront } from './art.js';
import { isle, paintIsle, trees, IW, IH } from './paint.js';
import { height, ground, solid, coastAt, centre, face, keepMax } from './terrain.js';
import { launch, step, strike, lost } from './rules.js';
import { keepLook } from './map.js';
import { noise, splash, creak, gullCry } from './sound.js';

// Keep colours exactly as painted, the way Classic's older Three.js does
THREE.ColorManagement.enabled = false;
const V = (x, y, z) => new THREE.Vector3(x, y, z), basic = o => new THREE.MeshBasicMaterial(o), solidMat = color => new THREE.MeshLambertMaterial({ color });
export const view = $('view');
export let R = null;
let scene, cam, props, clouds, waves, me, arm, flag, shell, shade, marker, seaM, look, shake = 0, gullAt = 0, fir = null;
const lands = [], surf = [], bits = [], puffs = [], gulls = [], smoke = [], suns = [], texs = {}; let fires = [];
const cat = () => S.G.pl[S.G.turn].cats[S.G.sel];

function pic(key, w, h, f) { if (texs[key]) return texs[key]; const c = document.createElement('canvas'), k = 16; c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); x.translate(w / 2, h - 1); f(x); const t = new THREE.CanvasTexture(c); t.userData = { w, h }; return texs[key] = t; }
function cut(t, x, y, z, k = 1, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: op < 1 ? 0 : .35, opacity: op, depthWrite: op == 1 })), { w, h } = t.userData; s.scale.set(w * k, h * k, 1); s.center.set(.5, 1 / h); s.position.set(x, y, z); return s; }

export function initGL() {
  const r3 = new THREE.WebGLRenderer({ canvas: view, antialias: true }); r3.outputColorSpace = THREE.LinearSRGBColorSpace;
  scene = new THREE.Scene(); scene.background = new THREE.Color(PAPER); scene.fog = new THREE.Fog(PAPER, 70, 500);
  cam = new THREE.PerspectiveCamera(42, 1, .5, 1500);
  // Newer Three.js divides light by pi, so these are Classic's strengths times pi
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb89a66, .68 * Math.PI)); const sun = new THREE.DirectionalLight(0xfff2d0, .58 * Math.PI); sun.position.set(-90, 75, 20); scene.add(sun);
  seaM = basic({ color: '#d9c492' }); const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), seaM); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  // Inked waves, upright like stage scenery
  const wt = pic('wave', 10, 4, c => { ink(c, .42); c.fillStyle = '#e6d4a6'; c.beginPath(); c.moveTo(-4.6, 0); c.quadraticCurveTo(-2.4, -3.6, 0, -.4); c.quadraticCurveTo(2.4, -3.6, 4.6, 0); c.fill(); c.stroke(); c.lineWidth = .25; c.beginPath(); c.moveTo(-3.4, -.2); c.quadraticCurveTo(-2.3, -1.8, -1, -.2); c.moveTo(1.2, -.2); c.quadraticCurveTo(2.4, -1.8, 3.6, -.2); c.stroke(); });
  waves = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 3.4), basic({ map: wt, alphaTest: .4, side: THREE.DoubleSide }), 840); waves.frustumCulled = false; waves.home = [];
  const r = rng(5); for (let i = 0; i < 840; i++) { const row = (i % 42) - 21; waves.home.push([((i / 42 | 0) - 9.5) * 22 + (row & 1) * 11 + r() * 7, row * 9.5 + r() * 4]); } scene.add(waves);
  clouds = new THREE.Group(); const ct = pic('cloud', 40, 16, c => { ink(c, .5); c.fillStyle = '#f5e9c9'; c.beginPath(); c.moveTo(-17, -1); c.arc(-12, -4, 5, 2.6, 4.9); c.arc(-3, -8, 6.5, 3.4, 5.9); c.arc(8, -5.5, 5.5, 4.2, 6.6); c.arc(14, -3, 3.5, 5, 7.8); c.closePath(); c.fill(); c.stroke(); c.lineWidth = .3; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-3 + i * 3, -5, 3.2, .4, 1.5); c.stroke(); } });
  for (let i = 0; i < 16; i++) { const s = cut(ct, (r() - .5) * 620, 62 + r() * 62, (i % 2 ? 1 : -1) * (240 + r() * 140), 1.3 + r() * 1.2, .8); s.material.fog = false; clouds.add(s); } scene.add(clouds);
  const st = pic('sun', 40, 40, c => { c.translate(0, -19); ink(c, .5); for (let i = 0; i < 16; i++) { c.save(); c.rotate(i * Math.PI / 8); shape(c, i % 2 ? '#c99a3c' : '#efd58c', [[-2, -9.6], [0, i % 2 ? -14 : -18], [2, -9.6]]); c.restore(); } c.beginPath(); c.arc(0, 0, 9.4, 0, 7); c.fillStyle = '#efd58c'; c.fill(); c.stroke(); c.beginPath(); c.arc(-3, -1.5, 1, 0, 7); c.arc(3, -1.5, 1, 0, 7); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(0, 1.6, 4, .4, 2.7); c.stroke(); });
  for (const z of [-450, 450]) { const s = cut(st, 110 * Math.sign(z), 66, z, 1.7, .95); s.material.fog = false; scene.add(s); suns.push(s); }
  initAir();
  for (const p of [0, 1]) {
    const g = new THREE.PlaneGeometry(IW, IH, IW, IH); g.rotateX(-Math.PI / 2); g.home = g.attributes.position.array.slice();
    const t = new THREE.CanvasTexture(isle[p]); t.anisotropy = 8; t.generateMipmaps = true;
    const a = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t })), b = new THREE.Mesh(g, basic({ color: INK, side: THREE.BackSide })); b.position.y = .42; a.frustumCulled = b.frustumCulled = false; scene.add(a, b); lands.push({ g, t });
    const c = document.createElement('canvas'); c.width = 1200; c.height = 960; const st = new THREE.CanvasTexture(c); st.anisotropy = 8; const sg = new THREE.PlaneGeometry(160, 128); sg.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(sg, basic({ map: st, transparent: true, depthWrite: false })); m.position.y = .12; scene.add(m); surf.push({ c, t: st, m });
  }
  props = new THREE.Group(); scene.add(props);
  // The player's own catapult
  me = new THREE.Group(); const edges = (g, a) => new THREE.LineSegments(new THREE.EdgesGeometry(g, a), new THREE.LineBasicMaterial({ color: INK }));
  const wood = (w, h, d, x, y, z, col = '#a9793f') => { const g = new THREE.BoxGeometry(w, h, d), o = new THREE.Mesh(g, solidMat(col)); o.add(edges(g)); o.position.set(x, y, z); return o; };
  for (const s of [-1, 1]) {
    me.add(wood(.7, .8, 10, s * 2.4, 1.6, 0), wood(.7, 5.4, .8, s * 2.4, 4.2, -1));
    for (const z of [-3.6, 3.6]) { const g = new THREE.CylinderGeometry(1.5, 1.5, .6, 14), o = new THREE.Mesh(g, solidMat('#8a5e2c')); o.add(edges(g, 30)); o.rotation.z = Math.PI / 2; o.position.set(s * 3.1, 1.5, z); me.add(o); }
  }
  me.add(wood(5.4, .7, .7, 0, 1.7, -4.4), wood(5.4, .7, .7, 0, 1.7, 4.4), wood(5.6, .7, .7, 0, 6.7, -1.5, '#8a5e2c'));
  arm = new THREE.Group(); arm.position.set(0, 3.4, -1); arm.add(wood(.7, .7, 8, 0, 0, 3.4, '#8a5e2c'), wood(2.4, .5, 2.4, 0, .1, 7.8, '#8a5e2c')); me.add(arm);
  flag = new THREE.Group(); const pole = wood(.25, 12, .25, 0, 6, 0, '#8a5e2c'), cg = new THREE.PlaneGeometry(5.4, 2.8, 12, 1); cg.translate(2.7, 10.4, 0); flag.cloth = new THREE.Mesh(cg, basic({ side: THREE.DoubleSide })); flag.cloth.frustumCulled = false; flag.add(pole, flag.cloth); scene.add(me, flag);
  const bg = new THREE.SphereGeometry(1.25, 14, 10); shell = new THREE.Mesh(bg, solidMat('#75654f')); const o = new THREE.Mesh(bg, basic({ color: INK, side: THREE.BackSide })); o.scale.setScalar(1.2); shell.add(o); scene.add(shell);
  shade = new THREE.Mesh(new THREE.CircleGeometry(1.7, 18), basic({ color: INK, transparent: true, opacity: .5, depthWrite: false })); shade.rotation.x = -Math.PI / 2; scene.add(shade);
  marker = new THREE.Mesh(new THREE.RingGeometry(3, 4.2, 28), basic({ transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false })); marker.rotation.x = -Math.PI / 2; scene.add(marker);
  for (let i = 0; i < 34; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.3), basic({ side: THREE.DoubleSide })); b.visible = false; b.v = V(0, 0, 0); scene.add(b); bits.push(b); }
  const pg = new THREE.SphereGeometry(.42, 6, 5), pm = basic({ color: INK }); for (let i = 0; i < 90; i++) { const b = new THREE.Mesh(pg, pm); b.visible = false; scene.add(b); puffs.push(b); }
  R = r3;
}
export function sizeView(w, h, dpr) { if (!R) return; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 1 ? 58 : 42; cam.updateProjectionMatrix(); }

/* ---------- Land and sea ---------- */
export function refreshLand(p) {
  const G = S.G; paintIsle(G, p); S.mapDirty = true; if (!R) return;
  refreshSea(p); const { g, t } = lands[p], a = g.attributes.position, cz = centre(G.map, p);
  for (let i = 0; i < a.count; i++) { const x = g.home[i * 3], z = g.home[i * 3 + 2] + cz; a.setXYZ(i, x, height(G, p, x, z), z); }
  a.needsUpdate = true; g.computeVertexNormals(); t.needsUpdate = true;
}
function refreshSea(p) {       // shoreline ripples, and waves kept clear of the land
  const G = S.G, { c, t, m } = surf[p], x = c.getContext('2d'), M = G.map.islands[p], cz = centre(G.map, p), k = 7.5; m.position.z = cz;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); x.lineCap = 'round';
  const line = (o, w, a, col, dash) => { x.setLineDash(dash); x.lineWidth = w; x.globalAlpha = a; x.strokeStyle = col; x.beginPath(); for (let i = 0; i <= 192; i++) { const q = i / 192 * 6.2832, d = coastAt(M, q) + o, e = coastAt(M, q) - 1.5; x[solid(G, p, Math.cos(q) * e, Math.sin(q) * e + cz) <= 0 ? 'moveTo' : 'lineTo'](Math.cos(q) * d, Math.sin(q) * d); } x.stroke(); };
  line(.6, 2.4, .75, '#f5e9c9', []); line(2.6, .3, .7, INK, [9, 2]); line(5.4, .26, .55, INK, [7, 4]); line(8.8, .22, .35, INK, [5, 6]); t.needsUpdate = true;
  const mm = new THREE.Matrix4(); waves.home.forEach((b, i) => { let near = 1e9; for (const o of [0, 1]) { const z = b[1] - centre(G.map, o); near = Math.min(near, Math.hypot(b[0], z) - coastAt(G.map.islands[o], Math.atan2(z, b[0]))); } const h = near < 11 ? 0 : 1; mm.makeScale(h, h, 1); mm.setPosition(b[0], 1.1 * h, b[1]); waves.setMatrixAt(i, mm); }); waves.instanceMatrix.needsUpdate = true;
}

/* ---------- Trees and pieces ---------- */
function buildFir() {
  const join = list => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'uv']) { const A = list.map(g => (g.index ? g.toNonIndexed() : g).attributes[k]), d = new Float32Array(A.reduce((s, a) => s + a.array.length, 0)); let i = 0; for (const a of A) { d.set(a.array, i); i += a.array.length; } o.setAttribute(k, new THREE.BufferAttribute(d, A[0].itemSize)); } return o; };
  const tiers = [[2.75, 3.7, 1.5], [2.15, 3.3, 3.5], [1.5, 3, 5.4]];
  const cones = g => join(tiers.map(([r, h, y], i) => { const c = new THREE.ConeGeometry(r + g, h + g * 2.6, 12, 1); c.rotateY(i * .35); c.translate(0, y + h / 2 + g * .5, 0); return c; }));
  const trunk = g => { const c = new THREE.CylinderGeometry(.42 + g, .55 + g, 2.4, 7); c.translate(0, .9, 0); return c; };
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), r = rng(3);
  x.fillStyle = '#98a562'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#75824a'; x.fillRect(14, 0, 106, 128);
  x.strokeStyle = INK; x.lineCap = 'round'; x.globalAlpha = .8;
  for (let i = 0; i < 13; i++) { const u = 20 + i * 7.6 + r() * 3, v = 128 - r() * 8; x.lineWidth = 2.1; x.beginPath(); x.moveTo(u, v); x.lineTo(u + 1, v - 34 - r() * 46); x.stroke(); }
  for (let i = 0; i < 6; i++) { const u = 146 + i * 17 + r() * 6; x.lineWidth = 1.8; x.beginPath(); x.moveTo(u, 126); x.lineTo(u, 112 - r() * 12); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; const dark = () => basic({ color: INK, side: THREE.BackSide });
  fir = [[cones(0), basic({ map: t })], [cones(.24), dark()], [trunk(0), basic({ color: '#8a5e2c' })], [trunk(.22), dark()]];
}
function forest(T, p) {
  if (!fir) buildFir(); const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
  for (const [geo, mat] of fir) { const M = new THREE.InstancedMesh(geo, mat, T.length); M.frustumCulled = false; T.forEach(([x, z], i) => { const k = .98 + ((i * 7) % 5) * .03; m.compose(V(x, height(S.G, p, x, z) - .5, z), q.setFromAxisAngle(up, ((i * 5) % 7 - 3) * .09), V(k, k, k)); M.setMatrixAt(i, m); }); g.add(M); }
  return g;
}
const blotG = new THREE.PlaneGeometry(2.15, 2.15).rotateX(-Math.PI / 2);
export function refreshProps() {
  if (!R) return; const G = S.G;
  props.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.material) o.material.dispose(); }); props.clear();
  const tilt = (p, x, z) => V(height(G, p, x - 1, z) - height(G, p, x + 1, z), 2, height(G, p, x, z - 1) - height(G, p, x, z + 1)).normalize();
  const blot = (x, z, p, r) => {      // an inked shadow, laid along the slope
    const m = new THREE.Mesh(blotG, basic({ map: pic('blot', 12, 12, c => { c.translate(0, -5); c.beginPath(); c.arc(0, 0, 5.6, 0, 7); c.fillStyle = 'rgba(74,42,14,.3)'; c.fill(); c.clip(); c.strokeStyle = 'rgba(56,35,15,.6)'; c.lineWidth = .22; for (let q = -9; q < 9; q += .95) { c.beginPath(); c.moveTo(-6, q - 1.6); c.lineTo(6, q + 1.6); c.stroke(); } }), transparent: true, depthWrite: false }));
    const n = tilt(p, x, z); m.scale.set(r * 1.15, 1, r * .7); m.quaternion.setFromUnitVectors(V(0, 1, 0), n); m.position.set(x, height(G, p, x, z), z).addScaledVector(n, .35); props.add(m);
  };
  findFires(); dusk();
  for (const p of [0, 1]) {
    const P = G.pl[p], mine = p == G.turn, op = mine ? .3 : 1;
    if (!mine) { const T = trees(G, p); for (const [x, z] of T) blot(x, z, p, 2.8); if (T.length) props.add(forest(T, p)); }
    if (P.keep && P.hits < keepMax(G) && !mine) blot(...P.keep, p, 9.5);
    if (P.keep && !(mine && Math.hypot(P.keep[0] - cat().x, P.keep[1] - cat().z) < 60)) props.add(cut(pic('keep' + p + keepLook(G, P), 20, 24, c => drawKeep(c, p, keepLook(G, P))), P.keep[0], Math.max(.5, height(G, p, ...P.keep)) - .2, P.keep[1], 1.1, op));
    P.cats.forEach((q, i) => {
      if (mine && (i == G.sel || Math.hypot(q.x - cat().x, q.z - cat().z) < 45)) return;
      if (!q.dead) blot(q.x, q.z, p, 6.5);
      props.add(cut(pic('cat' + p + (q.dead ? 1 : 0), 18, 16, c => q.dead ? drawCat(c, p, true) : drawCatFront(c, p)), q.x, Math.max(q.dead ? -1.6 : .5, height(G, p, q.x, q.z) - .2), q.z, 1, op));
    });
  }
}

/* ---------- Air: gulls, smoke, and a sun that sinks as the match goes on ---------- */
const DAY = ['#ead9b0', '#d9c492', '#ffffff'], DUSK = ['#e4b688', '#cfa274', '#f0cfa8'];
function initAir() {
  const g = pic('gull', 12, 6, c => { ink(c, .55); c.translate(0, -2); c.fillStyle = '#f5e9c9'; c.beginPath(); c.moveTo(-5.2, -.6); c.quadraticCurveTo(-2.6, -3.4, 0, 0); c.quadraticCurveTo(2.6, -3.4, 5.2, -.6); c.quadraticCurveTo(2.4, -1.8, 0, 1); c.quadraticCurveTo(-2.4, -1.8, -5.2, -.6); c.fill(); c.stroke(); });
  for (let i = 0; i < 7; i++) { const s = cut(g, 0, 0, 0, .55); s.center.set(.5, .5); s.k = { r: 28 + i * 9, y: 30 + (i * 7) % 19, a: i * 2.1, w: (i % 2 ? 1 : -1) * (.11 + i * .012), z: i % 2 ? -46 : 40 }; scene.add(s); gulls.push(s); }
  const t = pic('smoke', 8, 8, c => { ink(c, .4); c.translate(0, -3); c.fillStyle = '#b9a27a'; c.beginPath(); c.arc(-1, .2, 2, 1.2, 4.4); c.arc(.4, -1, 1.9, 3.4, 6); c.arc(1.5, .5, 1.7, 5, 8.2); c.closePath(); c.fill(); c.stroke(); c.lineWidth = .25; c.beginPath(); c.arc(.3, -.2, 1, .2, 3.6); c.stroke(); });
  for (let i = 0; i < 24; i++) { const s = cut(t, 0, -50, 0, .6, .7); s.center.set(.5, .5); s.visible = false; scene.add(s); smoke.push(s); }
}
function findFires() { const G = S.G; fires = []; for (const p of [0, 1]) { const P = G.pl[p]; if (P.keep && keepLook(G, P)) fires.push([P.keep[0] + (p ? -3 : 3), Math.max(0, height(G, p, ...P.keep) - 5) + (P.hits >= keepMax(G) ? 4 : 12), P.keep[1]]); for (const c of P.cats) if (c.dead) fires.push([c.x, Math.max(0, height(G, p, c.x, c.z) - 5) + 3, c.z]); } fires = fires.slice(-6); }
function dusk() { const k = Math.min(1, (S.G.round - 1) / 9), m = i => new THREE.Color(DAY[i]).lerp(new THREE.Color(DUSK[i]), k); scene.background.copy(m(0)); scene.fog.color.copy(m(0)); seaM.color.copy(m(1)); waves.material.color.copy(m(2)); for (const c of clouds.children) c.material.color.copy(m(2)); for (const s of suns) s.position.y = mix(66, 16, k); }
function air(t) {
  const w = S.G.wind; if (calm) t = 0;
  for (const s of gulls) { const k = s.k, a = k.a + t * k.w; s.position.set(Math.cos(a) * k.r * 1.5, k.y + Math.sin(t * .6 + k.a) * 2.5, k.z + Math.sin(a) * k.r); s.visible = s.position.distanceTo(cam.position) > 60; const glide = Math.sin(t * .5 + k.a * 3) > .1; s.scale.y = 6 * .55 * (glide ? .8 : .62 + .45 * Math.sin(t * 9 + k.a)); }
  smoke.forEach((s, i) => {
    const f = fires.length && fires[i % fires.length], j = i / (fires.length || 1) | 0; s.visible = !!f && j < 6 && (!calm || j < 2); if (!s.visible) return;
    const u = (t * .16 + j / Math.min(Math.ceil(24 / fires.length), 6)) % 1; s.position.set(f[0] + w[0] * u * 2.6 + Math.sin(i * 4 + u * 5) * .8, f[1] + u * 17, f[2] + w[1] * u * 2.6);
    s.visible = s.position.distanceTo(cam.position) > 45; s.scale.setScalar(8 * (.28 + u * .75)); s.material.opacity = .75 * Math.min(1, u * 6) * (1 - u);
  });
  if (t > gullAt) { if (gullAt) gullCry(); gullAt = t + 11 + Math.random() * 17; }
}

/* ---------- Aiming and firing ---------- */
const armRest = pull => mix(-.42, .34, pull);
function eye(c, y, dx, dz) {     // stand behind the catapult, higher if a hill would be in the way
  const G = S.G, back = 27, px = c.x - dx * back, pz = c.z - dz * back; let e = Math.max(y + 10.5, ground(G, px, pz) + 6);
  for (let s = 6; s < back; s += 3) { const need = ground(G, c.x - dx * s, c.z - dz * s) + 2.5; e = Math.max(e, y + 5 + (need - y - 5) * back / s); }
  return V(px, Math.min(e, y + 32), pz);
}
function poseMe() {
  const G = S.G, { aim, fly } = S, c = cat(), f = face(G.turn), h = (x, z) => height(G, G.turn, c.x + x, c.z + z), y = Math.max(.6, h(0, 0), h(2.5, 3.5) - .4, h(-2.5, 3.5) - .4, h(2.5, -3.5) - .4, h(-2.5, -3.5) - .4);
  me.position.set(c.x, y, c.z); me.rotation.y = f > 0 ? -aim.yaw : Math.PI - aim.yaw;
  if (!fly) { arm.rotation.x = armRest(aim.pull); shell.position.copy(V(0, 1.5, 7.8).applyEuler(arm.rotation).add(arm.position).applyEuler(me.rotation).add(me.position)); shell.visible = true; shade.visible = false; }
  const dx = Math.sin(aim.yaw) * f, dz = -Math.cos(aim.yaw) * f, fx = c.x - dz * 10 + dx * 3, fz = c.z + dx * 10 + dz * 3;
  flag.position.set(fx, Math.max(y - .5, ground(G, fx, fz) - .5), fz); flag.cloth.material.color.set(COL[G.turn]); flag.rotation.y = Math.atan2(-G.wind[1], G.wind[0]);
  if (!fly) { cam.position.copy(eye(c, y, dx, dz)); look = V(c.x + dx * 140, y + 3.5, c.z + dz * 140); cam.lookAt(look); }
}
export function openView() {
  const G = S.G; S.fly = null; for (const p of [...puffs, ...bits]) p.visible = false; refreshProps();
  const l = G.last[G.turn]; marker.visible = !!l; if (l) { const e = l.path[l.path.length - 1]; marker.position.set(e[0], ground(G, ...e) + 1.2, e[1]); marker.material.color.set(COL[G.turn]); }
  poseMe();
}
export function fire() {
  const G = S.G, { aim } = S, c = cat(); if (G.phase != 'aim' || S.fly || aim.pull < .06) return; c.yaw = aim.yaw; c.pull = aim.pull;
  G.phase = 'fly'; S.fly = { b: launch(G, G.turn, c, aim.yaw, aim.pull, c.shot), path: [[c.x, c.z]], n: 0, acc: 0, swing: 0, end: 0, puff: 0, text: '', high: c.shot == 'high' };
  for (const p of puffs) p.visible = false; marker.visible = false; noise(.18, 240, .5); S.refresh();
}
function burst(kind, x, y, z) {
  const cols = kind == 'sea' ? ['#f5e9c9', '#e6d4a6', '#8a6535'] : ['#d8bd80', '#a87a3c', INK];
  bits.forEach((b, i) => { b.visible = true; b.material.color.set(cols[i % 3]); b.position.set(x, y + 1, z); b.floor = Math.max(0, y - 6); const a = Math.random() * 6.28, s = 4 + Math.random() * 13; b.v.set(Math.cos(a) * s, 14 + Math.random() * (kind == 'sea' ? 26 : 18), Math.sin(a) * s); }); shake = calm ? 0 : kind == 'sea' ? .25 : 1;
}
function impact(f) {
  const G = S.G, b = f.b, y = ground(G, b.x, b.z); f.end = .001; f.path.push([b.x, b.z]); shell.visible = shade.visible = false;
  const r = strike(G, b, f.kind); f.text = G.say = r.text; G.shots.push({ by: G.turn, ...r, text: undefined }); G.last[G.turn] = { path: f.path, kind: f.kind };
  burst(r.hit ? 'land' : 'sea', b.x, y, b.z);
  if (r.hit) {
    const P = G.pl[r.p]; refreshLand(r.p); refreshProps(); f.slow = !!lost(G, r.p);
    if (r.keep && P.hits >= keepMax(G)) { f.fall = cut(pic('keepfall' + r.p, 20, 24, c => drawKeep(c, r.p, 2)), P.keep[0], Math.max(.5, height(G, r.p, ...P.keep)), P.keep[1], 1.1); props.add(f.fall); noise(2.2, 95, 1); }
    noise(.45, 160, f.kind == 'sea' ? .5 : .9);
  }
  if (f.kind == 'sea') splash(); S.refresh();
}
export function tick(dt, t) {
  const G = S.G, { aim } = S, f = S.fly; if (f?.slow) dt *= .4;
  if (!calm) { waves.position.y = Math.sin(t * 1.3) * .35; waves.position.x = Math.sin(t * .5) * 1.5; }
  for (const s of clouds.children) {      // ride the same wind as the boulder; fade out at the edge and return on the far side
    const q = s.position, far = Math.sign(q.z); q.x += G.wind[0] * dt * 4; let d = Math.abs(q.z) + G.wind[1] * far * dt * 4; if (q.x > 380) q.x -= 760; if (q.x < -380) q.x += 760; if (d > 430) d -= 240; if (d < 190) d += 240; q.z = d * far;
    s.material.opacity = .8 * clamp((380 - Math.abs(q.x)) / 50, 0, 1) * clamp(Math.min(430 - d, d - 190) / 30, 0, 1);
  }
  const a = flag.cloth.geometry.attributes.position, str = Math.hypot(...G.wind) / TUNE.windMax, droop = (1 - str) * .75;
  for (let i = 0; i < a.count; i++) { const u = (i % 13) / 12; a.setX(i, u * 5.4 * (1 - droop * .45)); a.setZ(i, Math.sin(u * 7 - t * (4 + str * 7)) * .55 * u); a.setY(i, (i < 13 ? 11.8 : 9) - droop * 4 * u * u); } a.needsUpdate = true;
  poseMe(); air(t); if (!f && aim.pull) creak();
  if (f) {
    const b = f.b; f.swing = Math.min(1, f.swing + dt * 6); arm.rotation.x = mix(armRest(cat().pull), -1.95, f.swing);
    if (!f.end) {
      f.acc += dt; while (f.acc > 1 / 120 && !f.kind) { f.acc -= 1 / 120; f.kind = step(G, b, 1 / 120); if (++f.n % 12 == 0) f.path.push([b.x, b.z]); if (f.n % 14 == 0 && f.puff < puffs.length) { const q = puffs[f.puff++]; q.visible = true; q.position.set(b.x, b.y, b.z); } }
      shell.position.set(b.x, b.y, b.z); shell.rotation.x += dt * 5; shade.visible = true; shade.position.set(b.x, ground(G, b.x, b.z) + .7, b.z);
      const h = Math.hypot(b.vx, b.vz) || 1, k = 1 - Math.exp(-dt * (b.t < .45 ? 0 : f.high ? 3.6 : 2.3)), cx = b.x - b.vx / h * 46, cz = b.z - b.vz / h * 46;
      cam.position.lerp(V(cx, Math.max(20, b.y * (f.high ? .9 : .75) + 13, ground(G, cx, cz) + 10), cz), k); for (const q of puffs) if (q.visible && q.position.distanceTo(cam.position) < 30) q.visible = false; look.lerp(V(b.x, b.y * (f.high ? .95 : .85), b.z), 1 - Math.exp(-dt * (b.t < .3 ? 1 : f.high ? 9 : 5)));
      if (f.kind) impact(f);
    } else {
      f.end += dt; if (f.fall) { f.fall.position.y -= dt * (3 + f.end * 11); if (!calm) { f.fall.material.rotation = f.end * .22; f.fall.position.x += Math.sin(f.end * 60) * .05; } }
      look.lerp(V(b.x, ground(G, b.x, b.z) + 2, b.z), 1 - Math.exp(-dt * 4)); if (f.end > (f.slow ? 1.9 : 2.6)) { S.fly = null; S.shotOver(); return; }
    }
    cam.position.y = Math.max(cam.position.y, ground(G, cam.position.x, cam.position.z) + 5); cam.lookAt(look);
  }
  if (shake > 0) { shake = Math.max(0, shake - dt * 2); cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake; }
  for (const b of bits) if (b.visible) { b.v.y -= 32 * dt; b.position.addScaledVector(b.v, dt); b.rotation.x += dt * 5; b.rotation.y += dt * 4; if (b.position.y < b.floor) b.visible = false; }
  R.render(scene, cam);
}
