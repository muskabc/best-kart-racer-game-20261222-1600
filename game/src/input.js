// Keyboard and mouse input. Driving keys are read as a continuous state;
// menu buttons are hit-tested by the screens module through the pointer
// position this module tracks in canvas coordinates.

export function createInput(canvas) {
  const keys = new Set();
  const pressedQueue = [];
  const pointer = { x: 0, y: 0, down: false, clicked: false };

  function onKeyDown(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressedQueue.push(code);
    keys.add(code);
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onPointerMove(event) { toCanvasCoords(event); }
  function onPointerDown(event) {
    toCanvasCoords(event);
    pointer.down = true;
    pointer.clicked = true;
  }
  function onPointerUp() { pointer.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  const held = (...codes) => codes.some((code) => keys.has(code));

  return {
    pointer,
    // Driving controls for the player kart.
    drivingControls() {
      const throttle = held('ArrowUp', 'KeyW') ? 1 : held('ArrowDown', 'KeyS') ? -1 : 0;
      const steer = (held('ArrowRight', 'KeyD') ? 1 : 0) - (held('ArrowLeft', 'KeyA') ? 1 : 0);
      return {
        throttle,
        steer,
        drift: held('ShiftLeft', 'ShiftRight', 'Space'),
      };
    },
    itemKeyHeld() {
      return held('KeyE', 'KeyF', 'Enter', 'ControlLeft', 'ControlRight');
    },
    // One-shot key presses since the last frame (menus, pause, mute...).
    takePressed() {
      const out = pressedQueue.slice();
      pressedQueue.length = 0;
      return out;
    },
    takeClick() {
      const was = pointer.clicked;
      pointer.clicked = false;
      return was;
    },
    clearTransient() {
      pressedQueue.length = 0;
      pointer.clicked = false;
    },
  };
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
