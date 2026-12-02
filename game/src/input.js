// ABYSSAL HOOK — keyboard and mouse input. The game reads this one
// object each frame: which way the boat is steered, whether the hook was
// just dropped, and the one-shot presses (start, restart, pause, mute).
// A press is consumed the frame it is read, so holding a key never
// fires it twice.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    // -1 left, 0 still, 1 right, from keys or the mouse.
    steer: 0,
    // True on the frame the drop key or the mouse button goes down.
    dropPressed: false,
    // One-shot presses, set on keydown and cleared by takePress().
    pressed: new Set(),
    // Mouse x in canvas pixels, or null before the mouse has moved.
    mouseX: null,
    // True while the left mouse button is held.
    mouseDown: false,
    // Set by the mute key; read by the audio module.
    muted: false,
  };

  const DROP_KEYS = new Set(['Space', 'ArrowDown', 'KeyS']);
  const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
  const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);

  function canvasX(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * canvas.width;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (DROP_KEYS.has(event.code)) {
      input.dropPressed = true;
      input.pressed.add('drop');
    }
    if (event.code === 'Enter') input.pressed.add('start');
    if (event.code === 'KeyR') input.pressed.add('restart');
    if (event.code === 'KeyP' || event.code === 'Escape') input.pressed.add('pause');
    if (event.code === 'KeyM') {
      input.muted = !input.muted;
      input.pressed.add('mute');
    }
    // The game owns these keys: never scroll the page with them.
    if (DROP_KEYS.has(event.code) || event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  canvas.addEventListener('mousemove', (event) => {
    input.mouseX = canvasX(event.clientX);
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseX = canvasX(event.clientX);
    input.mouseDown = true;
    input.dropPressed = true;
    input.pressed.add('drop');
    event.preventDefault();
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  // Keep the boat still when the pointer leaves the page.
  canvas.addEventListener('mouseleave', () => {
    input.mouseX = null;
  });

  // Recompute the steering direction from the current keys and mouse.
  input.update = function update() {
    let steer = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
    input.steer = steer;
  };

  // True once for a named press, then it is gone.
  input.takePress = function takePress(name) {
    if (!input.pressed.has(name)) return false;
    input.pressed.delete(name);
    return true;
  };

  // The drop edge, true once per press.
  input.takeDrop = function takeDrop() {
    const pressed = input.dropPressed;
    input.dropPressed = false;
    return pressed;
  };

  return input;
}
