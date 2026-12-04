// main.js — GRAVEYARD ORBIT: bootstrap, fixed-step loop, docking, slingshots,
// and the screenshot scenes (?scene=cover|howto|discovery|end) that render the
// game's own states for the entry's screenshots.
import { buildMap, lanes, mulberry32 } from './map.js';
import { newShip, stepShip, distTo, SHIP } from './ship.js';
import { newResources, tickFlare, dockAt, endRun, RUN, flareDanger } from './resources.js';
import { newLog, logLine, logDock, logSlingshot, logFlare } from './log.js';
import { nearestScannable, scanSite } from './scan.js';
import { render } from './render.js';
import { newInput, attachInput, autopilot } from './input.js';
import { ensureAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 7);
const SCENE = params.get('scene') || '';

const state = {
  map: buildMap(SEED),
  ship: null,
  res: newResources(),
  log: newLog(),
  input: newInput(),
  stars: [],
  t: 0,
  clock: 0,
  mode: 'help', // help | play | over
  banner: '',
  bannerUntil: 0,
  scannable: null,
  slingshotCooldown: 0,
  flareWarned: false,
  nearWell: null,
};

function buildStars() {
  const rnd = mulberry32(99);
  const colors = ['#ffffff', '#c9d4ff', '#ffe9b0', '#ffb3a0'];
  state.stars = [];
  for (let i = 0; i < 220; i++) {
    state.stars.push({
      x: rnd() * 1280, y: rnd() * 720,
      s: rnd() < 0.85 ? 1 : 2, a: 0.25 + rnd() * 0.65,
      c: colors[Math.floor(rnd() * colors.length)],
    });
  }
}

function reset() {
  state.map = buildMap(SEED);
  state.ship = newShip(state.map.sites[0].x + 60, state.map.sites[0].y);
  state.res = newResources();
  state.log = newLog();
  state.clock = 0;
  state.mode = 'help';
  state.banner = '';
  state.flareWarned = false;
  state.slingshotCooldown = 0;
  logLine(state.log, 0, "LARK away from Kestrel's Rest. Six relics out there. One chart lies.");
}

function setBanner(text, seconds) {
  state.banner = text;
  state.bannerUntil = state.clock + seconds;
}

function doScan() {
  if (state.mode !== 'play' || state.res.over) return;
  ensureAudio();
  const site = nearestScannable(state.ship, state.map.sites);
  if (!site) { setBanner('NO SITE IN SCAN RANGE — FLY CLOSER', 2); return; }
  const r = scanSite(state.res, state.log, state.clock, site);
  if (!r.ok) { setBanner('NOT ENOUGH FUEL TO SCAN', 2); return; }
  sfx.scan();
  if (site.scanned === 2 && site.mirage) setBanner(`THE CHART LIED ABOUT ${site.name.toUpperCase()}`, 3);
  else if (site.scanned === 1) setBanner(`SCANNED ${site.name.toUpperCase()} — HALF THE TRUTH`, 2);
  else setBanner(`FULL SCAN: ${site.name.toUpperCase()}`, 2);
}

function tryDock() {
  const ship = state.ship;
  for (const site of state.map.sites) {
    const d = distTo(ship, site);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (d < SHIP.dockRadius && speed < SHIP.dockSpeed) {
      const result = dockAt(state.res, site);
      logDock(state.log, state.clock, site, result, RUN.relicsToWin - state.res.relics);
      if (result.snare) { sfx.snare(); setBanner(`SNARE AT ${site.name.toUpperCase()} — HULL TORN`, 3); }
      else if (result.relic) { sfx.relic(); setBanner(`RELIC SECURED AT ${site.name.toUpperCase()}`, 3); }
      else { sfx.dock(); setBanner(`${result.ore} ORE ABOARD AT ${site.name.toUpperCase()}`, 2); }
      // Docking home with all relics ends the run in victory.
      if (site.id === 0 && state.res.relics >= RUN.relicsToWin) {
        endRun(state.res, 'home');
        state.mode = 'over';
      }
      if (state.res.over) state.mode = 'over';
      return;
    }
  }
}

function checkSlingshot() {
  // A slingshot: fast pass within 90px of a planet's rim, once per pass.
  if (state.slingshotCooldown > 0) { state.slingshotCooldown -= 1 / 60; return; }
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (speed < 200) return;
  for (const w of state.map.wells.slice(1)) {
    const d = Math.hypot(state.ship.x - w.x, state.ship.y - w.y);
    if (d < w.r + 90) {
      const site = state.map.sites.find((s) => s.x === w.x && s.y === w.y);
      state.res.slingshots += 1;
      state.res.data += RUN.slingshotBonus;
      logSlingshot(state.log, state.clock, site ? site.name : 'a planet');
      sfx.slingshot();
      setBanner(`SLINGSHOT OFF ${site ? site.name.toUpperCase() : 'PLANET'} — FREE SPEED`, 2);
      state.slingshotCooldown = 4;
      return;
    }
  }
}

function step(dt) {
  state.t += dt;
  if (state.mode !== 'play') return;
  state.clock += dt;
  autopilot(state.input, state.ship);
  const { burn } = stepShip(state.ship, state.input, state.map.wells, dt, state.res.fuel);
  state.res.fuel = Math.max(0, state.res.fuel - burn);
  tickFlare(state.res, dt);
  if (flareDanger(state.res) && !state.flareWarned) {
    state.flareWarned = true;
    logFlare(state.log, state.clock);
    sfx.flare();
    setBanner('VEYL IS FLARING — GET HOME', 3);
  }
  if (state.res.over) { state.mode = 'over'; return; }
  state.scannable = nearestScannable(state.ship, state.map.sites);
  tryDock();
  checkSlingshot();
  if (state.banner && state.clock > state.bannerUntil) state.banner = '';
  if (state.res.fuel <= 0 && Math.hypot(state.ship.vx, state.ship.vy) < 5) {
    logLine(state.log, state.clock, 'Fuel dry. Drifting on gravity alone now.');
  }
}

// ---- Screenshot scenes: the game's own states, rendered by the game's code ----
function applyScene() {
  if (SCENE === 'howto') { state.mode = 'help'; return; }
  if (SCENE === 'cover' || SCENE === 'discovery' || SCENE === 'end') {
    state.mode = 'play';
    state.clock = 142; // T+02:22 — a run well under way
    // A busy mid-run: 4 sites scanned, 2 relics aboard, log full of finds.
    const m = state.map;
    const order = [2, 4, 1, 5];
    for (const i of order) {
      const s = m.sites[i];
      s.scanned = 2; s.visited = true; s.collected = true;
      state.res.scanned += 2;
    }
    state.res.ore = 41;
    state.res.data = 17;
    state.res.relics = 2;
    state.res.docked = 4;
    state.res.fuel = 62;
    state.res.hull = 84;
    state.res.flare = 192; // 3:12 left
    state.res.slingshots = 2;
    // Ship mid-slingshot past The Drowned Bell, thrusting, trail behind.
    const bell = m.sites[5];
    state.ship.x = bell.x + 70; state.ship.y = bell.y - 40;
    state.ship.vx = 240; state.ship.vy = -120;
    state.ship.angle = Math.atan2(-120, 240);
    state.ship.thrusting = true;
    for (let i = 0; i < 20; i++) {
      state.ship.trail.push({ x: state.ship.x - i * 8, y: state.ship.y + i * 4 });
    }
    logLine(state.log, 96, 'SCAN The Hollow Choir: relic signal found. Ore unknown.');
    logLine(state.log, 108, 'DOCK The Hollow Choir: RELIC SECURED (11 ore). 5 to go — check the chart.');
    logLine(state.log, 121, 'SLINGSHOT off The Drowned Bell: free speed, fuel untouched.');
    logLine(state.log, 133, "RE-SCAN Widow's Lantern: THE CHART LIED. No relic — pirate snare.");
    logLine(state.log, 142, 'SCAN Salt Cathedral: 19 ore. No relic. Hazard unknown.');
    if (SCENE === 'cover') {
      state.banner = 'RELIC SECURED — 2 OF 6 · FLARE IN 3:12';
      state.bannerUntil = 999;
      state.scannable = m.sites[3]; // Widow's Lantern in range panel
    }
    if (SCENE === 'discovery') {
      // Discovery moment: docked at Salt Cathedral, relic banner up.
      const salt = m.sites[7];
      salt.scanned = 2; salt.visited = true; salt.collected = true;
      state.res.scanned += 2;
      state.ship.x = salt.x + 20; state.ship.y = salt.y + 10;
      state.ship.vx = 0; state.ship.vy = 0; state.ship.thrusting = false;
      state.ship.trail = [];
      state.banner = '◆ RELIC SECURED AT SALT CATHEDRAL ◆';
      state.bannerUntil = 999;
      state.scannable = salt;
      logLine(state.log, 142, 'DOCK Salt Cathedral: RELIC SECURED (19 ore). 4 to go — check the chart.');
      state.res.relics = 3;
    }
    if (SCENE === 'end') {
      state.res.over = true;
      state.res.overReason = 'home';
      state.res.relics = 6;
      state.res.ore = 73;
      state.res.data = 31;
      state.res.docked = 8;
      state.mode = 'over';
    }
  }
}

reset();
buildStars();
lanes(state.map); // lanes exist for the renderer's route hints
applyScene();

attachInput(
  state.input, canvas,
  () => doScan(),
  () => { state.mode = state.mode === 'help' ? 'play' : 'help'; },
  () => { reset(); state.mode = 'play'; },
  () => { ensureAudio(); if (state.mode === 'help') state.mode = 'play'; },
);

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
// Screenshot scenes are frozen tableaus: the state is rendered, not simulated,
// so the frame the screenshot catches is exactly the state the code set up.
const FROZEN = SCENE !== '';
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (FROZEN) { state.t += dt; render(ctx, state); requestAnimationFrame(frame); return; }
  acc += dt;
  while (acc >= STEP) { step(STEP); acc -= STEP; }
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
