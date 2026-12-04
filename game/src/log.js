// log.js — the discovery log: the ship's own voice, in the fiction.
// Every find lands here with a clock stamp. The log is also where the mirage
// gets caught: the second scan of a lying site writes the correction in plain
// words. Diegetic text only — no instructions, no meta talk.
export function newLog() { return []; }

function stamp(clockSeconds) {
  const s = Math.max(0, Math.floor(clockSeconds));
  return `T+${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function logLine(log, clockSeconds, text) {
  log.push({ t: stamp(clockSeconds), text });
  if (log.length > 9) log.shift();
  return log;
}

export function logScan(log, clock, site, half) {
  if (half) {
    if (site.mirage) {
      logLine(log, clock, `SCAN ${site.name}: relic signal STRONG. Too strong.`);
    } else if (site.relic) {
      logLine(log, clock, `SCAN ${site.name}: relic signal found. Ore unknown.`);
    } else {
      logLine(log, clock, `SCAN ${site.name}: ${site.ore} ore. No relic. Hazard unknown.`);
    }
  } else {
    if (site.mirage) {
      logLine(log, clock, `RE-SCAN ${site.name}: THE CHART LIED. No relic — pirate snare.`);
    } else if (site.hazard !== 'none') {
      logLine(log, clock, `RE-SCAN ${site.name}: ${site.hazard} here. Dock careful.`);
    } else {
      logLine(log, clock, `RE-SCAN ${site.name}: clear. ${site.ore} ore, ${site.relic ? 'relic aboard' : 'no relic'}.`);
    }
  }
}

export function logDock(log, clock, site, result, relicsLeft) {
  if (result.snare) {
    logLine(log, clock, `DOCK ${site.name}: SNARE! Hull torn. The relic was bait.`);
  } else if (result.relic) {
    logLine(log, clock, `DOCK ${site.name}: RELIC SECURED (${site.ore} ore). ${relicsLeft} to go.`);
  } else {
    logLine(log, clock, `DOCK ${site.name}: ${result.ore} ore aboard. Nothing else here.`);
  }
}

export function logSlingshot(log, clock, siteName) {
  logLine(log, clock, `SLINGSHOT off ${siteName}: free speed, fuel untouched.`);
}

export function logFlare(log, clock) {
  logLine(log, clock, 'VEYL IS FLARING. Get home or get gone.');
}
