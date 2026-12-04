// scan.js — scanning: the first scan tells half the truth, the second tells all.
// A scan costs fuel, so every question has a price. The mirage site is the one
// place where the first scan is not half-true but false — and the game says so,
// in the log, the moment the second scan lands.
import { RUN } from './resources.js';
import { logScan } from './log.js';

export const SCAN_RANGE = 190; // px: must be this close to scan a site

export function nearestScannable(ship, sites) {
  let best = null, bestD = Infinity;
  for (const s of sites) {
    if (s.id === 0) continue; // home dock needs no scan
    const d = Math.hypot(ship.x - s.x, ship.y - s.y);
    if (d < SCAN_RANGE && d < bestD) { best = s; bestD = d; }
  }
  return best;
}

export function scanSite(res, log, clock, site) {
  if (res.fuel < RUN.scanCost) return { ok: false, reason: 'no fuel to scan' };
  res.fuel -= RUN.scanCost;
  res.scanned += 1;
  if (site.scanned === 0) {
    site.scanned = 1;
    logScan(log, clock, site, true);
    return { ok: true, half: true };
  }
  if (site.scanned === 1) {
    site.scanned = 2;
    logScan(log, clock, site, false);
    res.data += 3;
    return { ok: true, half: false };
  }
  return { ok: true, half: false, already: true };
}

// What the HUD shows for a site, given how much is known about it.
export function siteLabel(site) {
  if (site.id === 0) return 'HOME DOCK';
  if (site.scanned === 0) return '???';
  if (site.scanned === 1) {
    if (site.mirage) return 'RELIC?!';
    if (site.relic) return 'RELIC?';
    return `${site.ore} ORE?`;
  }
  if (site.mirage) return 'SNARE — NO RELIC';
  const parts = [];
  if (site.relic) parts.push('RELIC');
  parts.push(`${site.ore} ORE`);
  if (site.hazard !== 'none') parts.push(site.hazard.toUpperCase());
  return parts.join(' · ');
}
