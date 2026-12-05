// Keyboard and mouse input: held keys as a thrust vector, plus edge-triggered
// actions (scan, collect, start, restart) the game loop consumes once.
export function makeInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    pressed: [], // action names pressed since the last consume
  };
}

/** Attach listeners to a window/canvas pair. */
export function attachInput(input, target) {
  target.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!event.repeat) {
      input.keys.add(key);
      if (key === ' ') input.pressed.push('scan');
      if (key === 'e') input.pressed.push('collect');
      if (key === 'enter') input.pressed.push('start');
      if (key === 'r') input.pressed.push('restart');
    }
  });
  target.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  target.addEventListener('blur', () => input.keys.clear());
  target.addEventListener('mousemove', (event) => {
    const rect = target.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  target.addEventListener('mousedown', (event) => {
    const rect = target.getBoundingClientRect();
    input.mouse.clicked = true;
    input.mouse.clickX = event.clientX - rect.left;
    input.mouse.clickY = event.clientY - rect.top;
  });
}

/** The thrust vector from the held movement keys, each axis -1..1. */
export function thrustVector(input) {
  const keys = input.keys;
  const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  const y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  return { x, y };
}

/** Take and clear the actions pressed since the last call. */
export function consumePressed(input) {
  const actions = input.pressed;
  input.pressed = [];
  return actions;
}

/** Take and clear a mouse click, or null when there was none. */
export function consumeClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}
