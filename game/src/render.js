// All drawing: the Vale, its hosts, the command panel and overlays.
// Canvas 2D only, no images — every tree, keep and sword is painted here.

import {
  VIEW_W, VIEW_H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, PANEL_W, COLORS,
} from './config.js';
import { terrainChar, terrainAt, key } from './board.js';
import { classOf, turnOrder, scoreOf } from './units.js';
import { tileHash } from './random.js';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function tileCenter(x, y) {
  return { cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 };
}

// ------------------------------------------------------------------ terrain
function drawTile(ctx, x, y, clock) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const ch = terrainChar(x, y);
  const v = tileHash(x, y, 3);
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  if (ch === 'W') {
    grad.addColorStop(0, '#2e7fb8');
    grad.addColorStop(1, '#1c5585');
  } else if (ch === 'F') {
    grad.addColorStop(0, '#3d6b35');
    grad.addColorStop(1, '#2b4f27');
  } else if (ch === 'H') {
    grad.addColorStop(0, '#a98a56');
    grad.addColorStop(1, '#86683c');
  } else if (ch === 'B') {
    grad.addColorStop(0, '#9b8d7a');
    grad.addColorStop(1, '#776853');
  } else {
    grad.addColorStop(0, v > 0.5 ? '#7fa653' : '#76a04e');
    grad.addColorStop(1, v > 0.5 ? '#688c42' : '#5f843c');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);

  if (ch === '.') {
    // Grass tufts and the odd ember flower.
    ctx.strokeStyle = 'rgba(46,84,32,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + tileHash(x, y, i) * (TILE - 16);
      const gy = py + 12 + tileHash(x, y, i + 9) * (TILE - 20);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx + 3, gy);
      ctx.lineTo(gx + 5, gy - 8);
      ctx.stroke();
    }
    if (v > 0.72) {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(px + 14 + v * 44, py + 16 + v * 40, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ch === 'F') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 16 + tileHash(x, y, i + 20) * (TILE - 32);
      const ty = py + 30 + tileHash(x, y, i + 30) * (TILE - 38);
      const s = 0.85 + tileHash(x, y, i + 40) * 0.4;
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(tx - 2.5 * s, ty, 5 * s, 10 * s);
      for (let layer = 0; layer < 3; layer++) {
        const w = (26 - layer * 6) * s;
        const top = ty - (14 + layer * 11) * s;
        ctx.fillStyle = ['#274d24', '#2f5c2a', '#3a7034'][layer];
        ctx.beginPath();
        ctx.moveTo(tx - w / 2, ty - layer * 9 * s);
        ctx.lineTo(tx + w / 2, ty - layer * 9 * s);
        ctx.lineTo(tx, top);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (ch === 'H') {
    ctx.fillStyle = 'rgba(90,66,36,0.5)';
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2, py + TILE - 16, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9ab72';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE - 8, 27, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.fillStyle = '#8d8578';
    for (let i = 0; i < 3; i++) {
      const rx = px + 14 + tileHash(x, y, i + 50) * (TILE - 28);
      const ry = py + 18 + tileHash(x, y, i + 60) * 30;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 6, 4.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, '▲', px + TILE / 2, py + 15, 13, 'rgba(255,240,200,0.85)', 'center');
  } else if (ch === 'W') {
    ctx.strokeStyle = 'rgba(200,235,255,0.65)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 22;
      const off = Math.sin(clock / 600 + x * 1.7 + i * 2.1) * 5;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 8 + s * 16 + off;
        const yy = wy + Math.sin(s * 1.6 + clock / 400) * 2.5;
        if (s === 0) ctx.moveTo(wx, yy);
        else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
  } else if (ch === 'B') {
    // Banner Keep: stone floor, battlements, and a flying banner.
    ctx.strokeStyle = 'rgba(60,50,38,0.55)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(px + (TILE / 3) * i, py + 6);
      ctx.lineTo(px + (TILE / 3) * i, py + TILE - 6);
      ctx.moveTo(px + 6, py + (TILE / 3) * i);
      ctx.lineTo(px + TILE - 6, py + (TILE / 3) * i);
      ctx.stroke();
    }
    ctx.fillStyle = '#6d5f4c';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px + 4 + i * 19, py + 3, 12, 9);
      ctx.fillRect(px + 4 + i * 19, py + TILE - 12, 12, 9);
    }
    const wave = Math.sin(clock / 350 + x) * 3;
    ctx.strokeStyle = '#3d2c1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + TILE - 14);
    ctx.lineTo(px + TILE / 2, py + 12);
    ctx.stroke();
    ctx.fillStyle = x < COLS / 2 ? COLORS.player : COLORS.enemy;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 12);
    ctx.lineTo(px + TILE / 2 + 24, py + 18 + wave);
    ctx.lineTo(px + TILE / 2, py + 26);
    ctx.closePath();
    ctx.fill();
    text(ctx, '✚', px + TILE - 13, py + TILE - 13, 14, '#ffe9b0', 'center');
  }

  ctx.strokeStyle = 'rgba(29,20,13,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ------------------------------------------------------------------ units
function drawUnit(ctx, unit, clock, selected) {
  const { cx, cy } = tileCenter(unit.px, unit.py);
  const bob = unit.alive ? Math.sin(clock / 420 + unit.speed * 1.3) * 1.6 : 0;
  const x = cx + (unit.lungeX || 0);
  const y = cy + bob + (unit.lungeY || 0);
  const team = unit.team === 'player' ? COLORS.player : COLORS.enemy;
  const teamDark = unit.team === 'player' ? COLORS.playerDark : COLORS.enemyDark;
  const big = unit.cls === 'brute' ? 1.22 : 1;

  // Team ring and shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 27, 24 * big, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = selected ? COLORS.cursor : team;
  ctx.lineWidth = selected ? 4 : 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 27, 25 * big, 9, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(big, big);
  if (unit.acted && unit.team === 'player') ctx.globalAlpha = 0.55;

  // Cloak / body.
  const bodyGrad = ctx.createLinearGradient(0, -12, 0, 28);
  bodyGrad.addColorStop(0, team);
  bodyGrad.addColorStop(1, teamDark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-15, 27);
  ctx.quadraticCurveTo(-17, 2, -9, -10);
  ctx.lineTo(9, -10);
  ctx.quadraticCurveTo(17, 2, 15, 27);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Belt and chest emblem.
  ctx.fillStyle = '#3a2817';
  ctx.fillRect(-12, 12, 24, 5);
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(0, 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Head.
  ctx.fillStyle = unit.team === 'enemy' ? '#c9a184' : '#f0c8a0';
  ctx.beginPath();
  ctx.arc(0, -19, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Eyes.
  ctx.fillStyle = '#241812';
  ctx.beginPath();
  ctx.arc(-3.6, -19, 1.5, 0, Math.PI * 2);
  ctx.arc(3.6, -19, 1.5, 0, Math.PI * 2);
  ctx.fill();

  const cls = unit.cls;
  if (cls === 'knight' || cls === 'raider') {
    // Helm with plume / rusty cap.
    ctx.fillStyle = cls === 'knight' ? '#c7d2de' : '#8a7a63';
    ctx.beginPath();
    ctx.arc(0, -21, 11.5, Math.PI, 0);
    ctx.lineTo(11.5, -16);
    ctx.lineTo(-11.5, -16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cls === 'knight' ? COLORS.ember : '#5d4a33';
    ctx.beginPath();
    ctx.ellipse(0, -33, 4, 7, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // Sword arm.
    ctx.strokeStyle = '#e8eef4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(13, 6);
    ctx.lineTo(27, -16);
    ctx.stroke();
    ctx.strokeStyle = '#6b4a24';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(14, 4);
    ctx.stroke();
    // Shield.
    ctx.fillStyle = teamDark;
    ctx.beginPath();
    ctx.moveTo(-22, -2);
    ctx.lineTo(-9, -2);
    ctx.lineTo(-9, 12);
    ctx.quadraticCurveTo(-15.5, 20, -22, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (cls === 'archer' || cls === 'stinger') {
    // Hood.
    ctx.fillStyle = cls === 'archer' ? '#2f6b3a' : '#5c3a5e';
    ctx.beginPath();
    ctx.arc(0, -20, 12.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(0, -6, -12.5, -20);
    ctx.fill();
    // Bow.
    ctx.strokeStyle = '#7a4d22';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(17, 2, 17, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.4;
    const bx = 17 + 17 * Math.cos(Math.PI * 0.42);
    const by = 17 * Math.sin(Math.PI * 0.42);
    ctx.beginPath();
    ctx.moveTo(bx, 2 - by);
    ctx.lineTo(bx, 2 + by);
    ctx.stroke();
    // Quiver.
    ctx.fillStyle = '#6b4a24';
    ctx.save();
    ctx.rotate(0.5);
    ctx.fillRect(-19, -14, 7, 20);
    ctx.restore();
  } else if (cls === 'mage' || cls === 'hexer') {
    // Pointed hat.
    ctx.fillStyle = cls === 'mage' ? '#6a3fb5' : '#2e2a33';
    ctx.beginPath();
    ctx.moveTo(-13, -24);
    ctx.lineTo(13, -24);
    ctx.lineTo(3, -46);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-15, -26, 30, 4.5);
    // Staff with glowing orb.
    ctx.strokeStyle = '#5d3f1e';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(16, 26);
    ctx.lineTo(20, -22);
    ctx.stroke();
    const glow = 0.75 + Math.sin(clock / 240 + unit.speed) * 0.25;
    ctx.fillStyle = cls === 'mage' ? 'rgba(255,122,51,' + glow + ')' : 'rgba(150,90,255,' + glow + ')';
    ctx.beginPath();
    ctx.arc(20.5, -27, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(18.5, -29, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls === 'cleric') {
    // Dawn circlet and mace.
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(0, -22, 11, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, -33, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(13, 14);
    ctx.lineTo(22, -8);
    ctx.stroke();
    ctx.fillStyle = '#d9c27a';
    ctx.beginPath();
    ctx.arc(23, -13, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '✚', 23, -13, 11, '#7a5a14', 'center');
  } else if (cls === 'brute') {
    // Horned helm and maul.
    ctx.fillStyle = '#4c4238';
    ctx.beginPath();
    ctx.arc(0, -21, 12, Math.PI, 0);
    ctx.lineTo(12, -15);
    ctx.lineTo(-12, -15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e6dcc4';
    ctx.lineWidth = 4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 10, -26);
      ctx.quadraticCurveTo(s * 20, -30, s * 21, -39);
      ctx.stroke();
    }
    ctx.strokeStyle = '#5d3f1e';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(14, 16);
    ctx.lineTo(26, -12);
    ctx.stroke();
    ctx.fillStyle = '#6e6257';
    ctx.save();
    ctx.translate(28, -17);
    ctx.rotate(0.5);
    ctx.fillRect(-6, -9, 13, 18);
    ctx.restore();
  } else if (cls === 'skirmisher') {
    // Mask and twin fangs.
    ctx.fillStyle = '#33272b';
    ctx.fillRect(-11, -26, 22, 9);
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(-3.6, -21.5, 1.7, 0, Math.PI * 2);
    ctx.arc(3.6, -21.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dfe6ec';
    ctx.lineWidth = 3.4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 13, 8);
      ctx.lineTo(s * 24, -6);
      ctx.stroke();
    }
  }

  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.42, unit.flash * 0.55);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -4, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // HP bar with numbers — readable even when the screenshot is shrunk.
  const bw = 56;
  const bx = cx - bw / 2;
  const by = cy - 52 * big;
  ctx.fillStyle = 'rgba(20,12,6,0.78)';
  rr(ctx, bx - 2, by - 2, bw + 4, 13, 4);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#57c84e' : frac > 0.25 ? '#f2b544' : '#e5483a';
  if (frac > 0) {
    rr(ctx, bx, by, bw * frac, 9, 3);
    ctx.fill();
  }
  text(ctx, unit.hp + '/' + unit.maxHp, cx, by + 4.5, 10.5, '#ffffff', 'center');
  if (unit.acted && unit.team === 'player' && unit.alive) {
    text(ctx, '✓', cx + 30, cy + 22, 17, '#d8ffd0', 'center');
  }
}

// ------------------------------------------------------------------ panel
function drawPanel(ctx, state) {
  const x = PANEL_X;
  const y = BOARD_Y;
  const h = ROWS * TILE;
  ctx.fillStyle = COLORS.panel;
  rr(ctx, x, y, PANEL_W, h, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242,181,68,0.35)';
  ctx.lineWidth = 1.4;
  rr(ctx, x + 6, y + 6, PANEL_W - 12, h - 12, 10);
  ctx.stroke();

  text(ctx, '⚑ TURN ORDER', x + 18, y + 26, 21, COLORS.gold);
  text(ctx, 'Round ' + state.round, x + PANEL_W - 18, y + 26, 19, COLORS.parchment, 'right');
  const phase = state.phase === 'enemy' ? 'ENEMY PHASE' : 'PLAYER PHASE';
  text(ctx, phase, x + PANEL_W - 18, y + 50, 14, state.phase === 'enemy' ? '#ff9a86' : '#9fd0ff', 'right');
  text(ctx, 'fastest acts first', x + 18, y + 50, 13, '#c8a878', 'left', 'normal');

  const order = turnOrder(state.units);
  let ry = y + 66;
  for (const u of order) {
    const isSel = state.selectedId === u.id;
    const isActive = state.activeId === u.id;
    if (isSel || isActive) {
      ctx.fillStyle = isActive ? 'rgba(255,122,51,0.30)' : 'rgba(64,156,255,0.28)';
      rr(ctx, x + 12, ry - 12, PANEL_W - 24, 24, 7);
      ctx.fill();
      ctx.strokeStyle = isActive ? COLORS.ember : '#6db3ff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.fillStyle = u.team === 'player' ? COLORS.player : COLORS.enemy;
    ctx.beginPath();
    ctx.arc(x + 30, ry, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(u.speed), x + 30, ry + 0.5, 12, '#ffffff', 'center');
    const dim = u.acted && u.team === 'player';
    text(ctx, u.name, x + 48, ry, 16.5, dim ? '#9a8468' : COLORS.parchment);
    text(ctx, classOf(u).title, x + 150, ry, 13.5, dim ? '#7d6a52' : '#d9bd8f', 'left', 'normal');
    // Mini HP bar.
    const bw = 104;
    const bx = x + PANEL_W - 18 - bw - 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, bx, ry - 6, bw, 12, 4);
    ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#57c84e' : frac > 0.25 ? '#f2b544' : '#e5483a';
    if (frac > 0) {
      rr(ctx, bx, ry - 6, bw * frac, 12, 4);
      ctx.fill();
    }
    text(ctx, u.hp + '/' + u.maxHp, bx + bw / 2, ry + 0.5, 10.5, '#ffffff', 'center');
    text(ctx, dim ? '✓ done' : u.team === 'enemy' ? 'foe' : 'ready', x + PANEL_W - 18, ry, 12.5,
      dim ? '#8fd07e' : u.team === 'enemy' ? '#ff9a86' : '#9fd0ff', 'right');
    ry += 26;
  }

  // Divider under the order list.
  ctx.strokeStyle = 'rgba(242,181,68,0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 16, ry + 2);
  ctx.lineTo(x + PANEL_W - 16, ry + 2);
  ctx.stroke();
  return ry + 14;
}

function drawForecastCard(ctx, state, top) {
  const x = PANEL_X + 16;
  const w = PANEL_W - 32;
  const f = state.forecast;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, x, top, w, 158, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.ember;
  ctx.lineWidth = 2;
  ctx.stroke();
  const a = f.attacker;
  const d = f.defender;
  text(ctx, '⚔ COMBAT FORECAST', x + 14, top + 20, 17, COLORS.gold);
  text(ctx, a.name + ' → ' + d.name, x + w - 14, top + 20, 16, COLORS.parchment, 'right');
  const rows = [
    ['Damage', f.main.dmg + (f.main.lethal ? '  ☠ LETHAL' : ''), f.main.lethal ? '#ff7a5c' : COLORS.parchment],
    ['Hit chance', f.main.hit + '%', COLORS.parchment],
    ['Critical', f.main.crit + '%  (×1.5 dmg)', COLORS.parchment],
    ['Target HP', d.hp + ' → ' + Math.max(0, d.hp - f.main.dmg) + ' / ' + d.maxHp, COLORS.parchment],
    ['Counter', f.counter ? f.counter.dmg + ' dmg · ' + f.counter.hit + '% hit' : 'none — out of range',
      f.counter ? '#ffb59a' : '#9fd8a8'],
  ];
  if (f.splashNote) rows.push(['Fireball splash', f.splashNote, '#ffc98a']);
  let ry = top + 48;
  for (const [label, value, color] of rows) {
    text(ctx, label, x + 14, ry, 15.5, '#c8a878', 'left', 'normal');
    text(ctx, value, x + w - 14, ry, 16, color, 'right');
    ry += 21;
  }
}

function drawUnitCard(ctx, state, top) {
  const x = PANEL_X + 16;
  const w = PANEL_W - 32;
  const u = state.units.find((unit) => unit.id === (state.selectedId || state.hoverId));
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  rr(ctx, x, top, w, 158, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,181,68,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (!u) {
    text(ctx, '🎯 Objective', x + 14, top + 22, 18, COLORS.gold);
    text(ctx, 'Defeat all 5 of the Ashen host.', x + 14, top + 50, 16, COLORS.parchment, 'left', 'normal');
    text(ctx, 'If every hero falls, the Vale burns.', x + 14, top + 74, 16, COLORS.parchment, 'left', 'normal');
    text(ctx, '🌲 Ashwood +2 DEF · ▲ Hill +1 bow range', x + 14, top + 104, 14.5, '#d9bd8f', 'left', 'normal');
    text(ctx, '🏰 Keep heals 6 · 🌊 River impassable', x + 14, top + 126, 14.5, '#d9bd8f', 'left', 'normal');
    return;
  }
  const c = classOf(u);
  const teamColor = u.team === 'player' ? '#9fd0ff' : '#ff9a86';
  text(ctx, c.icon + ' ' + u.name + ' — ' + c.title, x + 14, top + 22, 19, teamColor);
  text(ctx, c.weapon, x + w - 14, top + 22, 14.5, '#d9bd8f', 'right', 'normal');
  const terr = terrainAt(u.x, u.y);
  const stats = [
    ['HP', u.hp + ' / ' + u.maxHp],
    ['ATK', String(u.atk)],
    ['DEF', String(u.def)],
    ['MOVE', String(u.move)],
    ['SPD', String(u.speed)],
    ['RANGE', c.rangeMin + '–' + c.rangeMax],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + 14 + (i % 3) * 132;
    const sy = top + 56 + Math.floor(i / 3) * 34;
    text(ctx, label, sx, sy, 12.5, '#c8a878');
    text(ctx, value, sx + 58, sy, 17, COLORS.parchment);
  });
  const hillNote = terrainChar(u.x, u.y) === 'H' ? '  (+1 bow range)' : '';
  text(ctx, 'Ground: ' + terr.name + (terr.def ? '  (+' + terr.def + ' DEF)' : '') + hillNote + (terr.heal ? '  (heals ' + terr.heal + ')' : ''),
    x + 14, top + 132, 14.5, '#d9bd8f', 'left', 'normal');
}

function drawButtons(ctx, state) {
  for (const b of state.buttons || []) {
    const hover = state.hoverButton === b.id;
    const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    if (b.disabled) {
      grad.addColorStop(0, '#4a3a2a');
      grad.addColorStop(1, '#382a1e');
    } else if (b.id === 'confirm' || b.id === 'endturn') {
      grad.addColorStop(0, hover ? '#ffb347' : '#e8892b');
      grad.addColorStop(1, '#b85f14');
    } else {
      grad.addColorStop(0, hover ? '#7a5636' : '#63452a');
      grad.addColorStop(1, '#4a331e');
    }
    ctx.fillStyle = grad;
    rr(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fill();
    ctx.strokeStyle = b.disabled ? 'rgba(0,0,0,0.4)' : COLORS.gold;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 17,
      b.disabled ? '#8a755a' : '#fff6e0', 'center');
  }
}

// ------------------------------------------------------------------ overlays
function drawBanner(ctx, state) {
  if (!state.banner || state.clock > state.banner.until) return;
  const remain = state.banner.until - state.clock;
  const alpha = Math.min(1, remain / 350);
  const bw = 560;
  const bx = BOARD_X + (COLS * TILE - bw) / 2;
  const by = BOARD_Y + ROWS * TILE / 2 - 46;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = state.banner.enemy ? 'rgba(110,29,20,0.92)' : 'rgba(23,63,125,0.92)';
  rr(ctx, bx, by, bw, 92, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, state.banner.text, bx + bw / 2, by + 36, 40, '#fff6e0', 'center');
  text(ctx, state.banner.sub || '', bx + bw / 2, by + 68, 17, '#ffe9b0', 'center', 'normal');
  ctx.restore();
}

function overlayBox(ctx, w, h) {
  const bx = BOARD_X + (COLS * TILE - w) / 2;
  const by = BOARD_Y + (ROWS * TILE - h) / 2;
  ctx.fillStyle = 'rgba(16,9,4,0.38)';
  ctx.fillRect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE);
  const grad = ctx.createLinearGradient(bx, by, bx, by + h);
  grad.addColorStop(0, 'rgba(58,38,20,0.97)');
  grad.addColorStop(1, 'rgba(36,22,12,0.97)');
  ctx.fillStyle = grad;
  rr(ctx, bx, by, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  return { bx, by };
}

function drawTitle(ctx, state) {
  const { bx, by } = overlayBox(ctx, 600, 344);
  const cx = bx + 300;
  text(ctx, '⚑', cx, by + 40, 38, COLORS.ember, 'center');
  text(ctx, 'EMBER BANNER', cx, by + 92, 52, '#fff0d0', 'center');
  text(ctx, '— Ashes of the Vale —', cx, by + 132, 24, COLORS.gold, 'center');
  text(ctx, 'Four heroes. Five of the Ashen host. One river between them.', cx, by + 172, 17, COLORS.parchment, 'center', 'normal');
  text(ctx, 'Move on the blue tiles, strike in the red, keep the banner flying.', cx, by + 198, 17, COLORS.parchment, 'center', 'normal');
  const pulse = 0.72 + Math.sin(state.clock / 320) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, '▶  Click or press Enter to begin  ◀', cx, by + 250, 22, '#ffe27a', 'center');
  ctx.restore();
  text(ctx, 'Mouse + WASD/Arrows · Enter select · Tab next hero · P help · R restart', cx, by + 292, 15, '#c8a878', 'center', 'normal');
  text(ctx, 'Seed ' + state.seed + ' — same seed, same battle', cx, by + 316, 13.5, '#9a8468', 'center', 'normal');
}

function drawEnd(ctx, state) {
  const won = state.winner === 'player';
  const { bx, by } = overlayBox(ctx, 540, 404);
  const cx = bx + 270;
  const s = scoreOf(state);
  text(ctx, won ? '🏆 VICTORY!' : '💀 DEFEAT', cx, by + 66, 54, won ? '#ffe27a' : '#ff9a86', 'center');
  text(ctx, won ? 'The Ashen host is broken. The Vale stands.' : 'The banner falls. Ashes take the Vale.',
    cx, by + 112, 19, COLORS.parchment, 'center', 'normal');
  const rows = [
    ['Rounds taken', String(s.rounds)],
    ['Heroes standing', s.survivors + ' / 4'],
    ['Hero HP remaining', String(s.hpLeft)],
    ['Speed bonus', '+' + s.speedBonus],
    ['FINAL SCORE', String(s.total)],
  ];
  let ry = by + 162;
  rows.forEach(([label, value], i) => {
    const last = i === rows.length - 1;
    if (last) {
      ctx.strokeStyle = 'rgba(242,181,68,0.6)';
      ctx.beginPath();
      ctx.moveTo(bx + 70, ry - 18);
      ctx.lineTo(bx + 470, ry - 18);
      ctx.stroke();
    }
    text(ctx, label, bx + 80, ry, last ? 24 : 19, last ? COLORS.gold : '#d9bd8f', 'left', last ? 'bold' : 'normal');
    text(ctx, value, bx + 460, ry, last ? 30 : 20, last ? '#ffe27a' : COLORS.parchment, 'right');
    ry += last ? 44 : 36;
  });
  text(ctx, 'Press R or click to play again', cx, by + 372, 19, '#ffe27a', 'center');
}

function drawHelp(ctx) {
  const { bx, by } = overlayBox(ctx, 680, 500);
  const x = bx + 44;
  text(ctx, '📜 How to play', bx + 340, by + 44, 34, COLORS.gold, 'center');
  const lines = [
    'Click a hero (or Tab), then a blue tile to move.',
    'Red tiles = weapon range. Click a foe to see the forecast,',
    'click again (or Confirm) to strike. Foes counter if in range.',
    'Mira’s fireball splashes foes beside her target. Sana heals.',
    'Lyra shoots 2–3 tiles (4 from a hill) but cannot hit adjacent.',
    '',
    '🌲 Ashwood: +2 DEF, harder to hit, costs 2 to enter.',
    '▲ Cinder Hill: +1 DEF, +1 bow range.  🏰 Keep: +3 DEF, heals 6.',
    '🌊 The Vale River cannot be crossed — use the fords.',
    '',
    'Keys: WASD/Arrows cursor · Enter select · Esc cancel',
    'Tab next hero · E end turn · P help · M mute · R restart',
  ];
  let ry = by + 96;
  for (const line of lines) {
    text(ctx, line, x, ry, 18.5, COLORS.parchment, 'left', 'normal');
    ry += 31;
  }
  text(ctx, 'Press P or click to return', bx + 340, by + 462, 18, '#ffe27a', 'center');
}

// ------------------------------------------------------------------ main draw
export function draw(ctx, state) {
  const clock = state.clock;
  // Backdrop: dusk sky gradient with drifting embers.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#241611');
  bg.addColorStop(0.55, '#33200f');
  bg.addColorStop(1, '#1d120a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 42; i++) {
    const ex = (tileHash(i, 7, 1) * VIEW_W + clock * 0.012 * (1 + tileHash(i, 7, 2))) % VIEW_W;
    const ey = VIEW_H - ((tileHash(i, 7, 3) * VIEW_H + clock * 0.03) % VIEW_H);
    ctx.fillStyle = 'rgba(255,' + (130 + Math.floor(tileHash(i, 7, 4) * 80)) + ',60,0.5)';
    ctx.beginPath();
    ctx.arc(ex, ey, 1.6 + tileHash(i, 7, 5) * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Header.
  text(ctx, '⚑ EMBER BANNER', 24, 34, 30, '#fff0d0');
  text(ctx, 'Ashes of the Vale', 24, 62, 16, COLORS.gold, 'left', 'normal');
  const foesLeft = state.units.filter((u) => u.alive && u.team === 'enemy').length;
  const heroesLeft = state.units.filter((u) => u.alive && u.team === 'player').length;
  text(ctx, '🔵 Heroes ' + heroesLeft + '/4    🔴 Ashen host ' + foesLeft + '/5', 430, 34, 20, COLORS.parchment);
  text(ctx, state.phase === 'enemy' ? '☠ ENEMY PHASE' : '⚔ PLAYER PHASE', 430, 62, 17,
    state.phase === 'enemy' ? '#ff9a86' : '#9fd0ff');
  text(ctx, 'Round ' + state.round, 800, 62, 19, COLORS.gold, 'right');
  text(ctx, state.muted ? '🔇 M' : '🔊 M', PANEL_X + PANEL_W, 40, 17, '#c8a878', 'right');

  // Board frame + tiles.
  ctx.fillStyle = '#17100a';
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTile(ctx, x, y, clock);
  }

  // Movement highlight (blue) with cost pips.
  if (state.reachable) {
    for (const node of state.reachable.values()) {
      const px = BOARD_X + node.x * TILE;
      const py = BOARD_Y + node.y * TILE;
      ctx.fillStyle = COLORS.moveHi;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(150,205,255,0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      if (node.cost > 0) text(ctx, String(node.cost), px + 13, py + 13, 13, '#dff0ff', 'center');
    }
  }
  // Attack-range highlight (red ring tiles from the selected unit's tile).
  if (state.rangePreview) {
    for (const t of state.rangePreview) {
      const px = BOARD_X + t.x * TILE;
      const py = BOARD_Y + t.y * TILE;
      // Tiles that are also movement tiles keep their blue fill; the red range
      // shows there as an inset border so both highlights stay readable.
      const alsoMove = state.reachable && state.reachable.has(key(t.x, t.y));
      if (!alsoMove) {
        ctx.fillStyle = COLORS.attackHi;
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      }
      ctx.strokeStyle = 'rgba(255,120,90,0.95)';
      ctx.lineWidth = 2.4;
      const inset = alsoMove ? 9 : 3;
      ctx.strokeRect(px + inset, py + inset, TILE - inset * 2, TILE - inset * 2);
    }
  }
  // Targetable foes / healable allies get a pulsing reticle.
  const pulse = 3 + Math.sin(clock / 180) * 2;
  for (const t of state.targets || []) {
    const { cx, cy } = tileCenter(t.x, t.y);
    ctx.strokeStyle = t.kind === 'heal' ? '#5ce88f' : '#ff5040';
    ctx.lineWidth = 3.4;
    const r = 30 + pulse;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * r, cy + sy * (r - 13));
      ctx.lineTo(cx + sx * r, cy + sy * r);
      ctx.lineTo(cx + sx * (r - 13), cy + sy * r);
      ctx.stroke();
    }
  }

  // Cursor.
  if (state.cursor && state.mode !== 'title' && state.mode !== 'over') {
    const px = BOARD_X + state.cursor.x * TILE;
    const py = BOARD_Y + state.cursor.y * TILE;
    ctx.strokeStyle = COLORS.cursor;
    ctx.lineWidth = 3.4;
    const inset = 5 + Math.sin(clock / 220) * 1.6;
    ctx.strokeRect(px + inset, py + inset, TILE - inset * 2, TILE - inset * 2);
  }

  // Fallen units stay as faded markers so the cost of the battle is visible.
  for (const u of state.units) {
    if (u.alive) continue;
    const { cx, cy } = tileCenter(u.x, u.y);
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = u.team === 'player' ? COLORS.playerDark : COLORS.enemyDark;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 18, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '✝', cx, cy + 2, 26, '#e8dcc4', 'center');
    ctx.restore();
  }
  // Living units, back row first.
  const living = state.units.filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of living) drawUnit(ctx, u, clock, state.selectedId === u.id);

  // Projectiles (arrows, fireballs, hex bolts).
  for (const p of state.projectiles) {
    const t = Math.min(1, (clock - p.t0) / p.dur);
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * 26;
    if (p.kind === 'arrow') {
      const ang = Math.atan2(p.y1 - p.y0, p.x1 - p.x0);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#e8d9b0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
      ctx.fillStyle = '#cfd8e0';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(5, -4);
      ctx.lineTo(5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      const col = p.kind === 'fire' ? '255,122,51' : '170,110,255';
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = 'rgba(' + col + ',' + (0.75 - i * 0.17) + ')';
        ctx.beginPath();
        ctx.arc(x - (p.x1 - p.x0) * 0.03 * i, y - (p.y1 - p.y0) * 0.03 * i, 11 - i * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff0c0';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Slash / burst effects.
  for (const e of state.effects) {
    const t = Math.min(1, (clock - e.t0) / 380);
    const { cx, cy } = tileCenter(e.x, e.y);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (e.kind === 'slash') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 26 + t * 12, -0.6 + t * 1.8, 0.7 + t * 1.8);
      ctx.stroke();
    } else if (e.kind === 'burst') {
      ctx.strokeStyle = e.color || COLORS.ember;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 12 + t * 34, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'heal') {
      text(ctx, '✚', cx, cy - 18 - t * 26, 30, '#7df0a4', 'center');
    }
    ctx.restore();
  }
  // Floating damage / heal numbers.
  for (const f of state.floaters) {
    const t = Math.min(1, (clock - f.t0) / 1150);
    const { cx, cy } = tileCenter(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    ctx.font = 'bold ' + (f.big ? 38 : 30) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,10,4,0.9)';
    const fy = cy - 58 - t * 42;
    ctx.strokeText(f.text, cx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, fy);
    ctx.restore();
  }

  // Side panel: turn order, card, hint, buttons.
  const cardTop = drawPanel(ctx, state);
  if (state.forecast) drawForecastCard(ctx, state, cardTop);
  else drawUnitCard(ctx, state, cardTop);
  const hintY = cardTop + 174;
  text(ctx, state.hint || '', PANEL_X + PANEL_W / 2, hintY, 15.5, '#ffe9b0', 'center');
  drawButtons(ctx, state);

  // Bottom control strip.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, 24, 722, VIEW_W - 48, 56, 10);
  ctx.fill();
  text(ctx, '🖱 Click hero → blue tile to move → red foe to attack   ·   WASD/Arrows cursor · Enter select · Tab next hero · E end turn · P help · R restart',
    VIEW_W / 2, 750, 16.5, '#e8d5ae', 'center', 'normal');

  drawBanner(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'over') drawEnd(ctx, state);
  else if (state.help) drawHelp(ctx);
}

export function tileKey(x, y) {
  return key(x, y);
}
