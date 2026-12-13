// The Ashen host's brain. Each enemy scores every (destination, target) pair it can
// reach this turn: killing blows first, then expected damage on the weakest hero,
// with a bonus for defensive ground and a penalty for ending next to Ser Kael's sword.
// If nobody is in reach it advances toward the nearest hero, preferring cover.

import { reachableTiles, terrainAt, terrainChar } from './board.js';
import { classOf, forecast, canHitFrom, manhattan } from './units.js';

export function chooseEnemyAction(state, unit) {
  const heroes = state.units.filter((u) => u.alive && u.team === 'player');
  const reach = reachableTiles(unit, state.units);
  let best = null;

  for (const node of reach.values()) {
    const ground = terrainAt(node.x, node.y);
    for (const hero of heroes) {
      if (!canHitFrom(unit, node, hero, terrainChar(node.x, node.y))) continue;
      const f = forecast(unit, hero, terrainAt(hero.x, hero.y));
      const expected = (f.dmg * f.hit) / 100;
      let score = expected * 10;
      if (f.lethal) score += 500;
      score += (hero.maxHp - hero.hp) * 1.6; // finish the wounded
      if (hero.cls === 'cleric') score += 26; // silence the healer
      if (hero.cls === 'mage') score += 16;
      score += ground.def * 7 + ground.avoid * 0.35;
      // Do not volunteer for a counterattack that kills us, unless the trade is a kill.
      const counterDmg = Math.max(1, hero.atk - unit.def - ground.def);
      const heroCanCounter = canHitFrom(hero, hero, { x: node.x, y: node.y }, terrainChar(hero.x, hero.y));
      if (heroCanCounter && counterDmg >= unit.hp && !f.lethal) score -= 220;
      score += state.rng.next() * 4; // seeded tie-break: same seed, same battle
      if (!best || score > best.score) {
        best = { score, dest: { x: node.x, y: node.y }, path: node.path, target: hero };
      }
    }
  }
  if (best) return best;

  // Nobody in reach: close the distance, hugging woods, hills and keeps on the way.
  let advance = null;
  for (const node of reach.values()) {
    const nearest = Math.min(...heroes.map((h) => manhattan(node, h)));
    const ground = terrainAt(node.x, node.y);
    const score = -nearest * 20 + ground.def * 6 + ground.avoid * 0.3 + state.rng.next() * 3;
    if (!advance || score > advance.score) {
      advance = { score, dest: { x: node.x, y: node.y }, path: node.path, target: null };
    }
  }
  return advance;
}

// The order enemies act in: fastest first, matching the turn-order panel.
export function enemyOrder(units) {
  return units
    .filter((u) => u.alive && u.team === 'enemy')
    .sort((a, b) => b.speed - a.speed);
}

export function describeClass(unit) {
  const c = classOf(unit);
  return c.title + ' · ' + c.weapon;
}
