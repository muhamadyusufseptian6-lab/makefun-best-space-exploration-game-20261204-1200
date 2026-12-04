// input.js — keyboard + mouse, nothing else. Clicking a site sets an autopilot
// heading: the skiff thrusts toward it until the pilot takes the stick again.
export function newInput() {
  return {
    up: false, down: false, left: false, right: false,
    scan: false, help: false, restart: false, start: false,
    target: null, // {x, y} autopilot destination, or null
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(input, canvas, onScan, onHelp, onRestart, onStart) {
  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code] !== undefined) { input[KEYMAP[e.code]] = true; input.target = null; e.preventDefault(); }
    if (e.code === 'KeyE' && !e.repeat) onScan();
    if (e.code === 'KeyH' && !e.repeat) onHelp();
    if (e.code === 'KeyR' && !e.repeat) onRestart();
    if (e.code === 'Enter' && !e.repeat) onStart();
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code] !== undefined) input[KEYMAP[e.code]] = false;
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 720;
    input.target = { x, y };
  });
}

// Autopilot: turn the raw input into thrust toward the clicked point.
export function autopilot(input, ship) {
  if (!input.target) return;
  const dx = input.target.x - ship.x, dy = input.target.y - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 30) { input.target = null; return; }
  input.up = dy < -12; input.down = dy > 12;
  input.left = dx < -12; input.right = dx > 12;
}
