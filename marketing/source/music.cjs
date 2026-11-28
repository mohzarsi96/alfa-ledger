// Original soundtrack for the Glass Optimiser video, synthesised from scratch (no samples): node music.cjs out.wav
// A minor, 120 BPM; beat grid starts at 0.4 s so the drop lands on the title reveal (10.4 s).
const fs = require('fs');
const SR = 44100, DUR = 56, N = SR * DUR;
const L = new Float32Array(N), R = new Float32Array(N);
const BPM = 120, BEAT = 60 / BPM, T0 = 0.4, BAR = 4 * BEAT;
const SC = [10.4, 15.6, 24.4, 33.4, 40.6, 47];        // scene changes
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
const add = (i, l, r) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } };

// chords per bar: Am  F  C  G   (root midi, chord tones)
const CH = [[45, [57, 60, 64, 69]], [41, [57, 60, 65, 69]], [48, [55, 60, 64, 67]], [43, [55, 59, 62, 67]]];
const barOf = t => Math.floor((t - T0) / BAR), chordAt = t => CH[((barOf(t) % 4) + 4) % 4];
// how loud each part is over time
const env = (t, pts) => { for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + (vb - va) * (t - a) / (b - a); } return pts[pts.length - 1][1]; };
const DRUMS = t => (t >= 10.4 && t < 46.9) ? 1 : 0;
const padLvl = t => env(t, [[0, 0], [1.5, .5], [10.2, .55], [10.4, .35], [46.9, .35], [47.2, .6], [54, .6], [56, 0]]);
const arpLvl = t => env(t, [[0, 0], [4.6, 0], [6, .25], [10.4, .35], [24.4, .3], [33.4, .4], [46.9, .45], [53, .35], [55.5, 0]]);
const bassLvl = t => env(t, [[0, 0], [4.6, 0], [5.2, .35], [10.3, .45], [10.4, .7], [46.9, .7], [47, 0]]);

// sidechain: duck the pad and bass after each kick
const duck = new Float32Array(N).fill(1);

// kick: 4 on the floor in the groove
function kick(t0, g = 1) { const i0 = Math.round(t0 * SR); let ph = 0;
  for (let k = 0; k < SR * 0.45; k++) { const t = k / SR, f = 45 + 110 * Math.exp(-t * 28); ph += 2 * Math.PI * f / SR;
    const v = Math.sin(ph) * Math.exp(-t * 7) * g * 0.9 + (k < 120 ? rnd() * 0.25 * (1 - k / 120) * g : 0); add(i0 + k, v, v);
    const d = 1 - 0.7 * Math.exp(-t * 9); if (i0 + k < N) duck[i0 + k] = Math.min(duck[i0 + k], d); } }
function clap(t0, g = 1) { const i0 = Math.round(t0 * SR); let lp = 0, hp = 0, prev = 0;
  for (let k = 0; k < SR * 0.25; k++) { const t = k / SR, n = rnd(); lp += 0.35 * (n - lp); hp = lp - prev; prev = lp;
    const e = (t < 0.03 ? (Math.floor(t / 0.01) % 2 ? 0.6 : 1) : 1) * Math.exp(-t * 18);
    add(i0 + k, hp * e * 0.55 * g + Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 30) * 0.15 * g, hp * e * 0.5 * g); } }
function hat(t0, g = 1, open = false) { const i0 = Math.round(t0 * SR); let prev = 0, hp = 0, pn = 0;
  for (let k = 0; k < SR * (open ? 0.25 : 0.06); k++) { const t = k / SR, n = rnd(); hp = 0.9 * (hp + n - pn); pn = n;
    const v = hp * Math.exp(-t * (open ? 12 : 70)) * 0.12 * g; add(i0 + k, v * 0.8, v); } }
function crash(t0, g = 1) { const i0 = Math.round(t0 * SR); let hp = 0, pn = 0;
  for (let k = 0; k < SR * 2.5; k++) { const t = k / SR, n = rnd(); hp = 0.85 * (hp + n - pn); pn = n;
    const v = hp * Math.exp(-t * 1.6) * 0.16 * g; add(i0 + k, v, v * 0.9); } }
// impact: low boom + noise burst
function impact(t0, g = 1) { const i0 = Math.round(t0 * SR); let ph = 0, lp = 0;
  for (let k = 0; k < SR * 2; k++) { const t = k / SR, f = 32 + 60 * Math.exp(-t * 6); ph += 2 * Math.PI * f / SR; lp += 0.05 * (rnd() - lp);
    const v = (Math.sin(ph) * Math.exp(-t * 2.2) * 0.8 + lp * Math.exp(-t * 3) * 1.2) * g; add(i0 + k, v, v); } }
// riser: filtered noise sweeping up into t1
function riser(t0, t1, g = 1) { const i0 = Math.round(t0 * SR), n = Math.round((t1 - t0) * SR); let lp = 0, lp2 = 0;
  for (let k = 0; k < n; k++) { const x = k / n, a = 0.01 + 0.5 * x * x; lp += a * (rnd() - lp); lp2 += a * (lp - lp2);
    const v = (lp - lp2) * x * x * 1.6 * g; add(i0 + k, v * (0.6 + 0.4 * Math.sin(x * 20)), v * (0.6 - 0.4 * Math.sin(x * 20))); } }
// whoosh for a scene change (short down-sweep)
function whoosh(t0, g = 1) { const i0 = Math.round(t0 * SR) - Math.round(0.35 * SR), n = Math.round(0.9 * SR); let lp = 0, lp2 = 0;
  for (let k = 0; k < n; k++) { const x = k / n, a = 0.02 + 0.3 * Math.sin(Math.PI * x); lp += a * (rnd() - lp); lp2 += a * (lp - lp2);
    const v = (lp - lp2) * Math.sin(Math.PI * x) * 0.9 * g; add(i0 + k, v * (1 - x), v * x); } }

// pluck (arp / bell): sine + soft square, exp decay; stereo by pitch
function pluck(t0, m, g, dec = 7) { const i0 = Math.round(t0 * SR), f = mtof(m), pan = 0.5 + 0.35 * Math.sin(m);
  for (let k = 0; k < SR * 0.6; k++) { const t = k / SR, p = 2 * Math.PI * f * t;
    const v = (Math.sin(p) * 0.7 + Math.tanh(Math.sin(p) * 3) * 0.18 + Math.sin(2 * p) * 0.12 * Math.exp(-t * 20)) * Math.exp(-t * dec) * g * Math.min(1, k / 40);
    add(i0 + k, v * (1 - pan) * 1.4, v * pan * 1.4); } }

// --- arrangement ---
const beats = []; for (let t = T0; t < DUR; t += BEAT / 4) beats.push(t);
for (const t of beats) {
  const step = Math.round((t - T0) / (BEAT / 4)), inBar = step % 16;
  if (DRUMS(t)) {
    if (inBar % 4 === 0) kick(t, 1);
    if (inBar === 4 || inBar === 12) clap(t, 0.9);
    if (inBar % 2 === 1) hat(t, inBar % 4 === 2 ? 1 : 0.8, inBar % 4 === 2);
    else if (t > 24.4) hat(t, 0.45);
  } else if (t >= 7 && t < 10.4 && inBar % 2 === 0) hat(t, 0.25 + 0.5 * (t - 7) / 3.4);   // ticking build-up
  // arpeggio: 16ths over the chord, pattern up-down
  const lv = arpLvl(t);
  if (lv > 0.01) { const tones = chordAt(t)[1], pat = [0, 1, 2, 3, 2, 1, 2, 3], m = tones[pat[inBar % 8]] + (inBar >= 8 && t > 33.4 ? 12 : 0);
    if (t < 10.4 ? inBar % 2 === 0 : true) { pluck(t, m, lv * 0.22); pluck(t + BEAT * 0.75, m + 12, lv * 0.07); } }   // + dotted-8th echo
}
// intro bell motif under the logo
[[0.4, 76], [0.9, 72], [1.4, 69], [2.4, 74], [2.9, 72], [3.4, 71], [3.9, 69]].forEach(([t, m]) => pluck(t, m, 0.18, 2.6));
// outro motif
[[47.0, 81], [47.5, 76], [48.0, 72], [49.0, 79], [49.5, 76], [50.0, 74], [51.0, 76], [51.5, 72], [52.0, 69]].forEach(([t, m]) => pluck(t, m, 0.16, 2.2));

// bass: 8ths on the chord root, octave bounce in the groove
for (let t = T0; t < 47; t += BEAT / 2) {
  const lv = bassLvl(t); if (lv < 0.01) continue;
  const step = Math.round((t - T0) / (BEAT / 2)), root = chordAt(t)[0], m = root - 12 + (DRUMS(t) && step % 2 ? 12 : 0), f = mtof(m);
  const i0 = Math.round(t * SR), len = Math.round(BEAT / 2 * SR * 0.92); let lp = 0, ph = 0;
  for (let k = 0; k < len; k++) { ph += f / SR; const saw = 2 * (ph % 1) - 1, cut = 0.04 + 0.12 * Math.exp(-k / SR * 18);
    lp += cut * (saw - lp); const v = (lp * 0.8 + Math.sin(2 * Math.PI * ph) * 0.5) * lv * 0.5 * Math.min(1, k / 60) * Math.min(1, (len - k) / 200); add(i0 + k, v, v); }
}
// pad: detuned saws through a slow low-pass, chord per bar, ducked by the kick
{ let lpL = 0, lpR = 0; const ph = new Float64Array(16);
  for (let i = 0; i < N; i++) { const t = i / SR, lv = padLvl(t); if (lv < 0.001) { continue; }
    const tones = chordAt(Math.max(t, T0))[1]; let sl = 0, sr = 0;
    for (let v = 0; v < 4; v++) for (let d = 0; d < 2; d++) { const j = v * 2 + d, f = mtof(tones[v] - 12) * (d ? 1.006 : 0.994); ph[j] = (ph[j] + f / SR) % 1; const s = 2 * ph[j] - 1; if (d) sr += s; else sl += s; }
    const cut = 0.02 + 0.05 * (0.5 + 0.5 * Math.sin(t * 0.7)) + (t > 10.4 && t < 47 ? 0.03 : 0);
    lpL += cut * (sl - lpL); lpR += cut * (sr - lpR);
    const dk = DRUMS(t) ? duck[i] : 1; L[i] += lpL * lv * 0.09 * dk; R[i] += lpR * lv * 0.09 * dk; } }

// transitions
riser(7.4, 10.4, 1); impact(10.4, 1); crash(10.4, 1);
riser(45.4, 47, 0.7); impact(47, 0.8);
SC.slice(1, 5).forEach(t => { whoosh(t, 0.8); crash(t, 0.5); });
whoosh(4.6, 0.6);

// simple stereo delay-ish room on everything (short), then soft clip, normalise, fades
{ const d1 = Math.round(0.023 * SR), d2 = Math.round(0.031 * SR);
  for (let i = N - 1; i >= d2; i--) { L[i] += R[i - d1] * 0.12; R[i] += L[i - d2] * 0.12; } }
let peak = 0; for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 1.2); R[i] = Math.tanh(R[i] * 1.2); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const g = 0.89 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.05) * Math.min(1, (DUR - t) / 1.5);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g * f)) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g * f)) * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2] || 'music.wav', buf);
console.log('peak', peak.toFixed(2), 'written');
