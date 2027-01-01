// Spoken narration through the browser's built-in speech synthesis, using whatever voices the device has.
// It picks the most natural-sounding English voice it can find (British first), speaks at close to the voice's own
// pitch and pace, and reads sentence by sentence so a new line never cuts the old one off mid-word.
// Silently does nothing where speech is unavailable.
import { store } from './store.js';
const NATURAL = /natural|neural|online|premium|enhanced|siri/i, MALE = /daniel|arthur|oliver|george|ryan|thomas|malcolm|jamie|\bmale\b/i;
const NOVELTY = /albert|bad news|good news|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|espeak|compact|eloquence|rocko|grandma|grandpa|flo\b|eddy|reed|sandy|shelley/i;
const score = (v) => (/^en[-_]GB/i.test(v.lang) ? 30 : /^en[-_](AU|IE|NZ|ZA)/i.test(v.lang) ? 12 : /^en[-_]US/i.test(v.lang) ? 8 : 5)
  + (NATURAL.test(v.name) ? 40 : 0) + (/google/i.test(v.name) ? 18 : 0) + (MALE.test(v.name) ? 10 : 0) + (v.localService === false ? 4 : 0) - (NOVELTY.test(v.name) ? 60 : 0);
const sentences = (text) => { const raw = String(text).replace(/\s+/g, ' ').trim().match(/[^.!?\u2026]+[.!?\u2026]+["'\u201d\u2019)]*\s*|[^.!?\u2026]+$/g) || []; const out = [];
  for (const r of raw) { if (out.length && out[out.length - 1].length < 28) out[out.length - 1] += r; else out.push(r); } return out.map((s) => s.trim()).filter(Boolean); };
export class Narrator {
  constructor() { this.on = store.get('gue-narrator') !== '0'; this.voice = null; this.voices = []; this.ok = false; this.q = []; this.cur = null; this.onVoices = null;
    try { this.synth = window.speechSynthesis; this.ok = !!this.synth && typeof SpeechSynthesisUtterance !== 'undefined'; if (this.ok) { this._pick(); this.synth.addEventListener?.('voiceschanged', () => this._pick()); } } catch { this.ok = false; } }
  _pick() { try { const vs = this.synth.getVoices().filter((v) => /^en/i.test(v.lang)); if (!vs.length) return;
    const good = vs.filter((v) => score(v) > 0); this.voices = (good.length ? good : vs).sort((a, b) => score(b) - score(a)).slice(0, 8); const want = store.get('gue-voice');
    this.voice = this.voices.find((v) => v.name === want) || this.voices[0]; this.onVoices?.(); } catch { /* ignore */ } }
  get voiceName() { return this.voice ? this.voice.name.replace(/^(Microsoft|Google)\s+/i, '').replace(/\s*\(.*$/, '').replace(/\s+Online$/i, '') : ''; }
  /** Step to the next candidate voice and remember it. */
  nextVoice() { if (!this.voices.length) return; this.voice = this.voices[(this.voices.indexOf(this.voice) + 1) % this.voices.length]; store.set('gue-voice', this.voice.name); this.stop(); }
  setOn(on) { this.on = on; store.set('gue-narrator', on ? '1' : '0'); if (!on) this.stop(); }
  stop() { this.q = []; this.cur = null; clearTimeout(this._gap); clearTimeout(this._dog); try { this.synth?.cancel(); } catch { /* ignore */ } }
  /** Replaces anything waiting to be said; the sentence already being spoken is allowed to finish. */
  say(text) { if (!this.ok || !this.on || !text) return; this.q = sentences(text); if (!this.cur) { clearTimeout(this._gap); this._next(); } }
  _next() {
    const s = this.q.shift(); if (!s || !this.on) return;
    try { const u = new SpeechSynthesisUtterance(s); if (this.voice) { u.voice = this.voice; u.lang = this.voice.lang; } else u.lang = 'en-GB';
      u.pitch = 0.94; u.rate = 0.93; u.volume = 0.9; this.cur = u;
      const done = () => { if (this.cur !== u) return; this.cur = null; clearTimeout(this._dog); this._gap = setTimeout(() => this._next(), 170); };
      u.onend = done; u.onerror = done;
      // some browsers never report the end of an utterance; do not let the queue stall
      clearTimeout(this._dog); this._dog = setTimeout(() => { if (this.cur === u) { try { this.synth.cancel(); } catch { /* ignore */ } done(); } }, 3500 + s.length * 110);
      this.synth.speak(u); } catch { this.cur = null; }
  }
}
