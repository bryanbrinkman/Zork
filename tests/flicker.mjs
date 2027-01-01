// Renders consecutive frames from fixed viewpoints and reports frame-to-frame change (HUD hidden).
// Large isolated changes between adjacent frames indicate z-fighting, shadow acne or popping.
import { open, start, goto, frames } from './lib.mjs';
import fs from 'fs';
const out = process.argv[2] || 'shots/flicker'; fs.mkdirSync(out, { recursive: true });
const P = Math.PI, VIEWS = { front: ['outdoor', -11, -1.2, -P / 2 - 0.2, 0.1], roof: ['outdoor', -13, 6, -P / 2 + 0.5, 0.35], living: ['house', 0.6, 0.3, P / 2 + 0.2, -0.08], floor: ['house', -1, 2.4, P * 0.6, -0.6], cellar: ['cave', -2.3, 2.6, -P * 0.4, 0], gallery: ['cave', 4.2, 13.2, P, 0] };
const { browser, page } = await open({ q: process.env.Q || 'medium', w: 800, h: 450 });
await start(page);
await page.addStyleTag({ content: '#hud,#log,#tray,#prompt,#reticle,#touch{display:none!important}' });
await page.evaluate(() => { const s = window.__gue.game.s; s.items.lantern = 'inv'; s.seen = { west: 1, north: 1, south: 1, behind: 1, forest: 1, kitchen: 1, living: 1, cellar: 1, troll: 1, gallery: 1, studio: 1 }; window.__gue.gfx.grade.uniforms.grain.value = 0; });
for (const [name, v] of Object.entries(VIEWS)) {
  await page.evaluate((c) => { window.__gue.game.s.lit = c; }, v[0] === 'cave'); await goto(page, ...v); await frames(page, 3);
  for (let i = 0; i < 3; i++) { await page.screenshot({ path: `${out}/${name}-${i}.png`, timeout: 240000 }); await frames(page, 1); }
  console.log('captured', name);
}
await browser.close();
