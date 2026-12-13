// Mouse and keyboard. Input only translates events into intents; main.js owns the rules.
// Board tiles and panel buttons arrive as the same {px, py} click so hit-testing is one place.

import { BOARD_X, BOARD_Y, TILE, COLS, ROWS } from './config.js';

export function tileFromPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function attachInput(canvas, handlers) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * canvas.width,
      py: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const { px, py } = toCanvas(event);
    handlers.onHover(px, py, tileFromPixel(px, py));
  });

  canvas.addEventListener('click', (event) => {
    const { px, py } = toCanvas(event);
    handlers.onClick(px, py, tileFromPixel(px, py));
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onCancel();
  });

  window.addEventListener('keydown', (event) => {
    const k = event.key;
    const lower = k.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(lower)) event.preventDefault();
    if (lower === 'arrowup' || lower === 'w') handlers.onCursor(0, -1);
    else if (lower === 'arrowdown' || lower === 's') handlers.onCursor(0, 1);
    else if (lower === 'arrowleft' || lower === 'a') handlers.onCursor(-1, 0);
    else if (lower === 'arrowright' || lower === 'd') handlers.onCursor(1, 0);
    else if (k === 'Enter' || k === ' ') handlers.onConfirmKey();
    else if (k === 'Escape') handlers.onCancel();
    else if (k === 'Tab') { event.preventDefault(); handlers.onCycle(); }
    else if (lower === 'r') handlers.onRestart();
    else if (lower === 'p' || lower === 'h') handlers.onHelp();
    else if (lower === 'm') handlers.onMute();
    else if (lower === 'e') handlers.onEndTurn();
  });
}
