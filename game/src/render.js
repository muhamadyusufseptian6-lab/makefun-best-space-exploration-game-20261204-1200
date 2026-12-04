// render.js — everything the player sees: starfield, star, lanes, sites, ship,
// HUD (fuel / ore / data / hull / relics / flare clock), discovery log, scan
// readout, help overlay, and the end-of-run screen. One canvas, no assets.
import { flareClock, flareDanger, runScore, runRank } from './resources.js';
import { siteLabel } from './scan.js';

const W = 1280, H = 720;

function starfield(ctx, stars) {
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, W, H);
  for (const s of stars) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = s.c;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, star, t) {
  const pulse = 1 + Math.sin(t * 1.4) * 0.04;
  const g = ctx.createRadialGradient(star.x, star.y, 4, star.x, star.y, star.r * 3.2);
  g.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  g.addColorStop(0.35, 'rgba(255, 150, 60, 0.35)');
  g.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(star.x, star.y, star.r * 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd682';
  ctx.beginPath(); ctx.arc(star.x, star.y, star.r * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(star.x, star.y, star.r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
  ctx.fillText('VEYL — DYING STAR', star.x, star.y + star.r + 18);
}

function siteColor(site) {
  if (site.kind === 'planet') return site.name === 'The Drowned Bell' ? '#5fb7d9' : '#d9c9a8';
  if (site.kind === 'station') return '#e8b34a';
  if (site.kind === 'beacon') return '#f2e14c';
  return '#b9a7e8';
}

function drawSites(ctx, map, ship) {
  // Gravity lanes between neighbours.
  ctx.strokeStyle = 'rgba(120, 160, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < map.sites.length; i++) {
    const a = map.sites[i], b = map.sites[(i + 1) % map.sites.length];
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (const s of map.sites) {
    const c = siteColor(s);
    ctx.fillStyle = c;
    ctx.globalAlpha = s.scanned === 0 ? 0.55 : 1;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = s.visited ? '#7dffa8' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = s.visited ? 2.5 : 1.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 4, 0, Math.PI * 2); ctx.stroke();
    // Scan ring while in range.
    const d = Math.hypot(ship.x - s.x, ship.y - s.y);
    if (s.id !== 0 && d < 190) {
      ctx.strokeStyle = 'rgba(125, 255, 168, 0.8)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 12, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#e8ecff';
    ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText(s.name.toUpperCase(), s.x, s.y - s.r - 16);
    ctx.font = '11px monospace';
    ctx.fillStyle = s.scanned === 2 && s.mirage ? '#ff7d7d' : '#9fb2ff';
    ctx.fillText(siteLabel(s), s.x, s.y - s.r - 2);
    if (s.relic && s.scanned === 2 && !s.mirage && !s.collected) {
      ctx.fillStyle = '#ffd24a';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('◆ RELIC HERE', s.x, s.y + s.r + 18);
    }
  }
}

function drawShip(ctx, ship) {
  // Exhaust trail.
  for (let i = 0; i < ship.trail.length; i++) {
    const p = ship.trail[i];
    ctx.globalAlpha = (i / ship.trail.length) * 0.5;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Skiff silhouette: dart with twin pods, nose in the direction of travel.
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = '#f2f5ff';
  ctx.beginPath();
  ctx.moveTo(0, -14); ctx.lineTo(9, 10); ctx.lineTo(3, 6); ctx.lineTo(-3, 6); ctx.lineTo(-9, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b34a';
  ctx.fillRect(-2, -6, 4, 8);
  if (ship.thrusting) {
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(0, 20); ctx.lineTo(4, 8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#e8ecff';
  ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
  ctx.fillText('LARK', ship.x, ship.y + 26);
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#e8ecff';
  ctx.font = 'bold 12px monospace'; ctx.textAlign = 'left';
  ctx.fillText(`${label} ${value}`, x, y - 5);
}

function drawHud(ctx, res, map) {
  // Top bar.
  ctx.fillStyle = 'rgba(6, 10, 26, 0.82)';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = '#ffd24a';
  ctx.font = 'bold 20px monospace'; ctx.textAlign = 'left';
  ctx.fillText('GRAVEYARD ORBIT', 16, 26);
  ctx.fillStyle = '#9fb2ff';
  ctx.font = '12px monospace';
  ctx.fillText('SKIFF LARK · PILOT ROOK · VEYL GRAVEYARD', 16, 46);
  bar(ctx, 330, 30, 130, 12, res.fuel / 100, '#ffb347', 'FUEL', `${Math.round(res.fuel)}%`);
  bar(ctx, 480, 30, 130, 12, res.hull / 100, '#7dffa8', 'HULL', `${Math.round(res.hull)}%`);
  ctx.fillStyle = '#e8ecff'; ctx.font = 'bold 14px monospace';
  ctx.fillText(`ORE ${res.ore}`, 640, 26);
  ctx.fillText(`DATA ${res.data}`, 640, 46);
  ctx.fillText(`RELICS ${res.relics}/6`, 760, 26);
  ctx.fillText(`DOCKS ${res.docked}`, 760, 46);
  // Flare clock: the named deadline, red when close.
  ctx.fillStyle = flareDanger(res) ? '#ff5d5d' : '#ffd24a';
  ctx.font = 'bold 22px monospace'; ctx.textAlign = 'right';
  ctx.fillText(`FLARE IN ${flareClock(res)}`, W - 16, 30);
  ctx.fillStyle = '#9fb2ff'; ctx.font = '11px monospace';
  ctx.fillText(flareDanger(res) ? 'FLARE IMMINENT — GET HOME' : 'DOCK HOME WITH 6 RELICS', W - 16, 50);
  ctx.textAlign = 'left';
  // Destination marker: nearest uncollected relic site, when known.
  const known = map.sites.filter((s) => s.scanned === 2 && s.relic && !s.collected && !s.mirage);
  if (known.length > 0) {
    ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 12px monospace';
    ctx.fillText(`◈ NEXT RELIC: ${known[0].name.toUpperCase()}`, 16, 84);
  }
}

function drawLog(ctx, log) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.82)';
  ctx.fillRect(0, H - 158, 470, 158);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.strokeRect(0.5, H - 157.5, 470, 157);
  ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 12px monospace';
  ctx.fillText('— SHIP LOG —', 14, H - 136);
  ctx.font = '12px monospace';
  const rows = log.slice(-6);
  rows.forEach((row, i) => {
    ctx.fillStyle = row.text.includes('LIED') || row.text.includes('SNARE') ? '#ff8d8d' : '#c9d4ff';
    const line = `${row.t}  ${row.text}`;
    ctx.fillText(line.length > 56 ? line.slice(0, 55) + '…' : line, 14, H - 114 + i * 20);
  });
  if (rows.length === 0) {
    ctx.fillStyle = '#8a96c9';
    ctx.fillText('T+00:00  No finds yet. Fly close and press E to scan.', 14, H - 114);
  }
}

function drawScanHint(ctx, site) {
  if (!site) return;
  ctx.fillStyle = 'rgba(6, 10, 26, 0.9)';
  ctx.fillRect(W - 330, H - 158, 330, 158);
  ctx.strokeStyle = 'rgba(125, 255, 168, 0.5)';
  ctx.strokeRect(W - 329.5, H - 157.5, 330, 157);
  ctx.fillStyle = '#7dffa8'; ctx.font = 'bold 12px monospace';
  ctx.fillText(`IN RANGE: ${site.name.toUpperCase()}`, W - 316, H - 136);
  ctx.fillStyle = '#c9d4ff'; ctx.font = '12px monospace';
  ctx.fillText(site.note, W - 316, H - 114);
  ctx.fillText(`Known: ${siteLabel(site)}`, W - 316, H - 92);
  ctx.fillStyle = '#ffd24a';
  ctx.fillText('E — SCAN (2 fuel) · dock slow & close', W - 316, H - 70);
  ctx.fillStyle = '#8a96c9';
  ctx.fillText('First scan tells half the truth.', W - 316, H - 48);
  ctx.fillText('Second scan tells all. One chart lies.', W - 316, H - 28);
}

function drawControls(ctx) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.7)';
  ctx.fillRect(480, H - 40, 470, 40);
  ctx.fillStyle = '#9fb2ff'; ctx.font = '12px monospace'; ctx.textAlign = 'center';
  ctx.fillText('WASD / ARROWS thrust · E scan · CLICK a site to fly toward it · H help · R restart', 715, H - 15);
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(3, 4, 12, 0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'center';
  ctx.fillText('GRAVEYARD ORBIT', W / 2, 110);
  ctx.fillStyle = '#e8ecff'; ctx.font = 'bold 17px monospace';
  ctx.fillText('9 derelicts · 6 relics · 1 lying chart', W / 2, 146);
  ctx.font = '15px monospace'; ctx.textAlign = 'left';
  const lines = [
    'You are Rook, pilot of the salvage skiff LARK, picking the Veyl Graveyard clean',
    'before the dying star flares. Bring 6 relics home to Kestrel\'s Rest.',
    '',
    'FLY: WASD or arrow keys to thrust — thrust burns FUEL. Slingshot past a planet',
    'and its gravity throws you onward for free. That is the whole trick: fuel or time.',
    '',
    'SCAN: fly within range and press E (2 fuel). The first scan tells HALF the truth —',
    'ore or hazard, never both. Scan twice for the whole truth.',
    '',
    'THE LIE: one site\'s first scan promises a relic that is really a pirate snare.',
    'Dock it and the hull pays. The log catches the lie on the second scan.',
    '',
    'DOCK: drift in slow and close. Collect ore and relics. Hull 0 or flare 0:00 ends the run.',
    '',
    'CLICK any site to set an autopilot heading. Press H to close this. Press ENTER to fly.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 250, 190 + i * 26));
  ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
  ctx.fillText('— PRESS ENTER TO FLY —', W / 2, 640);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, res, map) {
  ctx.fillStyle = 'rgba(3, 4, 12, 0.9)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'center';
  const title = res.overReason === 'flare' ? 'THE FLARE TOOK THE SKY'
    : res.overReason === 'hull' ? 'LARK IS A DRIFTING HULK'
    : res.relics >= 6 ? 'ALL SIX RELICS HOME' : 'RUN OVER';
  ctx.fillText(title, W / 2, 130);
  ctx.fillStyle = '#e8ecff'; ctx.font = 'bold 20px monospace';
  ctx.fillText(`RANK: ${runRank(res)}`, W / 2, 175);
  ctx.font = '16px monospace'; ctx.textAlign = 'left';
  const lines = [
    `Relics secured: ${res.relics} / 6`,
    `Ore aboard: ${res.ore}`,
    `Data logged: ${res.data}`,
    `Sites docked: ${res.docked} · Scans: ${res.scanned} · Slingshots: ${res.slingshots}`,
    `Fuel left: ${Math.round(res.fuel)}% · Hull left: ${Math.round(res.hull)}%`,
    `Score: ${runScore(res)}`,
    '',
    res.relics >= 6
      ? 'Rook brings the graveyard home. Veyl can flare now — the LARK is already gone.'
      : 'The graveyard keeps its relics. Fly again — the chart remembers what you learned.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 430, 230 + i * 30));
  ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
  ctx.fillText('— PRESS R TO FLY AGAIN —', W / 2, 640);
  ctx.textAlign = 'left';
}

export function render(ctx, state) {
  const { map, ship, res, log, stars, t, mode, scannable } = state;
  starfield(ctx, stars);
  if (mode === 'help') { drawStar(ctx, map.star, t); drawSites(ctx, map, ship); drawHelp(ctx); return; }
  drawStar(ctx, map.star, t);
  drawSites(ctx, map, ship);
  drawShip(ctx, ship);
  drawHud(ctx, res, map);
  drawLog(ctx, log);
  drawScanHint(ctx, scannable);
  drawControls(ctx);
  if (state.banner) {
    ctx.fillStyle = 'rgba(6, 10, 26, 0.9)';
    ctx.fillRect(W / 2 - 320, 84, 640, 44);
    ctx.strokeStyle = '#ffd24a'; ctx.strokeRect(W / 2 - 320, 84, 640, 44);
    ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    ctx.fillText(state.banner, W / 2, 112);
    ctx.textAlign = 'left';
  }
  if (mode === 'over') drawEnd(ctx, res, map);
}
