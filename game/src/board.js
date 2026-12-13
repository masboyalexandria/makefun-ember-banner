// The Vale itself: terrain lookup, Dijkstra movement over terrain costs,
// path reconstruction for animation, and attack-range tiles.

import { COLS, ROWS, MAP_ROWS, TERRAIN } from './config.js';

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

export function terrainChar(x, y) {
  if (!inBounds(x, y)) return 'W';
  return MAP_ROWS[y][x];
}

export function terrainAt(x, y) {
  return TERRAIN[terrainChar(x, y)];
}

export function key(x, y) {
  return x + ',' + y;
}

// Every tile a unit can end its move on, with the cheapest cost and the path taken.
// Allies may be passed through but not stopped on; enemies block entirely; the river
// is impassable. Dijkstra because Ashwood and hills cost 2.
export function reachableTiles(unit, units) {
  const occupied = new Map();
  for (const u of units) {
    if (u.alive && u.id !== unit.id) occupied.set(key(u.x, u.y), u);
  }
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (best.get(key(cur.x, cur.y)).cost < cur.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(nx, ny).move;
      if (step >= 99) continue;
      const blocker = occupied.get(key(nx, ny));
      if (blocker && blocker.team !== unit.team) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const prev = best.get(key(nx, ny));
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key(nx, ny), node);
      queue.push(node);
    }
  }
  // Stopping on an ally is not allowed; the start tile always is.
  for (const [k, node] of [...best.entries()]) {
    const occ = occupied.get(k);
    if (occ && !(node.x === unit.x && node.y === unit.y)) best.delete(k);
  }
  return best;
}

// Tiles a unit could strike from a given tile (a diamond ring between min and max range).
export function rangeTiles(from, rangeMin, rangeMax) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - from.x) + Math.abs(y - from.y);
      if (d >= rangeMin && d <= rangeMax) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Union of strike tiles from every reachable tile: the danger zone a unit threatens
// this turn. Used to paint the red threat overlay while a unit is selected.
export function threatTiles(unit, units, rangeMin, rangeMax) {
  const seen = new Set();
  const out = [];
  for (const node of reachableTiles(unit, units).values()) {
    for (const t of rangeTiles(node, rangeMin, rangeMax)) {
      const k = key(t.x, t.y);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(t);
      }
    }
  }
  return out;
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}
