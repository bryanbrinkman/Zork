import '@fontsource/cinzel/latin-400.css';
import '@fontsource/cinzel/latin-500.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import * as THREE from 'three';
import { Gfx, pickQuality, QUALITY } from './engine/renderer.js';
import { Audio } from './engine/audio.js';
import { Input } from './engine/input.js';
import { UI, $ } from './ui.js';
import { Player } from './game/player.js';
import { Game, TREASURES } from './game/game.js';
import { fresh, load, clear } from './game/state.js';
import { TITLE, SUBTITLE, T, ITEMS } from './game/text.js';
import { ICONS } from './ui.js';
import { buildOutdoor } from './world/outdoor.js';
import { buildInterior } from './world/interior.js';
import { buildCave } from './world/cave.js';
import * as props from './world/props.js';
import { store } from './engine/store.js';
import { loadScans } from './engine/textures.js';
import { Narrator } from './engine/narrator.js';

const ui = new UI(), qName = pickQuality();
$('brand').textContent = TITLE; $('subtitle').textContent = SUBTITLE; document.title = `${TITLE} · Chapter I: The White House`;
const touchDev = matchMedia('(pointer:coarse)').matches;
$('keys').textContent = touchDev ? 'Left thumb moves · right thumb looks · tap Use to interact' : 'WASD move · mouse look · Shift run · E use · F lantern · Enter command';
if (touchDev) ui.root.classList.add('touch');

const narrator = new Narrator(); ui.onSpeak = (t, interrupt) => narrator.say(t, interrupt);
const buzz = (ms = 12) => { try { navigator.vibrate?.(ms); } catch { /* ignore */ } };
let gfx;
try { gfx = new Gfx(ui.root, qName); } catch (e) { $('start').textContent = 'WebGL 2 is not available on this device'; throw e; }
const camera = gfx.camera, audio = new Audio(), player = new Player(), input = new Input(gfx.renderer.domElement, ui);

// --- lantern + sword carried on the camera ---
const spot = new THREE.SpotLight(0xffd3a0, 0, 28, 1.02, 0.95, 1.45); spot.position.set(0.34, -0.3, -0.78); spot.target.position.set(0.0, -0.4, -7); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 0.15; spot.shadow.camera.far = 30; spot.shadow.bias = -0.0015; spot.shadow.normalBias = 0.04; spot.shadow.radius = 3;
const fill = new THREE.PointLight(0xffc080, 0, 10, 1.5); fill.position.set(-0.1, 0.1, 0.1);
const heldLamp = props.lantern(); heldLamp.position.set(0.4, -0.5, -0.62); heldLamp.scale.setScalar(0.82); heldLamp.traverse((o) => { o.castShadow = false; o.userData.noAO = true; });
const halo = props.glowSprite(0xffb060, 0.5); halo.position.set(0, 0.14, 0); halo.material.opacity = 0; heldLamp.add(halo);
const heldSword = props.sword(); heldSword.traverse((o) => { o.castShadow = false; o.userData.noAO = true; });
const swordRig = new THREE.Group(); swordRig.add(heldSword); heldSword.rotation.set(0, Math.PI / 2, 0); heldSword.position.set(0, 0, 0.15);
camera.add(spot, spot.target, fill, heldLamp, swordRig); heldLamp.visible = false; swordRig.visible = false;

// --- zones ---
const builders = { outdoor: buildOutdoor, house: buildInterior, cave: buildCave }, zones = {};
function ensureZone(name) {
  if (!zones[name]) { const z = zones[name] = builders[name](gfx); z.scene.add(camera); gfx.renderer.compile(z.scene, camera); z.scene.remove(camera); }
  return zones[name];
}
let zone = null;
const game = new Game({
  ui, audio, player, zones,
  onTravel: async (name, spawn) => {
    await new Promise((r) => setTimeout(r, 30));
    if (zone) zone.scene.remove(camera);
    zone = game.zone = ensureZone(name); zone.scene.add(camera); zone.scene.add(marker); gfx.setScene(zone.scene);
    const sp = Array.isArray(spawn) ? spawn : zone.spawn[spawn]; player.place(sp[0], sp[1], sp[2], zone);
    zone.refresh(game.s); zone.snap?.(); audio.setAmbience(zone.ambience);
  },
});
player.onStep = (surf, run) => audio.step(surf, run);
let lastEdge = 0;
player.onBlocked = (why) => { const now = performance.now(); if (now - lastEdge < 6000) return; lastEdge = now; if (why === 'edge') ui.log(T.edge); else if (why === 'troll') { ui.log(T.trollBlock); audio.growl(0.3); } else if (why === 'beyond') ui.log(T.beyond); };

let mode = 'title', nearObj = null, paused = false, lampUp = 0, frameN = 0; const tut = { step: 0, t: 0, yaw: 0, x: 0, z: 0 };
function nearest() {
  const p = player.pos, fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); let best = null, br = 1e9;
  for (const o of zone.interactables) {
    if (!o.label(game.s)) continue; const dx = o.pos.x - p.x, dz = o.pos.z - p.z, d = Math.hypot(dx, dz); if (d > o.r) continue;
    const f = d < 0.01 ? 1 : (dx * fx + dz * fz) / d; if (f < 0.25 && d > 0.9) continue; const rank = d - f * 1.1; if (rank < br) { br = rank; best = o; }
  }
  return best;
}
const act = () => { if (mode !== 'play' || paused || ui.reading) return; if (nearObj) { buzz(); game.interact(nearObj.id); } };
input.onAction = act; input.onTap = act; input.onLamp = () => { if (mode === 'play' && !paused) game.toggleLamp(); };
input.onCommandKey = () => { if (mode === 'play' && !paused) ui.focusCmd(); };
const setPaused = (p) => { if (mode !== 'play') return; paused = p; $('menu').classList.toggle('hide', !p); if (p) document.exitPointerLock?.(); };
input.onMenu = () => { if (mode === 'title') { $('menu').classList.add('hide'); $('about').classList.add('hide'); return; } if (ui.reading) { $('readClose').click(); $('journalClose').click(); $('finClose').click(); return; } setPaused(!paused); };
ui.onCommand = (c) => game.command(c);
ui.onInv = (k) => { if (mode !== 'play' || paused) return; const s = game.s; let body = ITEMS[k][1]; const action = game.itemAction(k);
  if (k === 'lantern') body += `\n\nBattery: ${Math.max(0, Math.min(100, Math.ceil(s.battery / 15)))}%.`;
  ui.read(ITEMS[k][0], body, { icon: ICONS[k], action }); };
$('tUse').addEventListener('touchstart', (e) => { e.preventDefault(); act(); }, { passive: false }); $('tUse').onclick = act;
$('tLamp').addEventListener('touchstart', (e) => { e.preventDefault(); buzz(8); game.toggleLamp(); }, { passive: false }); $('tLamp').onclick = () => game.toggleLamp();
$('tKey').onclick = () => ui.toggleCmd();
$('tRun').onclick = () => { input.runLock = !input.runLock; $('tRun').setAttribute('aria-pressed', input.runLock); buzz(8); };
const SENS = { low: 0.6, medium: 1, high: 1.6 }; let sensName = store.get('gue-sens') || 'medium'; if (!SENS[sensName]) sensName = 'medium';
const sensLabel = () => { input.sens = SENS[sensName]; $('sens').textContent = 'Look speed: ' + sensName; }; sensLabel();
$('sens').onclick = () => { const n = Object.keys(SENS); sensName = n[(n.indexOf(sensName) + 1) % n.length]; store.set('gue-sens', sensName); sensLabel(); };
const narrLabel = () => { $('narr').textContent = narrator.ok ? 'Narrator: ' + (narrator.on ? 'on' : 'off') : 'Narrator: unavailable here'; $('narr').disabled = !narrator.ok; $('voice').style.display = narrator.ok && narrator.on && narrator.voices.length > 1 ? '' : 'none'; $('voice').textContent = 'Voice: ' + narrator.voiceName; }; narrLabel(); narrator.onVoices = narrLabel;
$('voice').onclick = () => { narrator.nextVoice(); narrLabel(); narrator.say('West of the house, the morning is very still.'); };
$('narr').onclick = () => { narrator.setOn(!narrator.on); narrLabel(); if (narrator.on) narrator.say('The narrator is with you.'); };
const openJournal = () => { if (mode !== 'play' || paused) return; const s = game.s, out = s.seen.west || s.seen.north || s.seen.south || s.seen.behind || s.seen.forest, r = game.room, here = ['west', 'north', 'south', 'behind', 'forest'].includes(r) ? 'out' : r;
  const tasks = [['Find a way into the house', !!s.seen.kitchen], ['Find a light', s.items.lantern !== 'home'], ['Find a way down', !!s.seen.cellar], ['Get past whatever guards the north passage', !!s.flags.troll], ['Recover the painting', s.items.painting !== 'home'], ['Bring it back to the trophy case', !!s.complete]];
  const n = TREASURES.filter((k) => s.items[k] === 'case').length;
  ui.journal(tasks, n ? 'The painting hangs behind glass in the trophy case.' : '', [['out', 'Clearing', 60, 40, out], ['kitchen', 'Kitchen', 150, 40, s.seen.kitchen], ['living', 'Living Room', 240, 40, s.seen.living], ['cellar', 'Cellar', 240, 110, s.seen.cellar], ['troll', 'Troll Room', 240, 180, s.seen.troll], ['gallery', 'Gallery', 150, 180, s.seen.gallery], ['studio', 'Studio', 150, 110, s.seen.studio]],
    [['out', 'kitchen'], ['kitchen', 'living'], ['living', 'cellar'], ['cellar', 'troll'], ['cellar', 'gallery'], ['gallery', 'studio'], ['studio', 'kitchen']], here); };
$('journalBtn').onclick = openJournal;
const musicLabel = () => { $('musicBtn').textContent = 'Music: ' + (audio.music ? 'on' : 'off'); }; musicLabel(); $('musicBtn').onclick = () => { audio.setMusic(!audio.music); musicLabel(); };
let showFps = store.get('gue-fps') === '1'; const fpsLabel = () => { $('fpsBtn').textContent = 'Frame rate: ' + (showFps ? 'shown' : 'hidden'); if (!showFps) ui.fps(''); }; fpsLabel(); $('fpsBtn').onclick = () => { showFps = !showFps; store.set('gue-fps', showFps ? '1' : '0'); fpsLabel(); };
// soft marker on whatever the Use button would act on
const marker = props.glowSprite(0xffe2a6, 0.34); marker.material.depthTest = false; marker.material.opacity = 0; marker.renderOrder = 20;
$('menuBtn').onclick = () => setPaused(true); $('resume').onclick = () => { if (mode === 'title') { $('menu').classList.add('hide'); return; } setPaused(false); };
// the same settings panel, reachable before a game starts
$('settingsBtn').onclick = () => { $('menuTitle').textContent = 'Settings'; $('resume').textContent = 'Back'; $('restart').classList.add('hide'); $('menu').classList.remove('hide'); };
const menuForPlay = () => { $('menuTitle').textContent = 'Paused'; $('resume').textContent = 'Resume'; $('restart').classList.remove('hide'); };
const muteLabel = () => { $('mute').textContent = 'Sound: ' + (audio.muted ? 'off' : 'on'); }; muteLabel();
$('mute').onclick = () => { audio.setMuted(!audio.muted); muteLabel(); };
$('quality').textContent = 'Quality: ' + qName;
$('quality').onclick = () => { const names = Object.keys(QUALITY), n = names[(names.indexOf(qName) + 1) % names.length]; store.set('gue-quality', n); try { window.name = 'gue-q=' + n; } catch { /* ignore */ }
  if (mode === 'play') { try { game.persist(); } catch { /* nothing to save yet */ } }   // on the title screen there is no game to save, and trying used to stop the switch
  $('quality').textContent = 'Quality: ' + n + '…'; location.reload(); };
$('restart').onclick = () => { clear(); location.reload(); };

async function begin(saved) {
  menuForPlay(); $('menu').classList.add('hide'); audio.start(); $('title').classList.add('out'); setTimeout(() => $('title').classList.add('hide'), 950);
  game.s = saved || fresh(); const s = game.s;
  await ui.fade(true);
  await game.onTravel(s.zone, [s.x, s.z, s.yaw]); player.pitch = s.pitch || 0;
  mode = 'play'; input.enabled = true; ui.showGame(true); game.sync();
  await ui.fade(false);
  if (!saved) ui.log(T.intro);
}
let armed = false;
$('start').onclick = () => { if (load() && !armed) { armed = true; $('start').textContent = 'Erase save?'; setTimeout(() => { armed = false; $('start').textContent = 'New game'; }, 4000); return; } clear(); begin(null); };
$('continue').onclick = () => begin(load());
$('aboutBtn').onclick = () => $('about').classList.remove('hide'); $('aboutClose').onclick = () => $('about').classList.add('hide');

// --- main loop ---
const clock = { last: performance.now(), t: 0 }; let exposure = 0.6; const env = {};
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - clock.last) / 1000); clock.last = now; clock.t += dt; const t = clock.t;
  if (!zone) return;
  if (mode === 'title') {
    const a = Math.sin(t * 0.05) * 0.18; camera.position.set(-17.5 + Math.sin(t * 0.07) * 1.2, 1.75 + Math.sin(t * 0.11) * 0.1, 5.5 + Math.cos(t * 0.05) * 1.5);
    camera.lookAt(0, 2.9 + a, -0.5); player.pos.set(camera.position.x, 0, camera.position.z); zone.update(dt, t, player);
  } else {
    const inp = input.read(), frozen = paused || ui.reading || game.busy;
    if (frozen) { inp.f = inp.s = 0; if (paused || ui.reading) inp.lx = inp.ly = 0; }
    player.update(dt, inp, zone, !frozen); player.apply(camera, t); camera.updateMatrixWorld();
    zone.update(dt, t, player, game.s);
    if (nearObj) { marker.position.copy(nearObj.pos); marker.material.opacity += (0.34 + 0.12 * Math.sin(t * 4) - marker.material.opacity) * Math.min(1, dt * 8); marker.scale.setScalar(0.3 + 0.03 * Math.sin(t * 4)); } else marker.material.opacity += (0 - marker.material.opacity) * Math.min(1, dt * 8);
    if (showFps && (frameN++ % 20 === 0)) ui.fps(`${gfx.fps || '–'} fps · ${Math.round(gfx.dyn * 100)}% res · ${qName}`);
    if (!paused) { nearObj = frozen ? null : nearest(); game.tick(dt, nearObj); audio.tick(dt); }
    // a light-touch opening: one line at a time, each gone as soon as the player has done it
    { const s = game.s, f = s.flags; let h = '';
      if (!f.tut) f.tut = 1; if (f.tut < 9 && zone.name === 'outdoor' && !frozen) {
        tut.t += dt; if (tut.step !== f.tut) { tut.step = f.tut; tut.t = 0; tut.yaw = player.yaw; tut.x = player.pos.x; tut.z = player.pos.z; }
        const moved = Math.hypot(player.pos.x - tut.x, player.pos.z - tut.z), next = () => { f.tut++; };
        if (f.tut === 1) { h = input.touch ? 'Drag on the right to look around' : 'Click the view, then move the mouse to look around'; if (Math.abs(player.yaw - tut.yaw) > 0.5) next(); }
        else if (f.tut === 2) { h = input.touch ? 'Hold on the left to walk' : 'W A S D to walk'; if (moved > 3) next(); }
        else if (f.tut === 3) { h = tut.t > 4 ? 'The mailbox by the path might be worth opening' : ''; if (f.mail || f.window || tut.t > 50) next(); }
        else if (f.tut === 4) { h = tut.t > 14 ? 'The front is boarded up. Try the other sides of the house' : ''; if (f.window || s.seen.behind || tut.t > 90) f.tut = 9; }
      } else if (zone.name !== 'outdoor' && f.tut < 9) f.tut = 9;
      ui.hint(h); }
    ui.heading(player.yaw);
    // carried light + view models
    const s = game.s, has = s.items.lantern === 'inv', lit = has && s.lit, cave = zone.name === 'cave', house = zone.name === 'house';
    const flick = 1 + Math.sin(t * 13) * 0.012 + Math.sin(t * 7.3) * 0.015, low = s.battery < 120 ? 0.45 + 0.25 * Math.sin(t * 9) : 1;
    const k = Math.min(1, dt * 10), ts = lit ? (cave ? 95 : house ? 16 : 3) * flick * low : 0, tf = lit ? (cave ? 3.2 : house ? 1.0 : 0.2) * flick * low : 0;
    // keep the lantern beam's origin on our side of any wall we are pressed against
    let clear = 0.9; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); for (const d of [0.3, 0.45, 0.6, 0.75, 0.9]) if (zone.blocked(player.pos.x + fx * d, player.pos.z + fz * d, 0.06)) { clear = d - 0.15; break; }
    const sz = Math.max(0.1, Math.min(0.78, clear - 0.1)), near = Math.min(1, (sz / 0.78) ** 1.5); spot.position.z += (-sz - spot.position.z) * Math.min(1, dt * 14);
    spot.intensity += (ts * (0.25 + 0.75 * near) - spot.intensity) * k; fill.intensity += (tf - fill.intensity) * k;
    props.lanternGlow.emissiveIntensity = lit ? 3 * low : 0; halo.material.opacity = lit ? 0.22 * low : 0;
    lampUp += ((lit ? 1 : 0) - lampUp) * Math.min(1, dt * 6); heldLamp.visible = has && lampUp > 0.02; const ph = player.stride / 0.78 * Math.PI;
    heldLamp.position.set(0.4 + Math.cos(ph) * 0.01 * player.bob, -0.5 - (1 - lampUp) * 0.4 + Math.abs(Math.sin(ph)) * 0.014 * player.bob + Math.sin(t * 1.3) * 0.003, -0.62); heldLamp.rotation.z = Math.cos(ph) * 0.05 * player.bob;
    let drawn = false, glow = 0;
    if (cave && s.items.sword === 'inv' && !s.flags.troll) { const tp = zone.trollPos, d = Math.hypot(player.pos.x - tp.x, player.pos.z - tp.z); drawn = d < 17; glow = Math.max(0, 1 - d / 17); }
    swordRig.visible = drawn;
    if (drawn) { const sw = game.swingT > 0 ? Math.sin((1 - game.swingT / 0.75) * Math.PI) : 0; swordRig.position.set(-0.3 + sw * 0.28, -0.36 + sw * 0.12, -0.55 - sw * 0.2); swordRig.rotation.set(0.55 - sw * 1.3, 0.12 - sw * 0.7, 0.25 + sw * 0.6); heldSword.userData.blade.emissiveIntensity = (0.5 + glow * 2.2) * (0.85 + 0.15 * Math.sin(t * 5)); }
    gfx.grade.uniforms.hurt.value = game.hurt;
  }
  const ze = zone.env; exposure += (ze.exposure - exposure) * Math.min(1, dt * 3);
  env.exposure = exposure; env.sat = ze.sat; env.warm = ze.warm; env.rays = ze.rays; env.bloom = ze.bloom; env.sunDir = ze.sunDir; env.ao = ze.ao;
  gfx.render(t, env);
}

// --- boot: build the forest first, then warm the other zones while the title is up ---
requestAnimationFrame(() => setTimeout(async () => {
  try { await loadScans(); } catch { /* generated textures are the fallback */ }
  zone = ensureZone('outdoor'); zone.scene.add(camera); gfx.setScene(zone.scene); zone.refresh(fresh());
  $('start').disabled = false; $('start').textContent = 'New game';
  if (load()) { $('continue').classList.remove('hide'); } else $('start').classList.add('primary');
  requestAnimationFrame(frame);
  if (!new URLSearchParams(location.search).has('lazy')) setTimeout(() => { ensureZone('house'); setTimeout(() => ensureZone('cave'), 200); }, 600);
}, 50));

// debugging / automated test hook
window.__gue = { game, player, gfx, zones, ensureZone, input, ui, get zone() { return zone; }, begin, clock };
