// input.js — keyboard + mouse. Held keys, one-shot presses, click-to-move.
export function makeInput(canvas, onFirstInput) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 400, down: false, clicked: null };
  let touched = false;
  const first = () => { if (!touched) { touched = true; onFirstInput && onFirstInput(); } };
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
    first();
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1280, y: ((e.clientY - r.top) / r.height) * 800 };
  }
  canvas.addEventListener('mousemove', (e) => Object.assign(mouse, toCanvas(e)));
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x; mouse.y = p.y; mouse.down = true;
    mouse.clicked = p;
    first();
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  return {
    held, mouse,
    isDown: (...codes) => codes.some((c) => held.has(c)),
    wasPressed: (code) => pressed.has(code),
    anyPressed: () => pressed.size > 0,
    takeClick() { const c = mouse.clicked; mouse.clicked = null; return c; },
    endFrame() { pressed.clear(); },
    // WASD / arrows as a normalized direction
    moveDir() {
      let x = 0, y = 0;
      if (this.isDown('KeyA', 'ArrowLeft')) x -= 1;
      if (this.isDown('KeyD', 'ArrowRight')) x += 1;
      if (this.isDown('KeyW', 'ArrowUp')) y -= 1;
      if (this.isDown('KeyS', 'ArrowDown')) y += 1;
      const m = Math.hypot(x, y) || 1;
      return { x: x / m, y: y / m, active: x !== 0 || y !== 0 };
    },
  };
}
