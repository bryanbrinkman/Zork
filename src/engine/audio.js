// Fully synthesised audio (Web Audio): ambience beds, footsteps and effects. No sample files.
import { store } from './store.js';
import { ZZFX } from 'zzfx';
// ZzFX parameter sets (volume, randomness, frequency, attack, sustain, release, shape, ...)
const ZZ = { pickup: [0.9, 0.02, 620, 0.005, 0.03, 0.16, 0, 1.6, 0, 0, 240, 0.05, 0, 0, 0, 0, 0, 0.7, 0.02], click: [0.7, 0, 1500, 0, 0.004, 0.02, 3, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.6, 0], ui: [0.4, 0, 880, 0.002, 0.01, 0.06, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.8, 0] };
export class Audio {
  constructor() { this.music = store.get('gue-music') !== '0'; this.ctx = null; this.muted = store.get('gue-mute') === '1'; this.beds = {}; this.amb = null; this._t = 0; this._next = {}; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9; this.master.connect(c.destination);
    this.dry = c.createGain(); this.dry.connect(this.master);
    this.rev = c.createConvolver(); this.rev.buffer = this._impulse(3.2, 2.4); this.revGain = c.createGain(); this.revGain.gain.value = 0.0; this.rev.connect(this.revGain); this.revGain.connect(this.master);
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.5 + last * 3.5 * 0.5; }
    this.noise = n;
    // --- beds ---
    this.beds.wind = this._bed((out) => { const s = this._noiseSrc(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.5; const g = c.createGain(); g.gain.value = 0.5; s.connect(f); f.connect(g); g.connect(out); this._lfo(f.frequency, 0.07, 190); this._lfo(g.gain, 0.11, 0.22);
      const s2 = this._noiseSrc(), f2 = c.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 3800; const g2 = c.createGain(); g2.gain.value = 0.05; s2.connect(f2); f2.connect(g2); g2.connect(out); this._lfo(g2.gain, 0.16, 0.04); });
    this.beds.house = this._bed((out) => { const s = this._noiseSrc(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 190; const g = c.createGain(); g.gain.value = 0.55; s.connect(f); f.connect(g); g.connect(out); this._lfo(g.gain, 0.09, 0.25); });
    this.beds.cave = this._bed((out) => { for (const [fr, v] of [[46, 0.22], [69.3, 0.1], [92.6, 0.05]]) { const o = c.createOscillator(); o.frequency.value = fr; const g = c.createGain(); g.gain.value = v; o.connect(g); g.connect(out); o.start(); this._lfo(g.gain, 0.05 + fr * 0.0006, v * 0.6); }
      const s = this._noiseSrc(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 240; f.Q.value = 2.5; const g = c.createGain(); g.gain.value = 0.16; s.connect(f); f.connect(g); g.connect(out); this._lfo(f.frequency, 0.04, 90); });
  }
  _impulse(sec, decay) { const c = this.ctx, len = c.sampleRate * sec, b = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); } return b; }
  _noiseSrc() { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.loopStart = Math.random() * 2; s.start(0, Math.random() * 3); return s; }
  _lfo(param, rate, depth) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); }
  _bed(build) { const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.dry); build(g); return g; }
  setMuted(m) { this.muted = m; store.set('gue-mute', m ? '1' : '0'); if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05); }
  setAmbience(kind) {
    this.amb = kind; if (!this.ctx) return; const t = this.ctx.currentTime;
    const lv = { forest: { wind: 0.5, house: 0, cave: 0 }, house: { wind: 0.05, house: 0.5, cave: 0 }, cave: { wind: 0, house: 0.1, cave: 0.7 } }[kind];
    for (const k in this.beds) this.beds[k].gain.setTargetAtTime(lv[k], t, 0.6);
    this.revGain.gain.setTargetAtTime(kind === 'cave' ? 0.75 : kind === 'house' ? 0.12 : 0.03, t, 0.4);
  }
  _zz(name, vol = 0.5, rev = 0.4) {
    if (!this.ctx) return; this._zzBuf = this._zzBuf || {};
    try { if (!this._zzBuf[name]) { const s = ZZFX.buildSamples(...ZZ[name]), b = this.ctx.createBuffer(1, s.length, ZZFX.sampleRate); b.getChannelData(0).set(s); this._zzBuf[name] = b; }
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = this._zzBuf[name]; src.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = vol; src.connect(g); g.connect(this.dry); if (rev) { const r = this.ctx.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.rev); } src.start(); } catch { /* ignore */ }
  }
  _out() { return this.dry; }
  _env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _burst({ type = 'bandpass', freq = 800, q = 1, a = 0.004, d = 0.1, vol = 0.3, delay = 0, sweep = 0, rev = 0.5 }) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(30, freq + sweep), t + a + d); f.Q.value = q;
    const g = c.createGain(); this._env(g, t, a, d, vol); s.connect(f); f.connect(g); g.connect(this.dry); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.rev); }
    s.start(t, Math.random() * 3, a + d + 0.05);
  }
  _tone({ type = 'sine', freq = 440, to = 0, a = 0.005, d = 0.2, vol = 0.2, delay = 0, rev = 0.5, lp = 0 }) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d);
    const g = c.createGain(); this._env(g, t, a, d, vol); let n = o; if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); n = f; }
    n.connect(g); g.connect(this.dry); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.rev); } o.start(t); o.stop(t + a + d + 0.05);
  }
  step(surface, run) {
    const v = run ? 1.25 : 1, j = 0.85 + Math.random() * 0.3;
    if (surface === 'grass') { this._burst({ type: 'highpass', freq: 2600 * j, d: 0.13, vol: 0.07 * v, rev: 0.1 }); this._burst({ type: 'lowpass', freq: 240, d: 0.07, vol: 0.14 * v, rev: 0.1 }); }
    else if (surface === 'dirt') { this._burst({ type: 'bandpass', freq: 900 * j, q: 0.7, d: 0.09, vol: 0.11 * v, rev: 0.1 }); this._burst({ type: 'lowpass', freq: 200, d: 0.06, vol: 0.2 * v, rev: 0.1 }); }
    else if (surface === 'wood') { this._tone({ freq: 95 * j, to: 60, d: 0.11, vol: 0.3 * v, rev: 0.4 }); this._burst({ type: 'bandpass', freq: 1400 * j, q: 2, d: 0.03, vol: 0.09 * v }); if (Math.random() < 0.12) this.creak(0.05); }
    else if (surface === 'rug') { this._burst({ type: 'lowpass', freq: 300, d: 0.09, vol: 0.14 * v, rev: 0.2 }); }
    else { this._burst({ type: 'bandpass', freq: 1900 * j, q: 1.6, d: 0.045, vol: 0.14 * v, rev: 0.9 }); this._tone({ freq: 130 * j, to: 80, d: 0.06, vol: 0.14 * v, rev: 0.8 }); }
  }
  creak(vol = 0.12) { const f = 180 + Math.random() * 160; this._tone({ type: 'sawtooth', freq: f, to: f * (1.3 + Math.random() * 0.5), a: 0.05, d: 0.35, vol, lp: 1400, rev: 0.6 }); }
  ui() { this._zz('ui', 0.25, 0); }
  pickup() { this._burst({ freq: 1800, q: 0.8, d: 0.08, vol: 0.1 }); this._zz('pickup', 0.32); }
  click() { this._burst({ type: 'highpass', freq: 3000, d: 0.02, vol: 0.16 }); this._zz('click', 0.4, 0.2); }
  metal() { for (const [f, v] of [[412, 0.14], [1033, 0.08], [1719, 0.05], [2590, 0.03]]) this._tone({ freq: f, d: 0.7, vol: v, rev: 0.6 }); this.creak(0.14); }
  window() { this._burst({ type: 'bandpass', freq: 500, q: 3, a: 0.05, d: 0.6, vol: 0.25, sweep: 500 }); this.creak(0.16); this._tone({ freq: 90, to: 55, d: 0.2, vol: 0.4, delay: 0.6 }); }
  drag() { this._burst({ type: 'lowpass', freq: 700, a: 0.2, d: 0.9, vol: 0.3, rev: 0.3 }); }
  hatch() { this.creak(0.22); this._tone({ type: 'sawtooth', freq: 120, to: 210, a: 0.1, d: 0.7, vol: 0.15, lp: 900 }); this._tone({ freq: 70, to: 40, d: 0.35, vol: 0.6, delay: 0.85, rev: 0.8 }); this._burst({ type: 'lowpass', freq: 400, d: 0.25, vol: 0.4, delay: 0.85 }); }
  swing() { this._burst({ type: 'bandpass', freq: 500, q: 1.2, a: 0.05, d: 0.2, vol: 0.3, sweep: 2400 }); }
  clang() { for (const [f, v] of [[620, 0.2], [1370, 0.14], [2210, 0.1], [3480, 0.06]]) this._tone({ type: 'triangle', freq: f * (0.97 + Math.random() * 0.06), d: 0.5, vol: v, rev: 0.9 }); this._burst({ type: 'highpass', freq: 2500, d: 0.05, vol: 0.3 }); }
  hit() { this._tone({ freq: 140, to: 50, d: 0.2, vol: 0.6, rev: 0.6 }); this._burst({ type: 'lowpass', freq: 900, d: 0.12, vol: 0.4 }); }
  growl(vol = 0.3) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(); o.type = 'sawtooth'; const base = 52 + Math.random() * 16; o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.5, t + 0.35); o.frequency.linearRampToValueAtTime(base * 0.8, t + 1.1);
    const am = c.createOscillator(); am.frequency.value = 27; const ag = c.createGain(); ag.gain.value = 0.5; const g = c.createGain(); g.gain.value = 0.5; am.connect(ag); ag.connect(g.gain);
    const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 520; f1.Q.value = 3; const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 260;
    const e = c.createGain(); this._env(e, t, 0.12, 1.0, vol); o.connect(g); g.connect(f1); g.connect(f2); f1.connect(e); f2.connect(e); e.connect(this.dry); const r = c.createGain(); r.gain.value = 0.8; e.connect(r); r.connect(this.rev); o.start(t); am.start(t); o.stop(t + 1.3); am.stop(t + 1.3); }
  clock() { for (let i = 0; i < 5; i++) this._burst({ type: 'bandpass', freq: i % 2 ? 2100 : 1700, q: 6, d: 0.03, vol: 0.2, delay: i * 0.5, rev: 0.5 }); for (const [f, v] of [[392, 0.16], [786, 0.07], [1180, 0.04]]) this._tone({ freq: f, d: 2.4, vol: v, delay: 2.6, rev: 1 }); }
  caw() { for (let i = 0; i < 3; i++) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + i * 0.34, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(380, t + 0.22); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 2.2; this._env(g, t, 0.02, 0.22, 0.05); o.connect(f); f.connect(g); g.connect(this.dry); const r = c.createGain(); r.gain.value = 0.5; g.connect(r); r.connect(this.rev); o.start(t); o.stop(t + 0.3); this._burst({ type: 'bandpass', freq: 1900, q: 1.5, d: 0.2, vol: 0.03, delay: i * 0.34 }); } }
  flutter() { for (let i = 0; i < 14; i++) this._burst({ type: 'bandpass', freq: 900 + Math.random() * 700, q: 0.8, a: 0.01, d: 0.05, vol: 0.09 * (1 - i / 16), delay: i * 0.07 + Math.random() * 0.02, rev: 0.2 }); }
  drip() { const f = 900 + Math.random() * 900; this._tone({ freq: f, to: f * 1.9, a: 0.002, d: 0.06, vol: 0.07, rev: 1.6 }); }
  bird() { const b = 2400 + Math.random() * 1800, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) this._tone({ freq: b * (1 + Math.random() * 0.15), to: b * (0.75 + Math.random() * 0.5), a: 0.01, d: 0.07 + Math.random() * 0.06, vol: 0.022, delay: i * (0.11 + Math.random() * 0.05), rev: 0.3 }); }
  chime() { [392, 523.3, 659.3, 784].forEach((f, i) => this._tone({ type: 'triangle', freq: f, d: 1.6, vol: 0.09, delay: i * 0.16, rev: 0.9 })); }
  setMusic(on) { this.music = on; store.set('gue-music', on ? '1' : '0'); }
  /** One slow, soft note. The score is a handful of these drifting over a modal scale, different per place. */
  _pad(freq, vol, dur) {
    const c = this.ctx, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(2400, freq * 3.2); f.Q.value = 0.4;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    for (const [det, type] of [[-5, 'sawtooth'], [6, 'triangle']]) { const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = det; o.connect(f); o.start(t); o.stop(t + dur + 0.1); }
    f.connect(g); g.connect(this.dry); const r = c.createGain(); r.gain.value = 1.4; g.connect(r); r.connect(this.rev);
  }
  _score() {
    const M = { forest: { root: 146.83, scale: [0, 2, 3, 7, 9, 12, 14, 15], vol: 0.03, gap: [5, 10] }, house: { root: 130.81, scale: [0, 3, 5, 7, 10, 12, 15], vol: 0.026, gap: [8, 15] }, cave: { root: 98, scale: [0, 1, 5, 7, 8, 12], vol: 0.03, gap: [9, 18] } }[this.amb]; if (!M) return 6;
    const n = Math.random() < 0.55 ? 2 : 1, i = Math.floor(Math.random() * M.scale.length);
    for (let k = 0; k < n; k++) { const deg = M.scale[(i + k * 2) % M.scale.length] + (Math.random() < 0.3 ? 12 : 0); this._pad(M.root * Math.pow(2, deg / 12), M.vol, 7 + Math.random() * 5); }
    return M.gap[0] + Math.random() * (M.gap[1] - M.gap[0]);
  }
  /** Random ambient one-shots. */
  tick(dt) {
    if (!this.ctx) return; this._t += dt;
    const due = (k, min, max) => { if (this._next[k] === undefined) this._next[k] = this._t + min * Math.random(); if (this._t > this._next[k]) { this._next[k] = this._t + min + Math.random() * (max - min); return true; } return false; };
    if (this.music) { if (this._nextPad === undefined) this._nextPad = this._t + 3; if (this._t > this._nextPad) this._nextPad = this._t + this._score(); }
    if (this.amb === 'forest') { if (due('bird', 2.5, 9)) this.bird(); }
    else if (this.amb === 'house') { if (due('creak', 9, 26)) this.creak(0.05); }
    else if (this.amb === 'cave') { if (due('drip', 0.8, 4.5)) this.drip(); }
  }
}
