// Deterministic screenshot scenes (?shot=title|move|combat|victory&seed=1).
// Each scene stages a real mid-battle position and then drives the actual rules —
// selection, movement highlights, forecasts — through the same api the mouse uses,
// with the clock frozen so the render is identical every time.

function place(state, id, x, y, hp) {
  const u = state.units.find((unit) => unit.id === id);
  u.x = x;
  u.y = y;
  u.px = x;
  u.py = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function slay(state, id, x, y) {
  const u = place(state, id, x, y, 0);
  u.alive = false;
  return u;
}

// A believable mid-battle: heroes have crossed to the river, both sides bloodied.
function midBattle(state) {
  place(state, 'kael', 3, 3, 28);
  place(state, 'lyra', 2, 2, 25); // on the Cinder Hill: bow range 2-4
  place(state, 'mira', 2, 5, 17);
  place(state, 'sana', 3, 6, 27);
  place(state, 'gorv', 7, 3, 31);
  place(state, 'vex', 7, 1, 19);
  place(state, 'morv', 8, 5, 23);
  place(state, 'rusk', 7, 6, 32);
  place(state, 'tilla', 8, 2, 24);
}

export function applyShot(state, api, name) {
  state.frozen = true;
  state.clock = 10000;
  state.banner = null;

  if (name === 'title') {
    state.mode = 'title';
    state.round = 1;
    state.hint = 'Four heroes against five — click to begin.';
    api.log('The Ashen host crosses the Vale…');
    return;
  }

  state.mode = 'play';

  if (name === 'move') {
    state.round = 2;
    midBattle(state);
    api.byId('kael').acted = true;
    const lyra = api.byId('lyra');
    api.selectUnit(lyra); // real BFS highlights + hill-extended bow range
    state.cursor = { x: 7, y: 3 };
    state.hint = 'Lyra on the hill: blue = move, red = bow range 2–4.';
    api.log('Ser Kael holds the ford.');
    return;
  }

  if (name === 'combat') {
    state.round = 4;
    place(state, 'kael', 7, 4, 24);
    place(state, 'lyra', 5, 2, 19);
    place(state, 'mira', 5, 5, 14);
    place(state, 'sana', 5, 6, 27);
    place(state, 'gorv', 7, 3, 19);
    place(state, 'vex', 8, 1, 12);
    place(state, 'morv', 8, 5, 23);
    place(state, 'rusk', 8, 6, 21);
    slay(state, 'tilla', 8, 2);
    api.byId('lyra').acted = true;
    api.byId('sana').acted = true;
    const kael = api.byId('kael');
    const gorv = api.byId('gorv');
    api.selectUnit(kael);
    api.enterActionMode(kael);
    api.openForecast(kael, gorv); // real forecast maths in the panel
    kael.lungeX = 18;
    gorv.flash = 0.65;
    api.floater(gorv.x, gorv.y, '-11', '#ffd34d', true);
    state.floaters[state.floaters.length - 1].t0 = state.clock - 320;
    state.effects.push({ kind: 'slash', x: gorv.x, y: gorv.y, t0: state.clock - 140 });
    state.cursor = { x: gorv.x, y: gorv.y };
    api.log('Lyra fells Tilla across the river!');
    return;
  }

  if (name === 'victory') {
    state.round = 6;
    // Survivors stand on the captured east bank, clear of the victory panel.
    place(state, 'kael', 8, 3, 22);
    place(state, 'lyra', 9, 1, 19);
    place(state, 'mira', 8, 6, 9);
    place(state, 'sana', 9, 5, 18);
    slay(state, 'gorv', 7, 3);
    slay(state, 'vex', 8, 1);
    slay(state, 'morv', 9, 6);
    slay(state, 'rusk', 7, 6);
    slay(state, 'tilla', 9, 3);
    state.mode = 'over';
    state.winner = 'player';
    state.hint = 'The Vale stands. Press R to play again.';
    api.log('The Ashen host is broken!');
    return;
  }
}
