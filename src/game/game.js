// Rules: interactions, text parser, lantern/darkness, the troll fight and zone travel.
import { ROOMS, ITEMS, T } from './text.js';
import { fresh, save, inventory, MAX_SCORE } from './state.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const POINTS = { mail: 5, window: 5, house: 10, leaflet: 2, lunch: 1, garlic: 2, lantern: 5, sword: 5, rug: 5, trap: 5, cellar: 10, troll: 15, painting: 10, case: 20 };
export const TREASURES = ['painting'];

export class Game {
  constructor({ ui, audio, player, zones, onTravel }) {
    this.ui = ui; this.audio = audio; this.player = player; this.zones = zones; this.onTravel = onTravel;
    this.s = fresh(); this.zone = null; this.busy = false; this.darkT = 0; this.trollT = 2; this.fight = { phase: 'idle', t: 2, dur: 1, parried: false, early: false }; this.room = null; this.swingT = 0; this._saveT = 0; this.hurt = 0;
  }
  say(t) { this.ui.log(t); }
  award(k) { if (this.s.scored[k]) return; this.s.scored[k] = 1; this.s.score = Math.min(MAX_SCORE, this.s.score + POINTS[k]); }
  has(i) { return this.s.items[i] === 'inv'; }
  sync() { this.zone?.refresh(this.s); this.ui.hud(this.s, inventory(this.s).map((k) => [k, ITEMS[k][0]])); this._saveT = 0.4; }
  persist() { const p = this.player; Object.assign(this.s, { zone: this.zone.name, x: p.pos.x, z: p.pos.z, yaw: p.yaw, pitch: p.pitch }); save(this.s); }
  take(i, key = i) { this.s.items[i] = 'inv'; this.award(key); this.audio.pickup(); this.say(`Taken: ${ITEMS[i][0].toLowerCase()}.`); this.sync(); }

  async travel(zoneName, spawn, text, sfx, move) {
    if (this.busy) return; this.busy = true;
    if (move) this.player.climb(move, true);
    await this.ui.fade(true); sfx?.();
    await this.onTravel(zoneName, spawn);
    if (move) this.player.climb(move === 'down' ? 'up' : move === 'up' ? 'down' : 'through', false); else this.player.tr = null;
    this.darkT = 0; this.room = null; this.sync(); this.persist();
    if (text) this.say(text);
    await this.ui.fade(false); this.busy = false;
  }
  get lightOK() { return !this.zone.dark || this.s.lit; }

  toggleLamp() {
    if (!this.has('lantern')) return this.say(T.noLight);
    if (this.s.battery <= 0) return this.say(T.lampDead);
    this.s.lit = !this.s.lit; this.audio.click(); this.say(this.s.lit ? T.lampOn : T.lampOff); this.sync();
  }

  interact(id) {
    if (this.busy) return; const s = this.s, a = this.audio;
    switch (id) {
      case 'mailbox': if (!s.flags.mail) { s.flags.mail = 1; this.award('mail'); a.metal(); this.say(T.mailOpen); this.sync(); } else if (s.items.leaflet === 'home') { this.take('leaflet'); this.ui.read(ITEMS.leaflet[0], ITEMS.leaflet[1]); } break;
      case 'leaflet': if (this.has('leaflet')) this.ui.read(ITEMS.leaflet[0], ITEMS.leaflet[1]); break;
      case 'frontdoor': a.creak(0.08); this.say(T.frontDoor); break;
      case 'window': if (!s.flags.window) { s.flags.window = 1; this.award('window'); a.window(); this.say(T.windowOpen); this.sync(); } else { this.award('house'); this.travel('house', 'window', null, () => a.creak(0.1), 'through'); } break;
      case 'climbout': this.travel('outdoor', 'window', null, () => a.creak(0.1), 'through'); break;
      case 'lunch': case 'garlic': case 'lantern': case 'sword': if (s.items[id] === 'home') { this.take(id); if (id === 'lantern') this.say('Press F, or the lantern button, to switch it on.'); } break;
      case 'hearth': this.say(T.hearthUp); break;
      case 'clock': a.clock(); this.say(T.clock); break;
      case 'trunk': this.say(this.lightOK ? T.trunkShut : T.tooDarkPainting); break;
      case 'gothic': this.say(T.gothic); break;
      case 'case':
        { const held = TREASURES.filter((k) => this.has(k)), tally = () => TREASURES.filter((k) => s.items[k] === 'case').length;
          if (held.length) { const first = held.includes('painting') && !s.complete; for (const k of held) { s.items[k] = 'case'; this.award('case'); } a.chime(); this.say(T.casePlace); if (first) { s.complete = true; setTimeout(() => this.ui.finale(s.score, MAX_SCORE), 1600); } this.sync(); this.persist(); }
          else this.say(tally() ? T.caseFull : T.caseEmpty); }
        break;
      case 'rug':
        if (!s.flags.rug) { s.flags.rug = 1; this.award('rug'); a.drag(); this.say(T.rug); this.sync(); }
        else if (!s.flags.trap) { s.flags.trap = 1; this.award('trap'); a.hatch(); this.say(T.trap); this.sync(); }
        else if (!this.has('lantern')) this.say(T.needLight);
        else { this.award('cellar'); const shut = !s.flags.trapFree && !s.flags.trapShut; if (shut) s.flags.trapShut = 1; this.travel('cave', 'stairs', shut ? T.slam : s.lit ? T.descend : T.descendDark, () => { a.step('wood'); if (shut) a.hatch(); }, 'down'); }
        break;
      case 'upstairs': if (s.flags.trapShut && !s.flags.trapFree) { a.creak(0.1); return this.say(T.barred); } this.travel('house', 'trapdoor', T.upstairs, () => a.step('wood'), 'up'); break;
      case 'painting': if (s.items.painting !== 'home') break; if (!this.lightOK) return this.say(T.tooDarkPainting); s.items.painting = 'inv'; this.award('painting'); a.pickup(); this.say(T.paintingTake); this.sync(); break;
      case 'flue': if (!this.lightOK) return this.say(T.flueDark); s.flags.trapFree = 1; this.travel('house', 'hearth', T.flueUp, () => a.drag(), 'up'); break;
      case 'easel': this.say(this.lightOK ? T.easel : T.tooDarkPainting); break;
      case 'beyondE': case 'beyondW': this.say(T.beyond); break;
      case 'calendar': this.say(T.calendar); break;
      case 'casks': case 'plate': this.say(this.lightOK ? T[id] : T.tooDarkPainting); break;
      case 'troll': this.attack(); break;
      default: this.say(T.unknown);
    }
  }
  /** The troll fight is about timing, not luck: parry the axe as it falls (or step clear), then strike while it recovers. */
  attack() {
    const s = this.s, f = this.fight; if (s.flags.troll || this.zone.name !== 'cave') return this.say(T.notHere);
    if (!this.lightOK) return this.say(T.trollDark);
    const tp = this.zone.trollPos, d = Math.hypot(this.player.pos.x - tp.x, this.player.pos.z - tp.z);
    if (!this.has('sword')) { this.say(T.trollUnarmed); if (f.phase === 'idle') f.t = Math.min(f.t, 0.4); return; }
    if (this.swingT > 0) return; this.swingT = 0.6; this.audio.swing();
    if (d > 3.4) return this.say('You are too far away to reach it.');
    if (f.phase === 'windup') {
      if (f.dur - f.t <= 0.42) { f.parried = true; this.say(pick(T.parry)); } else { f.early = true; this.say(T.tooSoon); }
      return;
    }
    if (f.phase === 'stagger' || f.phase === 'recover') {
      setTimeout(() => { if (s.flags.troll) return; s.trollHp--; this.zone.troll.flinch(); this.audio.hit(); this.audio.growl(0.4);
        if (s.trollHp <= 0) { s.flags.troll = 1; this.award('troll'); this.zone.troll.die(); this.say(T.trollDead); this.zone._trollAlive = false; this.sync(); this.persist(); }
        else { this.say(pick(T.trollHit)); f.phase = 'idle'; f.t = 0.9; } }, 200);
      return;
    }
    this.audio.clang(); this.say(pick(T.trollGuard)); f.t = Math.min(f.t, 0.6);
  }
  trollTick(dt) {
    const s = this.s, z = this.zone, f = this.fight; if (z.name !== 'cave' || s.flags.troll) { f.phase = 'idle'; s.fh = ''; return; }
    const tp = z.trollPos, p = this.player.pos, d = Math.hypot(p.x - tp.x, p.z - tp.z), armed = this.has('sword');
    if (f.phase === 'idle') {
      s.fh = ''; if (d > 9) { f.t = 1.4; return; }
      f.t -= dt; if (f.t > 0) return;
      if (d < 3.3) { f.phase = 'windup'; f.t = 0; f.dur = 0.95; f.parried = f.early = false; z.troll.startSwing(f.dur); this.audio.growl(0.35); }
      else { f.t = 3 + Math.random() * 3; this.audio.growl(0.15 + 0.2 * (1 - d / 9)); }
    } else if (f.phase === 'windup') {
      f.t += dt; s.fh = armed ? (f.dur - f.t <= 0.42 ? 'Parry now' : 'Wait for the blow') : 'Get clear';
      if (f.t >= f.dur) {
        const d2 = Math.hypot(p.x - tp.x, p.z - tp.z);
        if (f.parried && d2 < 3.4) { this.audio.clang(); z.troll.stagger(1.5); f.phase = 'stagger'; f.t = 1.5; }
        else { if (d2 < 3.1 && !this.busy) { s.wounds++; this.hurt = 1; this.player.shake = 1; this.audio.hit(); this.say(pick(T.trollStrike)); if (s.wounds >= 3) { s.wounds = 0; f.phase = 'idle'; f.t = 2; this.travel('cave', 'stairs', T.knockedOut); return; } } else this.audio.swing();
          f.phase = 'recover'; f.t = 0.85; }
      }
    } else { f.t -= dt; s.fh = armed ? 'Strike now' : ''; if (f.t <= 0) { f.phase = 'idle'; f.t = 0.9 + Math.random() * 0.9; } }
  }

  /** Per-frame rules. */
  tick(dt, near) {
    const s = this.s, z = this.zone, p = this.player.pos; s.time += dt;
    const r = z.roomAt(p.x, p.z);
    if (r !== this.room) { this.room = r; this.ui.room(ROOMS[r][0]); if (!s.seen[r]) { s.seen[r] = 1; if (this.lightOK) this.say(ROOMS[r][1]); } }
    if (s.lit) { s.battery -= dt; if (s.battery < 120 && !s.flags.lowWarn) { s.flags.lowWarn = 1; this.say(T.lampLow); } if (s.battery <= 0) { s.lit = false; this.say(T.lampDead); this.sync(); } }
    if (z.dark && !s.lit) {
      this.darkT += dt; if (this.darkT > 9 && !this._warned) { this._warned = true; this.say(T.darkWarn); this.audio.growl(0.12); }
      if (this.darkT > 24 && !this.busy) { this._warned = false; s.flags.trapFree = 1; this.travel('house', 'trapdoor', T.grue); }
    } else { this.darkT = 0; this._warned = false; }
    this.trollTick(dt);
    this.swingT = Math.max(0, this.swingT - dt); this.hurt = Math.max(0, this.hurt - dt * 0.7);
    if (s.wounds > 0 && (z.name !== 'cave' || s.flags.troll)) s.wounds = Math.max(0, s.wounds - dt * 0.05);
    if (this._saveT > 0) { this._saveT -= dt; if (this._saveT <= 0) this.persist(); }
    this.ui.prompt(this.busy ? null : near ? near.label(s) : null, z.dark && !s.lit);
  }

  /** Context action offered on an item's card, or null. */
  itemAction(k) {
    const s = this.s, z = this.zone;
    if (k === 'lantern') return { label: s.lit ? 'Switch off' : 'Switch on', fn: () => this.toggleLamp() };
    if (k === 'leaflet') return null;
    return null;
  }
  command(raw) {
    const c = raw.toLowerCase().trim().replace(/\s+/g, ' '); if (!c) return;
    this.ui.log('> ' + raw.trim(), true);
    const s = this.s, here = (id) => this.zone.interactables.find((o) => o.id === id && o.label(s) && o.pos.distanceTo(this.player.pos.clone().setY(o.pos.y)) < 4.5);
    if (/^(l|look)$/.test(c)) return this.say(this.lightOK ? ROOMS[this.room][1] : T.darkWarn);
    if (/^(i|inv|inventory)$/.test(c)) { const inv = inventory(s); return this.say(inv.length ? 'You are carrying: ' + inv.map((k) => ITEMS[k][0].toLowerCase()).join(', ') + '.' : 'You are empty-handed.'); }
    if (/^(help|\?)$/.test(c)) return this.say(T.help);
    for (const k in T.eggs) if (c.replace(/[^a-z ]/g, '').startsWith(k)) return this.say(T.eggs[k]);
    if (/^score$/.test(c)) return this.say(`Your score is ${s.score} of ${MAX_SCORE}.`);
    if (/^save$/.test(c)) { this.persist(); return this.say(T.saved); }
    if (/^(n|s|e|w|u|d|north|south|east|west|up|down|go .*)$/.test(c) && !/go (down|up)/.test(c)) return this.say('Walk there yourself: this world has room to move in.');
    if (/(light|turn on|switch on|extinguish|turn off|switch off|douse).*(lamp|lantern|light)|^(lamp|lantern) (on|off)$/.test(c)) return this.toggleLamp();
    const ex = c.match(/^(x|examine|look at|read|inspect) (the )?(.+)$/);
    if (ex) { const k = Object.keys(ITEMS).find((i) => ex[3].includes(i) || ex[3].includes(ITEMS[i][0].toLowerCase().split(' ').pop())); if (k && this.has(k)) return k === 'leaflet' ? this.ui.read(ITEMS[k][0], ITEMS[k][1]) : this.say(ITEMS[k][1]); }
    if (/attack|kill|fight|strike|hit|stab/.test(c)) return this.attack();
    const map = [[/mailbox|leaflet/, 'mailbox'], [/window/, this.zone.name === 'outdoor' ? 'window' : 'climbout'], [/front door|boards|boarded/, 'frontdoor'], [/sword/, 'sword'], [/lamp|lantern/, 'lantern'], [/lunch|sack/, 'lunch'], [/garlic/, 'garlic'], [/clock|pendulum/, 'clock'], [/trunk|chest/, 'trunk'],
      [/rug|carpet|trap ?door|hatch|go down|descend/, 'rug'], [/troll/, 'troll'], [/case|trophy|put|place/, 'case'], [/painting|picture/, 'painting'], [/chimney|flue|fireplace|hearth/, this.zone.name === 'cave' ? 'flue' : 'hearth'], [/stairs|upstairs|go up|climb/, 'upstairs'], [/easel|canvas/, 'easel'], [/calendar/, 'calendar'], [/cask|barrel/, 'casks'], [/plate|plaque/, 'plate'], [/door|letter|gothic|carv/, 'gothic']];
    for (const [re, id] of map) if (re.test(c)) { if (here(id)) return this.interact(id); if (id === 'leaflet' || (id === 'mailbox' && this.has('leaflet'))) return this.interact('leaflet'); return this.say(T.notHere); }
    this.say(T.unknown);
  }
}
