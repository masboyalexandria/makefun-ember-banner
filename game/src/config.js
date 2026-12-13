// Ember Banner — Ashes of the Vale: shared constants and the map of the Vale.
// Everything here is data. Rules live in board.js / units.js / ai.js, drawing in render.js.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The board: 10 columns by 8 rows of 78px tiles, with a command panel on the right.
export const COLS = 10;
export const ROWS = 8;
export const TILE = 78;
export const BOARD_X = 24;
export const BOARD_Y = 84;
export const PANEL_X = 824;
export const PANEL_W = 432;

// Terrain legend for MAP_ROWS. move = movement points to enter, def = damage soaked,
// avoid = hit-chance penalty for an attacker shooting into the tile.
export const TERRAIN = {
  '.': { name: 'Emberfield', move: 1, def: 0, avoid: 0 },
  F: { name: 'Ashwood', move: 2, def: 2, avoid: 15 },
  H: { name: 'Cinder Hill', move: 2, def: 1, avoid: 10 },
  W: { name: 'Vale River', move: 99, def: 0, avoid: 0 },
  B: { name: 'Banner Keep', move: 1, def: 3, avoid: 10, heal: 6 },
};

// The Vale, west (your banner) to east (the Ashen host). The river splits the field;
// two fords and the keeps are where battles are decided.
export const MAP_ROWS = [
  '....FF..H.',
  '.F....W...',
  '..H.F.W.F.',
  '....B.W...',
  '.F....W.H.',
  '...FF.....',
  '.H...F..F.',
  '....B..H..',
];

export const COLORS = {
  ink: '#1d140d',
  parchment: '#f3e2c2',
  panel: '#2a1c12',
  panelEdge: '#8a5a2b',
  gold: '#f2b544',
  ember: '#ff7a33',
  player: '#2e6fd8',
  playerDark: '#173f7d',
  enemy: '#c73e2e',
  enemyDark: '#6e1d14',
  moveHi: 'rgba(64,156,255,0.42)',
  attackHi: 'rgba(255,72,48,0.40)',
  healHi: 'rgba(72,220,130,0.42)',
  cursor: '#ffe27a',
};

export const PHASE_LABEL = {
  player: 'PLAYER PHASE',
  enemy: 'ENEMY PHASE',
};

// Button rectangles live in the command panel; render.js draws them, main.js hit-tests them.
export function actionButtons() {
  const x = PANEL_X + 18;
  const y = 588;
  const w = 124;
  const h = 44;
  return [
    { id: 'attack', label: '⚔ Attack', x, y, w, h },
    { id: 'heal', label: '✚ Heal', x: x + w + 12, y, w, h },
    { id: 'wait', label: '⏳ Wait', x: x + (w + 12) * 2, y, w, h },
  ];
}

export function confirmButton() {
  return { id: 'confirm', label: '✔ Confirm', x: PANEL_X + 18, y: 642, w: 192, h: 44 };
}

export function cancelButton() {
  return { id: 'cancel', label: '✖ Cancel', x: PANEL_X + 222, y: 642, w: 192, h: 44 };
}
