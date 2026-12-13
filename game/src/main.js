// Ember Banner — Ashes of the Vale: game state, turn flow and combat execution.
// Rendering is render.js, enemy brains ai.js, movement board.js, stats units.js.

import { BOARD_X, BOARD_Y, TILE, COLS, ROWS, actionButtons, confirmButton, cancelButton } from './config.js';
import { reachableTiles, rangeTiles, terrainAt, terrainChar, unitAt, key } from './board.js';
import { createUnits, classOf, forecast, counterForecast, canHitFrom, rangeMaxOf } from './units.js';
import { chooseEnemyAction, enemyOrder } from './ai.js';
import { makeRng } from './random.js';
import { attachInput } from './input.js';
import { sfx } from './audio.js';
import { draw } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot');

function freshState(seedValue) {
  return {
    seed: seedValue,
    rng: makeRng(seedValue),
    units: createUnits(),
    mode: 'title', // title | play | over
    phase: 'player', // player | enemy
    sub: 'idle', // idle | selected | action | target-attack | target-heal | forecast
    round: 1,
    clock: 0,
    frozen: false,
    selectedId: null,
    activeId: null,
    hoverId: null,
    hoverButton: null,
    cursor: { x: 1, y: 3 },
    reachable: null,
    rangePreview: null,
    targets: [],
    forecast: null,
    buttons: [],
    hint: 'Click a hero to command them.',
    log: [],
    floaters: [],
    projectiles: [],
    effects: [],
    queue: [],
    banner: null,
    winner: null,
    help: false,
    muted: false,
    origin: null, // tile a unit moved from, so Esc can undo the move
  };
}

let state = freshState(seed);

const byId = (id) => state.units.find((u) => u.id === id) || null;
const selected = () => byId(state.selectedId);
const heroes = () => state.units.filter((u) => u.alive && u.team === 'player');
const foes = () => state.units.filter((u) => u.alive && u.team === 'enemy');

function log(line) {
  state.log.push(line);
  if (state.log.length > 6) state.log.shift();
}

function floater(x, y, textValue, color, big = false) {
  state.floaters.push({ x, y, text: textValue, color, big, t0: state.clock });
}

function centerPx(x, y) {
  return { x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 };
}

function showBanner(textValue, sub, enemy) {
  state.banner = { text: textValue, sub, enemy, until: state.clock + 1700 };
}

// --------------------------------------------------------------- selection
function attackTargetsFrom(unit, fromTile) {
  return foes().filter((foe) => canHitFrom(unit, fromTile, foe, terrainChar(fromTile.x, fromTile.y)));
}

function healTargetsFrom(unit, fromTile) {
  if (!classOf(unit).healer) return [];
  return heroes().filter((ally) => ally.id !== unit.id && ally.hp < ally.maxHp &&
    Math.abs(ally.x - fromTile.x) + Math.abs(ally.y - fromTile.y) <= classOf(unit).healRange);
}

function selectUnit(unit) {
  state.selectedId = unit.id;
  state.activeId = unit.id;
  state.sub = 'selected';
  state.origin = { x: unit.x, y: unit.y };
  state.reachable = reachableTiles(unit, state.units);
  state.rangePreview = rangeTiles(unit, classOf(unit).rangeMin,
    rangeMaxOf(unit, terrainChar(unit.x, unit.y)));
  // Reticles on every foe this hero could strike after moving.
  const threatened = new Map();
  for (const node of state.reachable.values()) {
    for (const foe of attackTargetsFrom(unit, node)) threatened.set(foe.id, foe);
  }
  state.targets = [...threatened.values()].map((foe) => ({ x: foe.x, y: foe.y, unitId: foe.id, kind: 'attack' }));
  state.cursor = { x: unit.x, y: unit.y };
  state.hint = unit.name + ': click a blue tile to move (' + unit.move + ' move), red = weapon range.';
  sfx.select();
}

function clearSelection() {
  state.selectedId = null;
  state.activeId = null;
  state.sub = 'idle';
  state.reachable = null;
  state.rangePreview = null;
  state.targets = [];
  state.forecast = null;
  state.origin = null;
}

function enterActionMode(unit) {
  state.sub = 'action';
  state.reachable = null;
  state.rangePreview = rangeTiles(unit, classOf(unit).rangeMin,
    rangeMaxOf(unit, terrainChar(unit.x, unit.y)));
  const atk = attackTargetsFrom(unit, unit);
  const heal = healTargetsFrom(unit, unit);
  state.targets = [
    ...atk.map((foe) => ({ x: foe.x, y: foe.y, unitId: foe.id, kind: 'attack' })),
    ...heal.map((ally) => ({ x: ally.x, y: ally.y, unitId: ally.id, kind: 'heal' })),
  ];
  state.hint = atk.length
    ? unit.name + ': click a red foe to attack, or Wait.'
    : unit.name + ': no foe in range — Wait, or Esc to undo the move.';
}

function openForecast(attacker, defender) {
  const main = forecast(attacker, defender, terrainAt(defender.x, defender.y));
  const counter = counterForecast(defender, attacker, terrainAt(attacker.x, attacker.y),
    terrainChar(defender.x, defender.y));
  let splashNote = null;
  if (classOf(attacker).splash) {
    const splashed = foes().filter((foe) => foe.id !== defender.id &&
      Math.abs(foe.x - defender.x) + Math.abs(foe.y - defender.y) === 1);
    splashNote = splashed.length
      ? splashed.map((foe) => foe.name).join(', ') + ' take ' + Math.ceil(main.dmg / 2)
      : 'no foe beside the target';
  }
  state.forecast = { attacker, defender, main, counter, splashNote };
  state.sub = 'forecast';
  state.hint = 'Click ' + defender.name + ' again or Confirm to strike.';
}

// --------------------------------------------------------------- animation queue
function enqueue(step) {
  state.queue.push({ dur: 0, elapsed: 0, began: false, ...step });
}

function moveStep(unit, path) {
  return {
    dur: Math.max(120, (path.length - 1) * 150),
    begin() {
      sfx.move();
    },
    tick(t) {
      const total = path.length - 1;
      if (total <= 0) {
        unit.px = unit.x;
        unit.py = unit.y;
        return;
      }
      const pos = Math.min(total - 0.0001, t * total);
      const i = Math.floor(pos);
      const frac = pos - i;
      unit.px = path[i].x + (path[i + 1].x - path[i].x) * frac;
      unit.py = path[i].y + (path[i + 1].y - path[i].y) * frac;
    },
    end() {
      unit.px = unit.x;
      unit.py = unit.y;
    },
  };
}

function pauseStep(dur) {
  return { dur };
}

// One strike: wind-up (lunge or projectile), then the seeded hit/crit roll lands.
function strikeStep(attacker, defender, isCounter) {
  const ranged = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 1;
  return {
    dur: 560,
    begin() {
      state.activeId = attacker.id;
      if (ranged) {
        const a = centerPx(attacker.x, attacker.y);
        const d = centerPx(defender.x, defender.y);
        const kind = attacker.cls === 'mage' ? 'fire'
          : attacker.cls === 'hexer' ? 'hex' : 'arrow';
        state.projectiles.push({ x0: a.x, y0: a.y - 14, x1: d.x, y1: d.y - 10, t0: state.clock, dur: 340, kind });
        if (kind === 'fire') sfx.fire();
        else sfx.bow();
      } else {
        attacker.lungeX = Math.sign(defender.x - attacker.x) * 20;
        attacker.lungeY = Math.sign(defender.y - attacker.y) * 14;
        sfx.sword();
      }
    },
    tick(t) {
      if (!ranged && t > 0.55) {
        attacker.lungeX *= 0.8;
        attacker.lungeY *= 0.8;
      }
    },
    end() {
      attacker.lungeX = 0;
      attacker.lungeY = 0;
      resolveHit(attacker, defender, isCounter);
    },
  };
}

function resolveHit(attacker, defender, isCounter) {
  if (!defender.alive) return;
  const f = forecast(attacker, defender, terrainAt(defender.x, defender.y));
  state.effects.push({ kind: 'slash', x: defender.x, y: defender.y, t0: state.clock });
  if (!state.rng.chance(f.hit)) {
    floater(defender.x, defender.y, 'MISS', '#dfe8f0');
    log(attacker.name + ' misses ' + defender.name + ' (' + f.hit + '%).');
    sfx.miss();
    return;
  }
  const crit = state.rng.chance(f.crit);
  const dmg = crit ? Math.ceil(f.dmg * 1.5) : f.dmg;
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 1;
  floater(defender.x, defender.y, (crit ? 'CRIT ' : '') + '-' + dmg,
    defender.team === 'player' ? '#ff8a70' : '#ffd34d', crit);
  log((isCounter ? 'Counter! ' : '') + attacker.name + ' hits ' + defender.name + ' for ' + dmg + '.');
  sfx.hurt();
  if (defender.hp <= 0) killUnit(defender);
  // Mira's fireball splashes foes standing beside the target.
  if (!isCounter && classOf(attacker).splash) {
    const splash = Math.ceil(f.dmg / 2);
    for (const foe of foes()) {
      if (foe.id === defender.id) continue;
      if (Math.abs(foe.x - defender.x) + Math.abs(foe.y - defender.y) !== 1) continue;
      foe.hp = Math.max(0, foe.hp - splash);
      foe.flash = 1;
      floater(foe.x, foe.y, '-' + splash, '#ffb347');
      state.effects.push({ kind: 'burst', x: foe.x, y: foe.y, t0: state.clock, color: '#ff7a33' });
      log('Fireball splash burns ' + foe.name + ' for ' + splash + '.');
      if (foe.hp <= 0) killUnit(foe);
    }
  }
}

function killUnit(unit) {
  unit.alive = false;
  unit.hp = 0;
  floater(unit.x, unit.y, '☠ ' + unit.name + ' falls!', '#ffffff', true);
  log(unit.name + ' has fallen.');
  sfx.death();
}

function checkBattleEnd() {
  if (state.mode === 'over') return true;
  if (foes().length === 0) {
    state.winner = 'player';
  } else if (heroes().length === 0) {
    state.winner = 'enemy';
  } else {
    return false;
  }
  enqueue(pauseStep(650));
  enqueue({
    dur: 0,
    begin() {
      state.mode = 'over';
      clearSelection();
      if (state.winner === 'player') sfx.victory();
      else sfx.defeat();
    },
  });
  return true;
}

// Full attack: strike, then counterattack if the defender lives and can reach back.
// Steps go to the FRONT of the queue so an enemy's attack resolves before the next
// enemy acts, even though the enemy phase staged its whole roster up front.
function performAttack(attacker, defender, after) {
  state.forecast = null;
  state.targets = [];
  state.rangePreview = null;
  const steps = [
    strikeStep(attacker, defender, false),
    {
      dur: 0,
      begin() {
        if (checkBattleEnd()) return;
        const canCounter = defender.alive && attacker.alive &&
          canHitFrom(defender, defender, attacker, terrainChar(defender.x, defender.y));
        if (canCounter) {
          state.queue.unshift(
            { elapsed: 0, began: false, ...pauseStep(240) },
            { elapsed: 0, began: false, ...strikeStep(defender, attacker, true) },
            { dur: 0, elapsed: 0, began: false, begin() { checkBattleEnd(); } },
          );
        }
      },
    },
    pauseStep(420),
    {
      dur: 0,
      begin() {
        if (state.mode !== 'over') after();
      },
    },
  ];
  state.queue.unshift(...steps.map((s) => ({ elapsed: 0, began: false, dur: 0, ...s })));
}

function finishHero(unit) {
  unit.acted = true;
  clearSelection();
  if (checkBattleEnd()) return;
  const ready = heroes().filter((u) => !u.acted);
  if (ready.length === 0) {
    startEnemyPhase();
  } else {
    state.hint = ready.length + ' hero' + (ready.length > 1 ? 'es' : '') + ' still to command — Tab for next.';
  }
}

// --------------------------------------------------------------- phases
function fortHealing(team) {
  for (const u of state.units) {
    if (!u.alive || u.team !== team) continue;
    const terr = terrainAt(u.x, u.y);
    if (terr.heal && u.hp < u.maxHp) {
      const healed = Math.min(terr.heal, u.maxHp - u.hp);
      u.hp += healed;
      floater(u.x, u.y, '+' + healed + ' keep', '#7df0a4');
      log(u.name + ' rests at the keep (+' + healed + ' HP).');
    }
  }
}

function startEnemyPhase() {
  state.phase = 'enemy';
  clearSelection();
  state.hint = 'The Ashen host moves…';
  showBanner('ENEMY PHASE', 'Hold the line, heroes!', true);
  sfx.phase(true);
  fortHealing('enemy');
  enqueue(pauseStep(900));
  for (const enemy of enemyOrder(state.units)) {
    enqueue({
      dur: 0,
      begin() {
        if (state.mode === 'over' || !enemy.alive || heroes().length === 0) return;
        state.activeId = enemy.id;
        state.cursor = { x: enemy.x, y: enemy.y };
        const action = chooseEnemyAction(state, enemy);
        const steps = [];
        if (action.dest.x !== enemy.x || action.dest.y !== enemy.y) {
          enemy.x = action.dest.x;
          enemy.y = action.dest.y;
          steps.push(moveStep(enemy, action.path));
        }
        if (action.target) {
          steps.push(pauseStep(180));
          // Reuse performAttack's sequencing by staging it after the move.
          steps.push({
            dur: 0, elapsed: 0, began: false,
            begin() {
              if (action.target.alive) {
                performAttack(enemy, action.target, () => {});
              }
            },
          });
          steps.push(pauseStep(200));
        } else {
          steps.push(pauseStep(220));
          log(enemy.name + ' advances.');
        }
        state.queue.unshift(...steps.map((s) => ({ elapsed: 0, began: false, dur: 0, ...s })));
      },
    });
  }
  enqueue({
    dur: 0,
    begin() {
      if (state.mode === 'over' || checkBattleEnd()) return;
      state.round += 1;
      state.phase = 'player';
      state.activeId = null;
      for (const u of state.units) u.acted = false;
      fortHealing('player');
      showBanner('PLAYER PHASE', 'Round ' + state.round + ' — command your heroes.', false);
      sfx.phase(false);
      state.hint = 'Round ' + state.round + ': click a hero to command them.';
    },
  });
}

function endTurn() {
  if (state.phase !== 'player' || state.queue.length) return;
  for (const u of heroes()) u.acted = true;
  log('You end the turn.');
  startEnemyPhase();
}

// --------------------------------------------------------------- player actions
function confirmAttack() {
  const f = state.forecast;
  if (!f) return;
  const attacker = f.attacker;
  performAttack(attacker, f.defender, () => finishHero(attacker));
}

function doHeal(cleric, ally) {
  const amount = Math.min(classOf(cleric).healPower, ally.maxHp - ally.hp);
  ally.hp += amount;
  floater(ally.x, ally.y, '+' + amount, '#7df0a4', true);
  state.effects.push({ kind: 'heal', x: ally.x, y: ally.y, t0: state.clock });
  log(cleric.name + ' heals ' + ally.name + ' for ' + amount + '.');
  sfx.heal();
  state.targets = [];
  state.rangePreview = null;
  enqueue(pauseStep(550));
  enqueue({ dur: 0, begin() { finishHero(cleric); } });
}

function clickTile(tile) {
  if (!tile || state.queue.length || state.phase !== 'player') return;
  state.cursor = { x: tile.x, y: tile.y };
  const clicked = unitAt(state.units, tile.x, tile.y);
  const unit = selected();

  if (state.sub === 'forecast' && state.forecast) {
    if (clicked && clicked.id === state.forecast.defender.id) confirmAttack();
    else {
      state.forecast = null;
      if (unit) enterActionMode(unit);
    }
    return;
  }
  if (state.sub === 'target-attack' || state.sub === 'target-heal') {
    const hit = state.targets.find((t) => t.x === tile.x && t.y === tile.y);
    if (hit && unit) {
      const target = byId(hit.unitId);
      if (hit.kind === 'heal') doHeal(unit, target);
      else openForecast(unit, target);
    } else if (unit) {
      enterActionMode(unit);
    }
    return;
  }
  if (state.sub === 'action' && unit) {
    const hit = state.targets.find((t) => t.x === tile.x && t.y === tile.y);
    if (hit) {
      const target = byId(hit.unitId);
      if (hit.kind === 'heal') doHeal(unit, target);
      else openForecast(unit, target);
    }
    return;
  }
  if (state.sub === 'selected' && unit) {
    if (clicked && clicked.team === 'player' && !clicked.acted && clicked.id !== unit.id) {
      selectUnit(clicked);
      return;
    }
    const node = state.reachable && state.reachable.get(key(tile.x, tile.y));
    if (node) {
      const path = node.path;
      unit.x = tile.x;
      unit.y = tile.y;
      state.reachable = null;
      state.targets = [];
      state.rangePreview = null;
      enqueue(moveStep(unit, path));
      enqueue({ dur: 0, begin() { enterActionMode(unit); } });
      return;
    }
    clearSelection();
    state.hint = 'Click a hero to command them.';
    return;
  }
  // Idle: select a ready hero; clicking anyone else just inspects them.
  if (clicked) {
    state.hoverId = clicked.id;
    if (clicked.team === 'player' && !clicked.acted) selectUnit(clicked);
    else if (clicked.team === 'player') state.hint = clicked.name + ' has already acted this round.';
    else state.hint = clicked.name + ' — ' + classOf(clicked).title + '. Defeat them all!';
  }
}

function cancel() {
  if (state.help) {
    state.help = false;
    return;
  }
  if (state.queue.length || state.phase !== 'player') return;
  const unit = selected();
  if (state.sub === 'forecast') {
    state.forecast = null;
    if (unit) enterActionMode(unit);
  } else if (state.sub === 'target-attack' || state.sub === 'target-heal') {
    if (unit) enterActionMode(unit);
  } else if (state.sub === 'action' && unit && state.origin) {
    // Undo the move entirely.
    unit.x = state.origin.x;
    unit.y = state.origin.y;
    unit.px = unit.x;
    unit.py = unit.y;
    selectUnit(unit);
  } else if (state.sub === 'selected') {
    clearSelection();
    state.hint = 'Click a hero to command them.';
  }
}

// --------------------------------------------------------------- buttons
function refreshButtons() {
  const unit = selected();
  const busy = state.phase !== 'player' || state.queue.length > 0 || state.mode !== 'play';
  const inAction = unit && ['action', 'target-attack', 'target-heal', 'forecast'].includes(state.sub);
  const atkCount = inAction ? attackTargetsFrom(unit, unit).length : 0;
  const healCount = inAction ? healTargetsFrom(unit, unit).length : 0;
  const buttons = actionButtons().map((b) => ({
    ...b,
    disabled: busy || !inAction ||
      (b.id === 'attack' && atkCount === 0) ||
      (b.id === 'heal' && healCount === 0),
    label: b.id === 'attack' && inAction ? '⚔ Attack (' + atkCount + ')'
      : b.id === 'heal' && inAction ? '✚ Heal (' + healCount + ')' : b.label,
  }));
  if (state.sub === 'forecast') {
    buttons.push({ ...confirmButton(), disabled: busy });
    buttons.push({ ...cancelButton(), disabled: busy });
  } else {
    buttons.push({
      id: 'endturn', label: '⏭ End Turn', x: confirmButton().x, y: confirmButton().y,
      w: confirmButton().w, h: confirmButton().h, disabled: busy,
    });
    buttons.push({
      id: 'help', label: '📜 Help (P)', x: cancelButton().x, y: cancelButton().y,
      w: cancelButton().w, h: cancelButton().h, disabled: state.mode !== 'play',
    });
  }
  state.buttons = buttons;
}

function clickButton(id) {
  const unit = selected();
  if (id === 'help') {
    state.help = !state.help;
    return;
  }
  if (state.phase !== 'player' || state.queue.length) return;
  if (id === 'endturn') endTurn();
  else if (id === 'confirm') confirmAttack();
  else if (id === 'cancel') cancel();
  else if (!unit) return;
  else if (id === 'attack') {
    state.sub = 'target-attack';
    state.targets = attackTargetsFrom(unit, unit)
      .map((foe) => ({ x: foe.x, y: foe.y, unitId: foe.id, kind: 'attack' }));
    state.hint = 'Choose a foe to strike.';
  } else if (id === 'heal') {
    state.sub = 'target-heal';
    state.targets = healTargetsFrom(unit, unit)
      .map((ally) => ({ x: ally.x, y: ally.y, unitId: ally.id, kind: 'heal' }));
    state.hint = 'Choose an ally to heal (+' + classOf(unit).healPower + ').';
  } else if (id === 'wait') {
    log(unit.name + ' waits.');
    finishHero(unit);
  }
}

// --------------------------------------------------------------- boot + loop
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function restart(nextSeed) {
  const muted = state.muted;
  state = freshState(nextSeed);
  state.muted = muted;
  state.mode = 'play';
  showBanner('PLAYER PHASE', 'Round 1 — command your heroes.', false);
  log('The Ashen host crosses the Vale…');
}

const api = {
  selectUnit,
  enterActionMode,
  openForecast,
  floater,
  byId,
  log,
  showBanner,
};

if (shotName) {
  applyShot(state, api, shotName);
} else {
  log('The Ashen host crosses the Vale…');
}

attachInput(canvas, {
  onHover(px, py, tile) {
    refreshButtons();
    const b = state.buttons.find((btn) => px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h);
    state.hoverButton = b && !b.disabled ? b.id : null;
    if (tile) {
      state.cursor = tile;
      const u = unitAt(state.units, tile.x, tile.y);
      state.hoverId = u ? u.id : null;
    }
  },
  onClick(px, py, tile) {
    sfx.unlock();
    if (state.help) {
      state.help = false;
      return;
    }
    if (state.mode === 'title') {
      state.mode = 'play';
      showBanner('PLAYER PHASE', 'Round 1 — command your heroes.', false);
      sfx.phase(false);
      return;
    }
    if (state.mode === 'over') {
      restart(state.seed + 1);
      return;
    }
    refreshButtons();
    const b = state.buttons.find((btn) => !btn.disabled &&
      px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h);
    if (b) {
      clickButton(b.id);
      return;
    }
    clickTile(tile);
  },
  onCursor(dx, dy) {
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, state.cursor.x + dx)),
      y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + dy)),
    };
    const u = unitAt(state.units, state.cursor.x, state.cursor.y);
    state.hoverId = u ? u.id : null;
  },
  onConfirmKey() {
    sfx.unlock();
    if (state.help) {
      state.help = false;
      return;
    }
    if (state.mode === 'title') {
      state.mode = 'play';
      showBanner('PLAYER PHASE', 'Round 1 — command your heroes.', false);
      return;
    }
    if (state.mode === 'over') {
      restart(state.seed + 1);
      return;
    }
    if (state.sub === 'forecast') confirmAttack();
    else clickTile(state.cursor);
  },
  onCancel: cancel,
  onCycle() {
    if (state.mode !== 'play' || state.phase !== 'player' || state.queue.length) return;
    const ready = heroes().filter((u) => !u.acted);
    if (!ready.length) return;
    const idx = ready.findIndex((u) => u.id === state.selectedId);
    selectUnit(ready[(idx + 1) % ready.length]);
  },
  onRestart() {
    restart(state.mode === 'over' ? state.seed + 1 : state.seed);
  },
  onHelp() {
    if (state.mode === 'play') state.help = !state.help;
  },
  onMute() {
    state.muted = sfx.toggleMute();
  },
  onEndTurn: endTurn,
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (!state.frozen) {
    state.clock += dt;
    if (!state.help) {
      // Advance the animation queue one step at a time.
      let budget = dt;
      while (state.queue.length && budget > 0) {
        const step = state.queue[0];
        if (!step.began) {
          step.began = true;
          if (step.begin) step.begin();
          if (state.queue[0] !== step) continue; // begin() staged new steps ahead
        }
        const remaining = step.dur - step.elapsed;
        const advance = Math.min(budget, remaining);
        step.elapsed += advance;
        budget -= advance;
        if (step.tick) step.tick(step.dur ? step.elapsed / step.dur : 1);
        if (step.elapsed >= step.dur) {
          state.queue.shift();
          if (step.end) step.end();
        }
      }
      // A zero-duration step at the head with no budget left still runs next frame.
      if (state.queue.length && state.queue[0].dur === 0 && !state.queue[0].began) {
        const step = state.queue.shift();
        if (step.begin) step.begin();
        if (step.end) step.end();
      }
    }
    for (const u of state.units) {
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 320);
    }
    state.floaters = state.floaters.filter((f) => state.clock - f.t0 < 1200);
    state.projectiles = state.projectiles.filter((p) => state.clock - p.t0 < p.dur + 60);
    state.effects = state.effects.filter((e) => state.clock - e.t0 < 420);
  }
  refreshButtons();
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
