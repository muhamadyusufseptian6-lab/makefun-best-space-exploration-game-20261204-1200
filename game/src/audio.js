// audio.js — sound with no assets: short WebAudio blips, created on first user
// gesture (browsers block audio before that). Silent when audio is unavailable.
let ctx = null;

export function ensureAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch { ctx = null; }
}

function blip(freq, dur, type, gain) {
  if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  } catch { /* sound is garnish; never break the game */ }
}

export const sfx = {
  scan() { blip(880, 0.12, 'sine', 0.08); blip(1320, 0.1, 'sine', 0.05); },
  dock() { blip(523, 0.15, 'triangle', 0.1); blip(784, 0.2, 'triangle', 0.08); },
  relic() { blip(659, 0.12, 'sine', 0.1); blip(988, 0.12, 'sine', 0.1); blip(1319, 0.25, 'sine', 0.08); },
  snare() { blip(180, 0.4, 'sawtooth', 0.12); blip(120, 0.5, 'sawtooth', 0.1); },
  slingshot() { blip(440, 0.3, 'sine', 0.06); },
  flare() { blip(220, 0.6, 'square', 0.08); },
};
