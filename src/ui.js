// DOM interface: HUD, message log, prompts, inventory, overlays.
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Original line icons for the carried-items tray.
const svg = (d) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  leaflet: svg('<path d="M8 4h12l4 4v20H8z"/><path d="M20 4v4h4"/><path d="M12 13h8M12 17h8M12 21h5"/>'),
  lunch: svg('<path d="M11 11c-4 4-5 9-4 14 .5 2 2 3 4 3h10c2 0 3.5-1 4-3 1-5 0-10-4-14"/><path d="M11 11c2-1 8-1 10 0"/><path d="M12 11l-2-6 4 2 2-3 2 3 4-2-2 6"/>'),
  garlic: svg('<path d="M16 9c-6 3-9 7-9 12 0 4 4 7 9 7s9-3 9-7c0-5-3-9-9-12z"/><path d="M16 9c0-2 .5-4 2-5"/><path d="M16 12c-2 4-2.500 10 0 16M16 12c2 4 2.500 10 0 16"/>'),
  lantern: svg('<path d="M11 12h10l1.500 12h-13z"/><path d="M12 12c0-2 1.500-3.500 4-3.500s4 1.500 4 3.500"/><path d="M10 27h12v-3H10z"/><path d="M10 9.500C10 5.500 12.500 3.500 16 3.500s6 2 6 6"/><path d="M16 15.500v5" stroke-width="2.400"/>'),
  sword: svg('<path d="M26 4l1 3-13 14-3-3z"/><path d="M8.500 16.500l7 7"/><path d="M11 21l-5 5"/><circle cx="5" cy="27" r="1.600"/>'),
  coins: svg('<ellipse cx="13" cy="21" rx="7.500" ry="3.500"/><path d="M5.500 21v3c0 2 3.400 3.500 7.500 3.500s7.500-1.500 7.500-3.500v-3"/><ellipse cx="19" cy="11" rx="7.500" ry="3.500"/><path d="M11.500 11v4M26.500 11v8c0 1.400-1.800 2.600-4.500 3.200"/>'),
  painting: svg('<rect x="3.500" y="6.500" width="25" height="19" rx="1"/><rect x="6.500" y="9.500" width="19" height="13"/><path d="M6.500 20l5-6 4 4.500 3-3 6.500 5"/><circle cx="21" cy="13" r="1.400"/>'),
};
export class UI {
  constructor() {
    this.root = $('app'); this.stick = $('stick'); this.knob = $('knob'); this._prompt = null; this.onInv = () => {}; this.onCommand = () => {}; this.onClose = () => {};
    $('cmdform').addEventListener('submit', (e) => { e.preventDefault(); const v = $('cmd').value; $('cmd').value = ''; if (v.trim()) this.onCommand(v); if (matchMedia('(pointer:coarse)').matches) $('cmd').blur(); });
    $('readClose').onclick = () => { $('reader').classList.add('hide'); this.onClose(); };
    $('journalClose').onclick = () => $('journal').classList.add('hide'); $('finClose').onclick = () => $('finale').classList.add('hide');
  }
  get reading() { return ['reader', 'journal', 'finale'].some((id) => !$(id).classList.contains('hide')); }
  showGame(on) { for (const id of ['hud', 'tray', 'reticle', 'tUse', 'tKey', 'tRun']) $(id).classList.toggle('hide', !on); this.root.classList.toggle('playing', on); }
  room(name) { const r = $('room'); r.style.opacity = 0; setTimeout(() => { r.textContent = name; r.style.opacity = 1; }, 350); }
  heading(yaw) { $('heading').textContent = ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE'][((Math.round(yaw / (Math.PI / 4)) % 8) + 8) % 8]; }
  hud(s, inv) {
    $('score').textContent = s.score;
    const el = $('inv'); el.textContent = ''; this._had = this._had || new Set();
    const SLOTS = Math.max(6, inv.length);
    for (let i = 0; i < SLOTS; i++) {
      const b = document.createElement('button'); b.className = 'slot'; const it = inv[i];
      if (!it) { b.classList.add('empty'); b.disabled = true; b.setAttribute('aria-label', 'Empty slot'); el.appendChild(b); continue; }
      const [k, name] = it; b.innerHTML = ICONS[k] || ''; b.title = name; b.setAttribute('aria-label', 'Examine ' + name);
      if (k === 'lantern') { if (s.lit) b.classList.add('lit'); const bar = document.createElement('span'); bar.className = 'bar'; const f = document.createElement('i'); f.style.width = Math.max(0, Math.min(100, s.battery / 15)) + '%'; bar.appendChild(f); b.appendChild(bar); }
      if (!this._had.has(k)) { this._had.add(k); if (this._hadInit) b.classList.add('new'); }
      b.onclick = () => this.onInv(k); el.appendChild(b);
    }
    this._hadInit = true;
    $('tLamp').classList.toggle('hide', !inv.some(([k]) => k === 'lantern')); $('tLamp').classList.toggle('lit', !!s.lit);
  }
  prompt(text, danger) {
    const key = (text || '') + (danger ? '!' : ''); if (key === this._prompt) return; this._prompt = key;
    const p = $('prompt'); $('reticle').classList.toggle('hot', !!text); $('tUse').classList.toggle('hot', !!text); $('tUseLabel').textContent = text ? text.split(' ')[0] : 'Use';
    if (!text && !danger) { p.classList.add('hide'); return; }
    p.classList.remove('hide'); p.classList.toggle('danger', !text && danger); p.textContent = '';
    if (text) { const k = document.createElement('kbd'); k.textContent = 'E'; p.append(k, text); } else p.textContent = 'You cannot see. Light the lantern.';
  }
  log(text, cmd = false) {
    // one message on screen at a time; later ones wait their turn, and a waiting message shortens the current one
    this._q = this._q || []; this._q.push([text, cmd]); if (this._q.length > 6) this._q.splice(0, this._q.length - 6);
    if (!this._showing) this._next(); else this._hurry();
  }
  _hold(text) { return 2600 + text.length * 55; }
  _next() {
    clearTimeout(this._lt); const box = $('log'), item = this._q.shift(); box.textContent = '';
    if (!item) { this._showing = null; return; }
    const [text, cmd] = item, p = document.createElement('p'); if (!cmd) this.onSpeak?.(text, true); /* narration follows what is on screen */ p.textContent = text; if (cmd) p.className = 'cmd'; box.appendChild(p);
    this._showing = { p, at: performance.now(), text, cmd }; this._arm(cmd ? 900 : this._q.length > 1 ? 1000 + text.length * 22 : this._q.length ? Math.min(this._hold(text), 1500 + text.length * 32) : this._hold(text));
  }
  _arm(ms) { clearTimeout(this._lt); this._lt = setTimeout(() => { const s = this._showing; if (!s) return; s.p.classList.add('old'); this._lt = setTimeout(() => this._next(), 450); }, Math.max(0, ms)); }
  _hurry() { const s = this._showing; if (!s || s.p.classList.contains('old')) return; const min = s.cmd ? 500 : 1500 + s.text.length * 32; this._arm(min - (performance.now() - s.at)); }
  async fade(on) { $('fade').classList.toggle('on', on); await wait(on ? 480 : 80); }
  read(title, body, { icon = '', action = null } = {}) { this.onSpeak?.(body, true); $('readIcon').innerHTML = icon; $('readTitle').textContent = title; $('readBody').textContent = body; const a = $('readAct'); a.classList.toggle('hide', !action); if (action) { a.textContent = action.label; a.onclick = () => { $('readClose').click(); action.fn(); }; } $('reader').classList.remove('hide'); document.exitPointerLock?.(); }
  complete(score, max) { this.read('Chapter complete', `The painting hangs behind glass in the trophy case.\n\nScore: ${score} of ${max}.\n\nThe passages beyond the troll's chamber run on into the dark. You may keep exploring.`); }
  /** tasks: [[text, done]], rooms: [[id, label, x, y, seen]], links: [[a, b]], here: id */
  journal(tasks, treasure, rooms, links, here) {
    const ul = $('jTasks'); ul.textContent = ''; for (const [t, done] of tasks) { const li = document.createElement('li'); li.textContent = t; if (done) li.className = 'done'; ul.appendChild(li); }
    $('jTreasure').textContent = treasure; const pos = Object.fromEntries(rooms.map((r) => [r[0], r]));
    let h = '<svg viewBox="0 0 300 250" font-family="Georgia,serif" font-size="10" text-anchor="middle">';
    for (const [a, b] of links) { const A = pos[a], B = pos[b]; if (!(A[4] && B[4])) continue; h += `<line x1="${A[2]}" y1="${A[3]}" x2="${B[2]}" y2="${B[3]}" stroke="#c9a45c" stroke-opacity=".5" stroke-dasharray="3 3"/>`; }
    for (const [id, label, x, y, seen] of rooms) { if (!seen) continue; const cur = id === here; h += `<rect x="${x - 38}" y="${y - 13}" width="76" height="26" rx="2" fill="${cur ? '#c9a45c' : 'rgba(233,226,207,.06)'}" stroke="#c9a45c" stroke-opacity="${cur ? 1 : 0.55}"/><text x="${x}" y="${y + 3.5}" fill="${cur ? '#17140c' : '#e9e2cf'}">${label}</text>`; }
    h += '</svg>'; $('jMap').innerHTML = h; $('journal').classList.remove('hide'); document.exitPointerLock?.();
  }
  hint(text) { if (text === this._hint) return; this._hint = text; const h = $('hint'); h.classList.toggle('hide', !text); if (text) { h.textContent = text; h.style.animation = 'none'; void h.offsetWidth; h.style.animation = ''; } }
  finale(score, max) { const t = 'The painting hangs behind glass in the trophy case, and the house seems a little less empty for it. Below, the passages beyond the troll\u2019s chamber run on into the dark.'; this.onSpeak?.(t, true); $('finText').textContent = t; $('finScore').textContent = `SCORE  ${score} / ${max}`; $('finale').classList.remove('hide'); document.exitPointerLock?.(); }
  fps(text) { const f = $('fps'); f.classList.toggle('hide', !text); if (text) f.textContent = text; }
  focusCmd() { document.exitPointerLock?.(); this.root.classList.add('cmd-open'); $('cmd').focus(); }
  toggleCmd() { const open = this.root.classList.toggle('cmd-open'); if (open) $('cmd').focus(); else $('cmd').blur(); }
}
export { $ };
