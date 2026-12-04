// ship.js — the salvage skiff LARK: thrust, drift, and gravity slingshots.
// Fixed-step physics: thrust burns fuel, the star and planets bend velocity for
// free. Speed is capped so a slingshot never becomes uncontrollable.
export const SHIP = {
  name: 'LARK',
  pilot: 'Rook',
  thrust: 260,       // px/s^2 while a thrust key is held
  maxSpeed: 340,     // px/s
  fuelBurn: 2.6,     // fuel per second of thrust
  dockSpeed: 55,     // must be slower than this to dock
  dockRadius: 46,    // px from a site centre
};

export function newShip(x, y) {
  return { x, y, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, trail: [] };
}

export function stepShip(ship, input, wells, dt, fuel) {
  let burn = 0;
  ship.thrusting = false;
  const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if ((ax !== 0 || ay !== 0) && fuel > 0) {
    const len = Math.hypot(ax, ay) || 1;
    ship.vx += (ax / len) * SHIP.thrust * dt;
    ship.vy += (ay / len) * SHIP.thrust * dt;
    ship.angle = Math.atan2(ay, ax);
    burn = SHIP.fuelBurn * dt;
    ship.thrusting = true;
  }
  // Gravity: every well pulls with inverse-square falloff, capped near the rim.
  for (const w of wells) {
    const dx = w.x - ship.x, dy = w.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    const pull = Math.min(w.mass / Math.max(d2, w.r * w.r * 0.9), 320);
    ship.vx += (dx / d) * pull * dt;
    ship.vy += (dy / d) * pull * dt;
  }
  // Drag is tiny in space, but a little keeps the skiff steerable.
  ship.vx *= 0.998; ship.vy *= 0.998;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft walls: the graveyard ring bounces the skiff back, costing a little hull.
  let bumped = false;
  if (ship.x < 24) { ship.x = 24; ship.vx = Math.abs(ship.vx) * 0.5; bumped = true; }
  if (ship.x > 1256) { ship.x = 1256; ship.vx = -Math.abs(ship.vx) * 0.5; bumped = true; }
  if (ship.y < 24) { ship.y = 24; ship.vy = Math.abs(ship.vy) * 0.5; bumped = true; }
  if (ship.y > 696) { ship.y = 696; ship.vy = -Math.abs(ship.vy) * 0.5; bumped = true; }
  if (ship.thrusting) {
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 26) ship.trail.shift();
  } else if (ship.trail.length > 0) ship.trail.shift();
  return { burn, bumped, speed: Math.hypot(ship.vx, ship.vy) };
}

// Distance from the ship to a site, in px.
export function distTo(ship, site) { return Math.hypot(ship.x - site.x, ship.y - site.y); }
