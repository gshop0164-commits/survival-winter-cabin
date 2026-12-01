// Keyboard and pointer input. Held keys give a movement direction; one-shot presses
// (interact, eat, build, pause, start) are queued as flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.

export const ACTION_START = 1;
export const ACTION_INTERACT = 2;
export const ACTION_PAUSE = 4;
export const ACTION_EAT_MUSHROOM = 8;
export const ACTION_EAT_MEAT = 16;
export const ACTION_BUILD_FIRE = 32;
export const ACTION_BUILD_TRAP = 64;
export const ACTION_BUILD_CABIN = 128;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const START = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, onClick) {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    interactHeld: false,
    actions: 0,
  };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) input.left = true;
    else if (RIGHT.has(event.code)) input.right = true;
    else if (UP.has(event.code)) input.up = true;
    else if (DOWN.has(event.code)) input.down = true;
    else if (event.code === 'KeyE') {
      input.interactHeld = true;
      if (!event.repeat) input.actions |= ACTION_INTERACT;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) input.actions |= ACTION_EAT_MUSHROOM;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) input.actions |= ACTION_EAT_MEAT;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) input.actions |= ACTION_BUILD_FIRE;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) input.actions |= ACTION_BUILD_TRAP;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) input.actions |= ACTION_BUILD_CABIN;
    } else if (START.has(event.code)) {
      if (!event.repeat) input.actions |= ACTION_START;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) input.actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) input.left = false;
    else if (RIGHT.has(event.code)) input.right = false;
    else if (UP.has(event.code)) input.up = false;
    else if (DOWN.has(event.code)) input.down = false;
    else if (event.code === 'KeyE') input.interactHeld = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 800 / rect.height;
    onClick((event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY);
  });

  window.addEventListener('blur', () => {
    input.left = input.right = input.up = input.down = false;
    input.interactHeld = false;
  });

  return input;
}

/** Take and clear the queued one-shot actions. */
export function takeActions(input) {
  const actions = input.actions;
  input.actions = 0;
  return actions;
}
