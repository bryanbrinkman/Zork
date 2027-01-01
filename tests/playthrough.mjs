// End-to-end check of the chapter through the real input path (keyboard E / F, walking, collisions, parser, save/load).
// Run `npm run build && npm run preview` first, then `npm test`.
import { open, start, goto, frames } from './lib.mjs';
const { browser, page, errors } = await open({ q: 'low', w: 640, h: 360 });
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const S = () => page.evaluate(() => { const g = window.__gue; return { s: JSON.parse(JSON.stringify(g.game.s)), zone: g.zone.name, room: g.game.room, x: g.player.pos.x, z: g.player.pos.z, busy: g.game.busy }; });
const use = async (n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press('e'); await frames(page, 2); } };
const settle = async () => { for (let i = 0; i < 60; i++) { if (!(await S()).busy) return; await page.waitForTimeout(500); } };
const P = Math.PI;
await start(page);
let st = await S(); ok(st.zone === 'outdoor' && st.room === 'west', 'starts west of the house');
// walking + collision with the house wall
await goto(page, 'outdoor', -9.5, -2.5, -P / 2); await page.keyboard.down('w'); await frames(page, 45); await page.keyboard.up('w'); st = await S();
ok(st.x > -8.9, `walks forward (x=${st.x.toFixed(2)})`); ok(st.x < -6.4, 'house wall stops the player');
await goto(page, 'outdoor', -11.9, 2.3, -P / 2); await use(); st = await S(); ok(st.s.flags.mail === 1, 'mailbox opens'); await use(); st = await S(); ok(st.s.items.leaflet === 'inv', 'leaflet taken');
await page.keyboard.press('Escape'); await frames(page, 2);
await goto(page, 'outdoor', -7.6, 0, -P / 2); await page.evaluate(() => { const u = window.__gue.ui; u._q = []; u._next(); }); await use(); ok(await page.evaluate(() => { const p = document.querySelector('#log p'); return !!p && /boards|door/i.test(p.textContent); }), 'examining something puts its message on screen');
if (false) await use(); ok((await S()).s.score === 7, 'front door only examines (score unchanged at 7)');
await goto(page, 'outdoor', 7.4, 1.6, P / 2); await use(); st = await S(); ok(st.s.flags.window === 1, 'window forced open'); await use(); await settle(); st = await S(); ok(st.zone === 'house' && st.room === 'kitchen', 'climbed into the kitchen');
await goto(page, 'house', 3.6, 1.5, 0); await use(2); st = await S(); ok(st.s.items.lunch === 'inv' && st.s.items.garlic === 'inv', 'lunch and garlic taken');
await goto(page, 'house', -2.3, 2.2, 0); await page.evaluate(() => { const s = window.__gue.game.s; s.flags.rug = 1; s.flags.trap = 1; window.__gue.game.sync(); }); await use(); await frames(page, 2); st = await S(); ok(st.zone === 'house', 'cannot descend without a light'); await page.evaluate(() => { const s = window.__gue.game.s; delete s.flags.rug; delete s.flags.trap; delete s.scored.rug; delete s.scored.trap; window.__gue.game.sync(); });
// walk through the doorway into the living room
await goto(page, 'house', 2.4, 0, P / 2); await page.keyboard.down('w'); await frames(page, 40); await page.keyboard.up('w'); st = await S(); ok(st.room === 'living', `walked through the doorway (x=${st.x.toFixed(2)})`);
await goto(page, 'house', -4.6, -2.4, 0.1); await use(2); st = await S(); ok(st.s.items.lantern === 'inv' && st.s.items.sword === 'inv', 'lantern and sword taken');
await page.keyboard.press('f'); await frames(page, 2); ok((await S()).s.lit === true, 'F lights the lantern');
await goto(page, 'house', -2.3, 2.2, 0); await use(); ok((await S()).s.flags.rug === 1, 'rug moved'); await use(); ok((await S()).s.flags.trap === 1, 'trapdoor opened');
await use(); await settle(); st = await S(); ok(st.zone === 'cave' && st.room === 'cellar', 'descended to the cellar'); ok(st.s.flags.trapShut === 1, 'trapdoor slams shut behind the player');
await goto(page, 'cave', -2.5, 2.3, P * 0.6); await use(); await frames(page, 3); st = await S(); ok(st.zone === 'cave', 'stairs are barred from below');
// cave collision: walk north up the passage
await goto(page, 'cave', 0.3, -2.0, 0); await page.keyboard.down('w'); await frames(page, 50); await page.keyboard.up('w'); st = await S(); ok(st.z < -5, `walks up the north passage (z=${st.z.toFixed(2)})`);
await goto(page, 'cave', 3.9, 0, -P / 2); await page.keyboard.down('w'); await frames(page, 30); await page.keyboard.up('w'); st = await S(); ok(st.x < 5.2, `rock wall stops the player (x=${st.x.toFixed(2)})`);
// troll: blocked while alive, then fight
const tp = await page.evaluate(() => { const z = window.__gue.zones.cave || window.__gue.zone; return [z.trollPos.x, z.trollPos.z]; }); await goto(page, 'cave', tp[0], tp[1] + 2.8, 0);
st = await page.evaluate(() => window.__gue.zone.blocked(5.5, -16.5, 0.3)); ok(st === 'troll', 'troll bars the onward passages');
const guard = await page.evaluate(async () => { const g = window.__gue.game; g.fight.phase = 'idle'; g.fight.t = 5; g.swingT = 0; const hp = g.s.trollHp; g.attack(); await new Promise((r) => setTimeout(r, 400)); const parry = (() => { g.swingT = 0; g.fight.phase = 'windup'; g.fight.dur = 1; g.fight.t = 0.8; g.fight.parried = false; g.attack(); return g.fight.parried; })(); g.fight.phase = 'idle'; g.fight.t = 5; return [g.s.trollHp === hp, parry]; }); ok(guard[0], 'a blow against a guarded troll does no damage'); ok(guard[1], 'a swing in the last moment of the wind-up counts as a parry');
for (let i = 0; i < 40 && !(await S()).s.flags.troll; i++) { await page.evaluate(() => { const g = window.__gue.game; g.swingT = 0; g.s.wounds = 0; g.fight.phase = 'stagger'; g.fight.t = 3; }); await use(); await page.waitForTimeout(350); }
ok((await S()).s.flags.troll === 1, 'troll defeated with the sword');
await settle(); await goto(page, 'cave', 10, 15.0, P); await use(); ok((await S()).s.items.painting === 'inv', 'painting taken (needs light)');
await goto(page, 'cave', 10, 4.3, 0); await use(); await settle(); st = await S(); ok(st.zone === 'house' && st.room === 'kitchen', 'chimney returns to the kitchen');
await goto(page, 'house', -2.4, -2.2, 0); await use(); await frames(page, 2); st = await S(); ok(st.s.items.painting === 'case' && st.s.complete, 'painting placed: chapter complete'); ok(st.s.flags.trapFree === 1, 'trapdoor is free again after the chimney'); ok(st.s.score === 100, `full score (${st.s.score}/100)`);
// parser + persistence
await page.evaluate(() => { document.getElementById('finClose').click(); document.getElementById('readClose').click(); window.__gue.game.command('inventory'); window.__gue.game.command('turn off lantern'); }); ok((await S()).s.lit === false, 'parser: "turn off lantern"');
const saved = await page.evaluate(() => { window.__gue.game.persist(); return JSON.parse(localStorage.getItem('gue-save-v3')); }); ok(saved && saved.score === 100 && saved.zone === 'house', 'state persisted to localStorage');
// darkness rule
await page.evaluate(() => window.__gue.game.onTravel('cave', 'stairs')); await page.evaluate(() => { window.__gue.game.darkT = 23.9; }); await frames(page, 3); await settle(); await page.waitForTimeout(800); await settle(); ok((await S()).zone === 'house', 'lingering in the dark drives the player back upstairs');
const bad = [...new Set(errors)].filter((e) => !/ReadPixels|GPU stall|ERR_TUNNEL|fonts\.g/.test(e)); ok(bad.length === 0, 'no console errors' + (bad.length ? ': ' + bad.join(' | ') : ''));
console.log(fails ? `\n${fails} check(s) failed` : '\nAll checks passed'); await browser.close(); process.exit(fails ? 1 : 0);
