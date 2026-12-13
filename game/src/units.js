// The two hosts of the Vale: classes, stats and combat maths.
// Four heroes hold the Ember Banner against five of the Ashen host.

export const CLASSES = {
  knight: { title: 'Knight', weapon: 'Ember Sword', icon: '⚔', rangeMin: 1, rangeMax: 1 },
  archer: { title: 'Archer', weapon: 'Vale Longbow', icon: '🏹', rangeMin: 2, rangeMax: 3 },
  mage: { title: 'Mage', weapon: 'Cinder Staff', icon: '🔥', rangeMin: 1, rangeMax: 2, splash: true },
  cleric: { title: 'Cleric', weapon: 'Dawn Mace', icon: '✚', rangeMin: 1, rangeMax: 1, healer: true, healPower: 13, healRange: 2 },
  brute: { title: 'Brute', weapon: 'Ash Maul', icon: '🪓', rangeMin: 1, rangeMax: 1 },
  skirmisher: { title: 'Skirmisher', weapon: 'Twin Fangs', icon: '🗡', rangeMin: 1, rangeMax: 1 },
  hexer: { title: 'Hexer', weapon: 'Gloom Rod', icon: '☠', rangeMin: 1, rangeMax: 2 },
  raider: { title: 'Raider', weapon: 'Rust Cleaver', icon: '⚔', rangeMin: 1, rangeMax: 1 },
  stinger: { title: 'Stinger', weapon: 'Thorn Bow', icon: '🏹', rangeMin: 2, rangeMax: 3 },
};

// speed decides the turn-order panel; move is movement points spent against terrain cost.
const ROSTER = [
  { id: 'kael', name: 'Ser Kael', cls: 'knight', team: 'player', x: 1, y: 3, hp: 36, atk: 14, def: 5, move: 4, speed: 7 },
  { id: 'lyra', name: 'Lyra', cls: 'archer', team: 'player', x: 0, y: 2, hp: 25, atk: 12, def: 2, move: 4, speed: 11 },
  { id: 'mira', name: 'Mira', cls: 'mage', team: 'player', x: 0, y: 5, hp: 23, atk: 15, def: 1, move: 3, speed: 8 },
  { id: 'sana', name: 'Sana', cls: 'cleric', team: 'player', x: 1, y: 6, hp: 27, atk: 7, def: 3, move: 4, speed: 9 },
  { id: 'gorv', name: 'Gorv', cls: 'brute', team: 'enemy', x: 8, y: 3, hp: 42, atk: 15, def: 3, move: 3, speed: 4 },
  { id: 'vex', name: 'Vex', cls: 'skirmisher', team: 'enemy', x: 9, y: 1, hp: 27, atk: 11, def: 2, move: 5, speed: 12 },
  { id: 'morv', name: 'Morv', cls: 'hexer', team: 'enemy', x: 9, y: 5, hp: 23, atk: 14, def: 1, move: 3, speed: 6 },
  { id: 'rusk', name: 'Rusk', cls: 'raider', team: 'enemy', x: 8, y: 6, hp: 32, atk: 12, def: 3, move: 4, speed: 8 },
  { id: 'tilla', name: 'Tilla', cls: 'stinger', team: 'enemy', x: 9, y: 3, hp: 24, atk: 11, def: 2, move: 4, speed: 10 },
];

export function createUnits() {
  return ROSTER.map((r) => ({
    ...r,
    maxHp: r.hp,
    acted: false,
    alive: true,
    // Pixel position for smooth movement; gx/gy stay the logical tile.
    px: r.x,
    py: r.y,
    flash: 0,
    lungeX: 0,
    lungeY: 0,
  }));
}

export function classOf(unit) {
  return CLASSES[unit.cls];
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Effective max range: a bow fired from a Cinder Hill reaches one tile farther.
export function rangeMaxOf(unit, terrainChar) {
  const base = CLASSES[unit.cls].rangeMax;
  const bow = unit.cls === 'archer' || unit.cls === 'stinger';
  return bow && terrainChar === 'H' ? base + 1 : base;
}

export function canHitFrom(unit, fromTile, target, terrainCharAtFrom) {
  const d = Math.abs(fromTile.x - target.x) + Math.abs(fromTile.y - target.y);
  return d >= CLASSES[unit.cls].rangeMin && d <= rangeMaxOf(unit, terrainCharAtFrom);
}

// Combat forecast shown before the player commits: damage, hit chance, crit chance,
// and whether the defender can strike back. terrainDef/avoid come from the defender's tile.
export function forecast(attacker, defender, defenderTerrain) {
  const dmg = Math.max(1, attacker.atk - defender.def - (defenderTerrain ? defenderTerrain.def : 0));
  const avoid = defenderTerrain ? defenderTerrain.avoid : 0;
  const hit = Math.max(50, Math.min(97, 88 + (attacker.speed - defender.speed) * 2 - avoid));
  const crit = Math.max(0, Math.min(35, 8 + (attacker.speed - defender.speed) * 2));
  return { dmg, hit, crit, lethal: dmg >= defender.hp };
}

export function counterForecast(defender, attacker, attackerTerrain, defenderTerrainChar) {
  if (!canHitFrom(defender, defender, attacker, defenderTerrainChar)) return null;
  return forecast(defender, attacker, attackerTerrain);
}

export function turnOrder(units) {
  return units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.team === b.team ? 0 : a.team === 'player' ? -1 : 1));
}

export function scoreOf(state) {
  const survivors = state.units.filter((u) => u.team === 'player' && u.alive);
  const hpLeft = survivors.reduce((s, u) => s + u.hp, 0);
  const base = state.winner === 'player' ? 1000 : 0;
  const speedBonus = Math.max(0, 12 - state.round) * 40;
  const total = base + speedBonus + survivors.length * 150 + hpLeft * 5;
  return { total, survivors: survivors.length, hpLeft, speedBonus, rounds: state.round };
}
