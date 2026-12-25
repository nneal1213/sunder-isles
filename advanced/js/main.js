// Menus, turns and controls: the part that ties the rules, the map and the 3D view together.
import { S, $ } from './state.js';
import { TUNE } from './settings.js';
import { clamp } from './util.js';
import { randomMap } from './generator.js';
import { newGame, canPlace, place, outcome, lost, nextTurn } from './rules.js';
import { face, keepMax, solid } from './terrain.js';
import { map, drawMap, sizeMap, fromMap } from './map.js';
import { view, R, initGL, sizeView, refreshLand, openView, fire, tick } from './view.js';
import { noise, ambience, horn, live } from './sound.js';

const limit = () => $('sink').value / 100, tough = () => +$('hits').value;
$('sink').oninput = () => $('sinkout').textContent = $('sink').value + '%';
$('hits').oninput = () => $('hitsout').textContent = tough() + (tough() == 1 ? ' hit' : ' hits');
const pieces = p => S.G.pl[p].cats;

/* ---------- Screens ---------- */
function show(which) { map.style.display = which == 'map' ? 'block' : 'none'; view.style.display = which == 'map' ? 'none' : 'block'; S.mapDirty = true; }
function card(h, msg, btn, fn, { cover, names, options, stats } = {}) {
  $('h').textContent = h; $('msg').textContent = msg; $('ok').textContent = btn; $('ok').disabled = false; $('names').hidden = !names; $('classic').hidden = !names; $('opts').hidden = !options; $('opts').open = !!names; $('opts').className = names ? 'bare' : ''; $('stats').hidden = !stats;
  $('card').className = cover ? 'solid' : ''; $('card').hidden = false; $('ok').onclick = () => { $('card').hidden = true; fn(); }; refresh(); if (!names) $('ok').focus();
}
function newMap(names, starter) { S.G = newGame(randomMap(), names, starter, limit(), tough()); S.fly = null; for (const p of [0, 1]) refreshLand(p); }
function title() {
  newMap(S.G?.names || ['Red', 'Blue'], 0); show('map');
  card('Sunder Isles', 'Advanced: every match has a new map. Use the hills for shelter and height, or blast them down.', 'Find a map', () => preview([$('n0').value.trim() || 'Red', $('n1').value.trim() || 'Blue'], 0, true), { names: true, options: true });
}
function preview(names, starter, keep) {      // both players look at the new map together before anything is placed
  if (keep) { const m = S.G.map; S.G = newGame(m, names, starter, limit(), tough()); } else newMap(names, starter);
  S.G.phase = 'preview'; show('map'); refresh();
}
function passTo(p) {
  const G = S.G, o = G.names[1 - p]; G.phase = 'pass'; G.placer = p;
  card(`${G.names[p]}, take the helm`, `${o}, look away. ${G.names[p]} is about to place a keep and ${TUNE.cats} catapults in secret.`, `I'm ${G.names[p]}, and ${o} isn't looking`, () => { G.phase = 'place'; S.hover = null; show('map'); refresh(); }, { cover: true });
}
function placed() {
  const G = S.G, p = G.placer; refreshLand(p); if (p == G.starter) return passTo(1 - p);
  G.phase = 'pass'; card('The fog lifts', `Both islands are now in plain view on the map, though hills can still hide things once you take aim. An island is lost once ${Math.round(G.sink * 100)}% of it has sunk: watch the notch on the land bar.`, 'To the map', () => { G.began = Date.now(); toMapPhase(true); }, { cover: true });
}
function toMapPhase(fresh) { const G = S.G; S.aim.pull = 0; S.aim.drag = null; view.classList.remove('drag'); G.phase = 'map'; if (fresh) G.sel = 0; if (!pieces(G.turn)[G.sel] || pieces(G.turn)[G.sel].dead) G.sel = Math.max(0, pieces(G.turn).findIndex(c => !c.dead)); show('map'); refresh(); }
function toAim() { if (!R) return; const G = S.G; G.phase = 'aim'; S.aim = { yaw: pieces(G.turn)[G.sel].yaw || 0, pull: 0, drag: null }; openView(); show('view'); refresh(); }
S.shotOver = () => { const G = S.G, w = outcome(G); if (w != null) return finish(w); nextTurn(G); toMapPhase(true); };
function finish(w) {
  const G = S.G; G.phase = 'over'; G.winner = w; G.ended = Date.now(); horn(); summary(); show('map');
  const why = { keep: 'the keep has fallen', cats: 'no catapult is left standing', land: 'the island has slipped under the waves' };
  card(w < 0 ? 'Both rulers fall' : `${G.names[w]} rules the sea`, w < 0 ? `${G.say} One shot finished you both, so nobody wins.` : `${G.names[1 - w]} is beaten: ${why[lost(G, 1 - w)]}.`, 'Rematch on a new map', () => preview(G.names, 1 - G.starter), { options: true, stats: true });
}
function summary() {
  const G = S.G, of = p => {
    const A = G.shots.filter(s => s.by == p), sum = k => A.reduce((a, s) => a + (s.own ? 0 : s[k]), 0), hits = A.filter(s => s.hit && !s.own).length; let run = 0, best = 0; for (const s of A) { run = s.hit && !s.own ? run + 1 : 0; best = Math.max(best, run); }
    return [A.length, A.length ? `${hits} (${Math.round(hits / A.length * 100)}%)` : '0', best, sum('keep'), sum('cats'), Math.round(sum('land') * 100) + '%', sum('hill'), A.filter(s => s.own && s.hit).length];
  };
  const A = of(0), B = of(1), names = ['Shots fired', 'Shots that hit', 'Best hitting streak', 'Keep hits', 'Catapults wrecked', 'Enemy land sunk', 'Hills blasted', 'Hits on own island'];
  $('rows').innerHTML = names.map((n, i) => i > 5 && !A[i] && !B[i] ? '' : `<tr><th scope="row">${n}</th><td>${A[i]}</td><td>${B[i]}</td></tr>`).join('');
  $('s0').textContent = G.names[0]; $('s1').textContent = G.names[1];
  const sec = Math.round((G.ended - G.began) / 1000), m = sec / 60 | 0; $('span').textContent = `${G.shots.length} shot${G.shots.length == 1 ? '' : 's'} in ${m ? m + ' min ' : ''}${sec % 60} sec`;
}

/* ---------- Words and buttons ---------- */
const words = s => s < 1.7 ? 'Light wind' : s < 3 ? 'Fresh wind' : 'Strong wind';
export function refresh() {
  const G = S.G, ph = G.phase, war = ['map', 'aim', 'fly'].includes(ph), open = !$('card').hidden; $('top').hidden = !(war || ph == 'over'); $('bottom').hidden = open || !(war || ph == 'place' || ph == 'preview');
  for (const p of [0, 1]) {
    const P = G.pl[p], e = $('p' + p), n = P.cats.filter(c => !c.dead).length; e.className = 'ruler' + (war && G.turn == p ? ' on' : '');
    e.querySelector('b').textContent = G.names[p]; e.querySelector('i').style.width = P.land * 100 + '%'; e.querySelector('u').style.left = (1 - G.sink) * 100 + '%';
    e.querySelector('small').textContent = `Land ${Math.round(P.land * 100)}% · Keep ${P.hits >= keepMax(G) ? 'fallen' : keepMax(G) - P.hits + '/' + keepMax(G)} · ${n} catapult${n == 1 ? '' : 's'}`;
  }
  // Wind arrow: map directions on the map, ahead = up when aiming
  const [wx, wz] = G.wind, f = face(G.turn), m = ph == 'aim' || ph == 'fly', ax = m ? wx * f : -wz, ay = m ? wz * f : wx;
  $('arrow').setAttribute('transform', `rotate(${Math.atan2(ax, -ay) * 57.3})`); $('windword').textContent = words(Math.hypot(wx, wz));
  $('back').hidden = ph != 'aim'; $('undo').hidden = ph != 'place'; $('again').hidden = ph != 'preview'; $('shots').hidden = ph != 'map'; $('go').hidden = !['map', 'place', 'preview'].includes(ph); $('go').disabled = false;
  const shot = pieces(G.turn)[G.sel]?.shot || 'normal'; for (const r of document.querySelectorAll('[name=shot]')) r.checked = r.value == shot;
  const P = G.pl[G.placer]; let s = '';
  if (ph == 'preview') { s = 'A new map. Both of you: is this the one? Darker ground is higher.'; $('go').textContent = 'Play this map'; }
  if (ph == 'place') { s = !P.keep ? `${G.names[G.placer]}, click your island to raise your keep. The enemy is to the ${G.placer ? 'left' : 'right'}.` : P.cats.length < TUNE.cats ? `Now place catapult ${P.cats.length + 1} of ${TUNE.cats}. Behind a hill is safer, on top sees farther.` : 'All set. Undo to change your mind.'; $('go').textContent = 'Done'; $('go').disabled = P.cats.length < TUNE.cats; $('undo').disabled = !P.keep; }
  if (ph == 'map') { s = (G.say ? G.say + ' ' : '') + `${G.names[G.turn]}, choose a catapult and a shot.`; $('go').textContent = 'Take aim'; if (!R) { $('go').disabled = true; s = 'This browser could not start 3D graphics, so the catapults cannot fire here.'; } }
  if (ph == 'aim') s = `${TUNE.shots[shot].name}. Drag down to pull, sideways to turn, release to fire. Push up to cancel.`;
  if (ph == 'fly') s = S.fly?.text || 'Away it goes…';
  $('say').textContent = s; S.mapDirty = true; if (live()) ambience();
}
S.refresh = refresh;
$('go').onclick = () => { const G = S.G; if (G.phase == 'preview') passTo(G.starter); else if (G.phase == 'place') placed(); else if (G.phase == 'map') toAim(); };
$('again').onclick = () => preview(S.G.names, S.G.starter);
$('back').onclick = () => toMapPhase();
$('undo').onclick = () => { const P = S.G.pl[S.G.placer]; if (P.cats.length) P.cats.pop(); else P.keep = null; refresh(); };
for (const r of document.querySelectorAll('[name=shot]')) r.onchange = () => { pieces(S.G.turn)[S.G.sel].shot = r.value; refresh(); };

/* ---------- Map clicks ---------- */
map.addEventListener('pointermove', e => { if (S.G?.phase != 'place') return; S.hover = fromMap(e.clientX, e.clientY); S.mapDirty = true; });
map.addEventListener('pointerleave', () => { S.hover = null; S.mapDirty = true; });
map.addEventListener('click', e => {
  const G = S.G, [x, z] = fromMap(e.clientX, e.clientY);
  if (G.phase == 'place') {
    if (!canPlace(G, x, z)) { $('say').textContent = pieces(G.placer).length >= TUNE.cats ? 'All placed. Press Done, or Undo to change.' : solid(G, G.placer, x, z) > 5 ? 'Not there. It is too steep, or too close to your other pieces.' : 'Not there. Stay on land, away from the shore.'; return; }
    place(G, x, z); noise(.08, 300, .3); refresh();
  } else if (G.phase == 'map') { let best = 16, b = -1; pieces(G.turn).forEach((c, i) => { const d = Math.hypot(c.x - 3 - x, c.z - z); if (!c.dead && d < best) { best = d; b = i; } }); if (b >= 0) { G.sel = b; refresh(); } }
});

/* ---------- Aiming controls ---------- */
const letGo = () => { S.aim.drag = null; view.classList.remove('drag'); };
view.addEventListener('pointerdown', e => { if (S.G?.phase != 'aim' || e.button) return; S.aim.drag = { x: e.clientX, y: e.clientY, yaw: S.aim.yaw }; S.aim.pull = 0; view.classList.add('drag'); try { view.setPointerCapture(e.pointerId); } catch {} });
view.addEventListener('pointermove', e => { const a = S.aim, d = a.drag; if (!d) return; a.yaw = clamp(d.yaw + (e.clientX - d.x) * .0016, -.8, .8); a.pull = clamp((e.clientY - d.y) / Math.min(300, innerHeight * .42), 0, 1); });
view.addEventListener('pointerup', () => { if (!S.aim.drag) return; letGo(); if (S.aim.pull >= .06) fire(); else S.aim.pull = 0; });
view.addEventListener('pointercancel', () => { letGo(); S.aim.pull = 0; });
addEventListener('keydown', e => {
  if (!$('menu').hidden) { if (e.key == 'Escape') menu(false); return; } if (S.G?.phase != 'aim' || e.target.tagName == 'INPUT') return;
  if (e.key == 'Escape') { if (S.aim.drag) { letGo(); S.aim.pull = 0; } else toMapPhase(); }
  if (e.key.startsWith('Arrow')) { S.keys[e.key] = 1; e.preventDefault(); }
  if (e.key == 'Shift') S.keys.Shift = 1;
  if (e.key == ' ' && e.target.tagName != 'BUTTON') { e.preventDefault(); fire(); }
});
addEventListener('keyup', e => delete S.keys[e.key]); addEventListener('blur', () => S.keys = {});

/* ---------- Settings menu ---------- */
function menu(open) { $('menu').hidden = !open; $('gear').setAttribute('aria-expanded', open); $('main').hidden = false; $('sure').hidden = true; $('fresh').hidden = S.G.phase == 'title'; S.keys = {}; (open ? $('mute') : $('gear')).focus(); }
$('gear').onclick = () => menu($('menu').hidden);
$('fresh').onclick = () => { $('main').hidden = true; $('sure').hidden = false; $('keep').focus(); };
$('keep').onclick = () => menu(false);
$('wipe').onclick = () => { menu(false); title(); };
addEventListener('pointerdown', e => { if (!$('menu').hidden && !e.target.closest('#menu,#gear')) menu(false); });

/* ---------- Start ---------- */
let before = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - before) / 1000 || .016), { G, aim, keys } = S; before = now;
  if (G.phase != 'aim' && G.phase != 'fly') { if (S.mapDirty) { S.mapDirty = false; drawMap(); } return; }
  if (!R) return;
  if (G.phase == 'aim' && !aim.drag) { const k = dt * (keys.Shift ? .3 : 1); aim.yaw = clamp(aim.yaw + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * .22 * k, -.8, .8); aim.pull = clamp(aim.pull + ((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0)) * .35 * k, 0, 1); }
  tick(dt, now / 1000);
}
function size() { const d = Math.min(2, devicePixelRatio || 1); sizeMap(innerWidth, innerHeight, d); sizeView(innerWidth, innerHeight, d); S.mapDirty = true; }
try { initGL(); } catch (e) { console.warn(e); }
size(); addEventListener('resize', size); title(); requestAnimationFrame(frame);
document.fonts?.ready.then(() => S.mapDirty = true);
