// Every number worth tuning, in one place. Distances are world units.
export const TUNE = {
  // Rules (the same as Classic)
  crater: 7,                 // crater radius
  sink: .6,                  // share of land lost that loses the game, unless changed on the start screen
  keepHits: 2, keepSize: 7.5, cats: 3,
  gravity: 25,
  windMin: .8, windMax: 4.6,

  // The two shots. The normal shot is a little flatter than Classic's, so hills can stop it. The high shot comes down steeply enough to drop behind hills.
  shots: {
    normal: { name: 'Normal shot', angle: .62, vMin: 38, vMax: 90 },
    high: { name: 'High shot', angle: 1.134, vMin: 50, vMax: 110 },
  },

  // Hills
  dentDepth: 7,              // how much height one hit takes off a hill
  dentSlope: 1,              // steepness of the scar it leaves
  hillSinks: 4,              // ground with less hill than this sinks like flat land
  placeSlope: .45,           // steepest ground a keep or catapult can stand on
};

// What the random map generator may produce, and what it must reject.
export const MAPS = {
  area: [3300, 4300],        // land per island. Classic's islands are about 3800
  halfWidth: 60, halfDepth: 45, minRadius: 17,
  water: [95, 140],          // open sea between the two shores
  gap: [155, 205],           // distance between island centres
  hills: [2, 4], hillHeight: [10, 20],
  // Steepest hillside, as rise over run. Must stay below the high shot's shallowest
  // landing angle, or a piece could stand where nothing can ever reach it.
  hillSlope: 1.3,
  minRoom: .35,               // share of an island where pieces can stand
  // Largest allowed difference between the two islands
  fair: { land: .02, high: .15, room: .1, cover: .03 },
};
