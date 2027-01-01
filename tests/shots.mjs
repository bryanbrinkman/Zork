// Usage: node tests/shots.mjs <quality> <outdir> [name ...]   — renders named viewpoints to PNG.
import { open, start, goto, frames } from './lib.mjs';
import fs from 'fs';
const [q = 'high', out = 'shots', ...only] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const P = Math.PI;
const SHOTS = {
  title: null,
  start: ['outdoor', -15.5, 0.6, -P / 2, 0.05],
  front: ['outdoor', -10.5, -1.6, -P / 2 - 0.25, 0.12],
  mailbox: ['outdoor', -12.2, 3.4, -P / 2 - 0.75, -0.12],
  north: ['outdoor', -7, -11, -P * 0.78, 0.1],
  behind: ['outdoor', 10.5, 3.5, P / 2 + 0.35, 0.05],
  forest: ['outdoor', 2.5, -26, 0.2, 0.2],
  sunward: ['outdoor', 14, -6, P * 0.72, 0.25],
  kitchen: ['house', 5.0, 1.2, P / 2 + 0.3, -0.05],
  kitchen2: ['house', 1.9, 2.6, -P * 0.25, -0.05],
  living: ['house', 0.6, 0.3, P / 2 + 0.2, -0.08],
  living2: ['house', -4.9, 2.6, -P * 0.3, -0.05],
  case: ['house', -2.4, -1.4, 0.0, 0.0],
  cellar: ['cave', -2.35, 2.15, -P * 0.45, 0.0],
  cellar2: ['cave', 3.0, -1.9, P * 0.62, 0.05],
  cellar3: ['cave', 1.2, 0.6, P * 0.5, 0.1],
  passage: ['cave', 0.3, -6, 0, 0.0],
  troll: ['cave', 0.4, -12.4, 0.0, 0.05],
  casks: ['cave', 1.9, -0.3, -P / 2 - 0.1, -0.15],
  mbox: ['outdoor', -12.3, 2.9, -P / 2 - 0.55, -0.22],
  crow: ['outdoor', -9.5, 2.5, -P / 2 + 0.25, 0.62],
  troll2: ['cave', 0.6, -14.1, 0.0, 0.08],
  troll3: ['cave', 2.6, -15.2, P * 0.28, 0.05],
  chairs: ['house', 2.3, 1.9, -P * 0.42, -0.28],
  gallery: ['cave', 9.2, 10.6, P - 0.1, 0.0],
  gdoorN: ['cave', 11.5, 15.6, 0.3, 0.0],
  gdoorE: ['cave', 12.8, 14.6, P / 2 - 0.2, 0.0],
  gwall: ['cave', 6.5, 18.3, P, 0.0],
  studio: ['cave', 10.4, 7.6, 0.25, 0.0],
};
const { browser, page, errors } = await open({ q, w: +(process.env.W || 1280), h: +(process.env.H || 720) });
const t0 = Date.now();
if (!only.length || only.includes('title')) { await frames(page, 5); await page.screenshot({ path: `${out}/title.png`, timeout: 240000 }); }
await start(page);
await page.evaluate(() => { const s = window.__gue.game.s; s.items.lantern = 'inv'; s.lit = true; s.flags.window = 1; s.flags.mail = 1; s.seen = { west: 1, north: 1, south: 1, behind: 1, forest: 1, kitchen: 1, living: 1, cellar: 1, troll: 1, gallery: 1, studio: 1 }; document.getElementById('log').textContent = ''; });
for (const [name, v] of Object.entries(SHOTS)) {
  if (!v || (only.length && !only.includes(name))) continue;
  await page.evaluate((cave) => { const s = window.__gue.game.s; s.lit = cave; }, v[0] === 'cave');
  await goto(page, ...v); await frames(page, 2);
  await page.screenshot({ path: `${out}/${name}.png`, timeout: 240000 }); console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
