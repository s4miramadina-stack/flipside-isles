// Keyboard and mouse, with pointer lock so mouselook and clicking stay in the game. Held keys are
// polled, one-shot presses are collected and cleared at the end of each frame, and the mouse delta is
// drained once per frame so a fast flick never double-counts.
const PREVENT = new Set(['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyR', 'Tab']);

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let dx = 0;
  let dy = 0;
  let dig = false;
  let place = false;
  let wheel = 0;

  window.addEventListener('keydown', (event) => {
    if (PREVENT.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousedown', (event) => {
    if (document.pointerLockElement !== canvas) {
      try {
        const request = canvas.requestPointerLock?.();
        if (request && typeof request.catch === 'function') request.catch(() => {});
      } catch {
        // A refused lock is not fatal; the click does nothing this frame.
      }
      return;
    }
    if (event.button === 0) dig = true;
    if (event.button === 2) place = true;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== canvas) return;
    dx += event.movementX;
    dy += event.movementY;
  });
  window.addEventListener(
    'wheel',
    (event) => {
      if (document.pointerLockElement !== canvas) return;
      wheel += Math.sign(event.deltaY);
      event.preventDefault();
    },
    { passive: false },
  );

  return {
    isDown(code) {
      return held.has(code);
    },
    takePressed(code) {
      const had = pressed.has(code);
      pressed.delete(code);
      return had;
    },
    takeLook() {
      const out = { dx, dy };
      dx = 0;
      dy = 0;
      return out;
    },
    takeActions() {
      const out = { dig, place, wheel };
      dig = false;
      place = false;
      wheel = 0;
      return out;
    },
    movement() {
      const forward = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0);
      const right = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      return {
        forward,
        right,
        jump: held.has('Space'),
        sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
      };
    },
    requestLock() {
      try {
        const request = canvas.requestPointerLock?.();
        if (request && typeof request.catch === 'function') request.catch(() => {});
      } catch {
        // Pointer lock can be refused (no gesture, or a browser without it): the game still runs.
      }
    },
    isLocked() {
      return document.pointerLockElement === canvas;
    },
    endFrame() {
      pressed.clear();
    },
  };
}
