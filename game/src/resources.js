// resources.js — what the run is measured in: fuel, ore, data, hull, relics,
// and the one clock that matters: the solar flare.
// The run ends when the flare hits, the hull hits zero, or the skiff docks home
// with all six relics. Fuel is the route decision; time is the deadline.
export const RUN = {
  startFuel: 100,
  startHull: 100,
  flareSeconds: 300,      // 5:00 on the clock, named deadline
  relicsToWin: 6,
  orePerDock: 1,          // placeholder replaced by site ore on dock
  scanCost: 2,            // fuel per scan
  hazardHullHit: 18,      // hull lost docking on a hazard unprepared
  slingshotBonus: 4,      // data earned per slingshot assist
};

export function newResources() {
  return {
    fuel: RUN.startFuel, hull: RUN.startHull,
    ore: 0, data: 0, relics: 0,
    flare: RUN.flareSeconds, // seconds left
    docked: 0, scanned: 0, slingshots: 0,
    over: false, overReason: '',
  };
}

export function tickFlare(res, dt) {
  if (res.over) return;
  res.flare -= dt;
  if (res.flare <= 0) { res.flare = 0; res.over = true; res.overReason = 'flare'; }
}

export function flareClock(res) {
  const s = Math.max(0, Math.ceil(res.flare));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function flareDanger(res) { return res.flare <= 60; }

// Docking: slow + close. Collects ore, and a relic if the site truly holds one.
// Docking a mirage site costs hull (the snare) and the log learns the lie.
export function dockAt(res, site) {
  res.docked += 1;
  site.visited = true;
  let gained = 0;
  if (site.mirage && !site.collected) {
    res.hull -= RUN.hazardHullHit;
    site.collected = true;
    if (res.hull <= 0) { res.hull = 0; res.over = true; res.overReason = 'hull'; }
    return { ore: 0, relic: false, snare: true };
  }
  if (site.hazard !== 'none' && site.scanned < 2) {
    res.hull -= Math.floor(RUN.hazardHullHit / 2);
    if (res.hull <= 0) { res.hull = 0; res.over = true; res.overReason = 'hull'; }
  }
  if (!site.collected) {
    gained = site.ore;
    res.ore += gained;
    site.collected = true;
    if (site.relic) res.relics += 1;
  }
  return { ore: gained, relic: site.relic, snare: false };
}

export function endRun(res, reason) {
  res.over = true;
  res.overReason = reason;
}

export function runScore(res) {
  // Score the run the way the fiction scores it: relics first, then ore, then data.
  return res.relics * 100 + res.ore * 2 + res.data;
}

export function runRank(res) {
  if (res.relics >= 6) return 'GRAVEYARD MASTER';
  if (res.relics >= 4) return 'RELIC HUNTER';
  if (res.relics >= 2) return 'DRIFTER';
  if (res.docked >= 1) return 'FIRST FOOTFALL';
  return 'STILL AT THE DOCK';
}
