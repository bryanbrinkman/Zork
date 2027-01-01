// Keyboard, mouse (pointer lock with drag fallback) and touch (virtual stick + look pad).
export class Input {
  constructor(canvas, ui) {
    this.keys = {}; this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.run = false; this.enabled = false;
    this.onAction = () => {}; this.onLamp = () => {}; this.onMenu = () => {}; this.onCommandKey = () => {};
    this.canvas = canvas; this.touch = matchMedia('(pointer:coarse)').matches; this.sens = 1; this.runLock = false; this.onTap = () => {};
    const typing = () => document.activeElement && document.activeElement.tagName === 'INPUT';
    addEventListener('keydown', (e) => {
      if (typing()) { if (e.key === 'Escape') document.activeElement.blur(); return; }
      const k = e.key.toLowerCase(); this.keys[k] = true;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
      if (e.repeat) return;
      if (k === 'e' || k === ' ') this.onAction(); else if (k === 'f') this.onLamp(); else if (k === 'escape' || k === 'p') this.onMenu();
      else if (k === 'enter' || k === '/' || k === 't') { e.preventDefault(); this.onCommandKey(); }
    });
    addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
    addEventListener('blur', () => { this.keys = {}; });
    // mouse
    let drag = null;
    canvas.addEventListener('click', () => { if (this.enabled && !this.touch && document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}); });
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === canvas) { this.look.x += e.movementX * 0.0022; this.look.y += e.movementY * 0.0022; }
      else if (drag) { this.look.x -= (e.clientX - drag[0]) * 0.004; this.look.y -= (e.clientY - drag[1]) * 0.004; drag = [e.clientX, e.clientY]; }
    });
    canvas.addEventListener('mousedown', (e) => { if (document.pointerLockElement !== canvas) drag = [e.clientX, e.clientY]; });
    addEventListener('mouseup', () => { drag = null; });
    // touch: left half = move stick, right half = look
    const stick = ui.stick, knob = ui.knob; let mId = null, lId = null, m0 = null, l0 = null;
    const R = 52; let lStart = null;
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault(); this.touch = true; ui.root.classList.add('touch');
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && mId === null) { mId = t.identifier; m0 = [t.clientX, t.clientY]; stick.style.left = t.clientX + 'px'; stick.style.top = t.clientY + 'px'; stick.classList.add('on'); ui.root.classList.add('moving'); knob.style.transform = 'translate(-50%,-50%)'; }
        else if (lId === null) { lId = t.identifier; l0 = [t.clientX, t.clientY]; lStart = [t.clientX, t.clientY, performance.now()]; }
      }
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === mId) { let dx = t.clientX - m0[0], dy = t.clientY - m0[1]; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } const m = Math.min(1, l / R), dead = m < 0.14 ? 0 : (m - 0.14) / 0.86, sc = l > 0 ? dead / (l > R ? 1 : m || 1) : 0; this.move.x = dx / R * sc; this.move.y = -dy / R * sc; this.run = l > R * 1.45; knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; }
        else if (t.identifier === lId) { const k = 0.0052 * this.sens; this.look.x += (t.clientX - l0[0]) * k; this.look.y += (t.clientY - l0[1]) * k * 0.8; l0 = [t.clientX, t.clientY]; }
      }
    }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === mId) { mId = null; this.move.x = this.move.y = 0; this.run = false; stick.classList.remove('on'); ui.root.classList.remove('moving'); } if (t.identifier === lId) { lId = null; if (lStart && performance.now() - lStart[2] < 260 && Math.hypot(t.clientX - lStart[0], t.clientY - lStart[1]) < 12) this.onTap(); lStart = null; } } };
    canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
  }
  /** Returns {f, s, run, lx, ly} and clears accumulated look deltas. */
  read() {
    const k = this.keys;
    let f = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) + this.move.y, s = (k.d ? 1 : 0) - (k.a ? 1 : 0) + this.move.x;
    let lx = this.look.x, ly = this.look.y; this.look.x = this.look.y = 0;
    if (k.arrowleft) lx -= 0.03; if (k.arrowright) lx += 0.03;
    return { f, s, run: !!k.shift || this.run || this.runLock, lx, ly };
  }
}
