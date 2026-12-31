// Keyboard, mouse and touch, reduced to: which way to walk, orbit, zoom, tap.
const DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
export const typingIn = (el) => !!el?.closest?.('input, textarea, select, [contenteditable]');

export function createInput(canvas, { stick, onTap, onOrbit, onZoom, blocked }) {
  const held = new Set();
  const pointers = new Map(); // id -> {x, y, sx, sy, at, joy}
  let joy = { x: 0, y: 0 }, pinch = 0;

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || typingIn(e.target) || blocked()) return;
    if (DIRS[e.code] || e.code === 'KeyQ' || e.code === 'KeyR' || e.key === 'Shift') {
      held.add(e.key === 'Shift' ? 'Shift' : e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    }
  });
  // macOS sends no keyup for a key let go while Command is down, so letting go of Command lets go of everything
  addEventListener('keyup', (e) => (e.key === 'Meta' ? held.clear() : held.delete(e.key === 'Shift' ? 'Shift' : e.code)));
  const drop = () => { held.clear(); pointers.clear(); joy = { x: 0, y: 0 }; stick.hidden = true; };
  addEventListener('blur', drop);

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); onZoom(Math.max(-240, Math.min(240, e.deltaY))); }, { passive: false });

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
    const isStick = e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.45 && ![...pointers.values()].some((p) => p.joy);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now(), joy: isStick, far: false });
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (Math.hypot(p.x - p.sx, p.y - p.sy) > 7) p.far = true;
    if (p.joy) {
      if (!p.far) return;
      const x = (p.x - p.sx) / 50, y = (p.y - p.sy) / 50, len = Math.max(1, Math.hypot(x, y));
      joy = { x: x / len, y: y / len };
      stick.hidden = false;
      stick.style.left = p.sx + 'px';
      stick.style.top = p.sy + 'px';
      stick.firstElementChild.style.transform = `translate(${joy.x * 30}px, ${joy.y * 30}px)`;
      return;
    }
    const others = [...pointers.values()].filter((q) => q !== p && !q.joy);
    if (others.length) {
      const d = Math.hypot(p.x - others[0].x, p.y - others[0].y);
      if (pinch) onZoom((pinch - d) * 5);
      pinch = d;
    } else if (p.far) onOrbit(dx, dy);
  });
  const end = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    pinch = 0;
    if (p.joy) { joy = { x: 0, y: 0 }; stick.hidden = true; }
    if (e.type === 'pointerup' && !p.far && performance.now() - p.at < 500 && e.button === 0) onTap(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  return {
    drop,
    get turn() { return (held.has('KeyR') ? 1 : 0) - (held.has('KeyQ') ? 1 : 0); },
    // x is right, y is down the screen; length at most 1
    move() {
      let x = joy.x, y = joy.y;
      for (const code of held) if (DIRS[code]) { x += DIRS[code][0]; y += DIRS[code][1]; }
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      return { x, y, slow: held.has('Shift') };
    },
  };
}
