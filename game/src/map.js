// map.js — the Veyl Graveyard: one dying star, nine derelict sites, one lying chart.
// A seeded generator builds the same map every run; nothing here reads the clock.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Nine named sites. Each has a true payload (ore, relic, hazard) and a scanned
// half-truth: the first scan reveals only ONE of ore/hazard; the second reveals
// the rest. Exactly one site per run is the MIRAGE: its first scan promises a
// relic that is really a pirate snare.
export const SITE_NAMES = [
  { name: "Kestrel's Rest", kind: 'station', note: 'home dock' },
  { name: 'The Hollow Choir', kind: 'derelict', note: 'choir ship, crew gone' },
  { name: 'Brass Chapel', kind: 'derelict', note: 'chapel of the tithe fleet' },
  { name: "Widow's Lantern", kind: 'beacon', note: 'a lighthouse that blinks twice' },
  { name: 'Tithe Station', kind: 'station', note: 'toll booth of the old road' },
  { name: 'The Drowned Bell', kind: 'planet', note: 'ocean world, bell under ice' },
  { name: "Orphan's Cradle", kind: 'derelict', note: 'nursery ship, toys adrift' },
  { name: 'Salt Cathedral', kind: 'planet', note: 'white flats, salt spires' },
  { name: "Veyl's Tooth", kind: 'asteroid', note: 'the tooth the star broke' },
];

export function buildMap(seed) {
  const rnd = mulberry32(seed);
  const cx = 640, cy = 360;
  const sites = SITE_NAMES.map((s, i) => {
    const angle = (i / SITE_NAMES.length) * Math.PI * 2 + rnd() * 0.35;
    const radius = i === 0 ? 150 : 185 + rnd() * 165;
    const x = cx + Math.cos(angle) * radius * 1.35;
    const y = cy + Math.sin(angle) * radius * 0.92;
    return {
      id: i, name: s.name, kind: s.kind, note: s.note,
      x: Math.round(Math.min(1210, Math.max(70, x))),
      y: Math.round(Math.min(640, Math.max(115, y))),
      r: s.kind === 'planet' ? 30 : s.kind === 'station' ? 24 : 20,
      ore: 0, relic: false, hazard: 'none',
      scanned: 0, // 0 = unseen, 1 = half-truth, 2 = full truth
      visited: false, collected: false,
    };
  });
  // True payloads: 6 relics hidden among sites 1..8, ore on most, hazards on 3.
  const relicSpots = [1, 2, 3, 4, 5, 6, 7, 8].sort(() => rnd() - 0.5).slice(0, 6);
  for (const i of relicSpots) sites[i].relic = true;
  for (let i = 1; i < 9; i++) sites[i].ore = 6 + Math.floor(rnd() * 14);
  const hazardSpots = [1, 2, 3, 4, 5, 6, 7, 8].sort(() => rnd() - 0.5).slice(0, 3);
  const hazards = ['pirate snare', 'minefield', 'radiation bloom'];
  hazardSpots.forEach((i, k) => { sites[i].hazard = hazards[k]; });
  // The mirage: one relic site whose first scan lies — it reports a relic AND
  // hides that the "relic" is a snare. The log flags it only after a second scan.
  const mirage = relicSpots[Math.floor(rnd() * relicSpots.length)];
  sites[mirage].mirage = true;
  sites[mirage].hazard = 'pirate snare';
  // Home dock: site 0, no payload.
  sites[0].ore = 0;
  return {
    star: { x: cx, y: cy, r: 46, name: 'Veyl', note: 'dying star — flares soon' },
    sites, mirageId: mirage,
    // Gravity wells: the star pulls hard, planets pull a little (slingshot fuel).
    wells: [{ x: cx, y: cy, mass: 26000, r: 46 },
      ...sites.filter((s) => s.kind === 'planet').map((s) => ({ x: s.x, y: s.y, mass: 2600, r: s.r }))],
  };
}

// A gravity lane: a faint arc between two neighbouring sites, drawn as a route hint.
export function lanes(map) {
  const out = [];
  for (let i = 0; i < map.sites.length; i++) {
    const a = map.sites[i], b = map.sites[(i + 1) % map.sites.length];
    out.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y });
  }
  return out;
}
