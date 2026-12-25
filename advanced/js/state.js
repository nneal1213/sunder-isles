// What every part of the page shares: the match (G) and what the player is doing right now.
export const S = {
  G: null,
  aim: { yaw: 0, pull: 0, drag: null },
  fly: null,             // the boulder in the air, if any
  keys: {}, hover: null, mapDirty: true,
  refresh() {}, shotOver() {},   // filled in by main.js
};
export const $ = id => document.getElementById(id);
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
