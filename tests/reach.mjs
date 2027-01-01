// Flood-fills the walkable area of each zone on a 0.2 m grid and checks every destination is reachable on foot.
import { open, start, goto } from './lib.mjs';
const { browser, page } = await open({ q: 'low', w: 480, h: 270 });
await start(page);
const flood = (zone, from, targets) => page.evaluate(([from, targets]) => { const z = window.__gue.zone, S = 0.2, key = (i, j) => i + ',' + j, seen = new Set(), q = [[Math.round(from[0] / S), Math.round(from[1] / S)]]; seen.add(key(...q[0]));
  while (q.length && seen.size < 400000) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj, k = key(a, b); if (seen.has(k) || z.blocked(a * S, b * S, 0.32)) continue; seen.add(k); q.push([a, b]); } }
  return Object.fromEntries(Object.entries(targets).map(([n, [x, zz]]) => { let ok = false; for (let a = -3; a <= 3 && !ok; a++) for (let b = -3; b <= 3; b++) if (seen.has(key(Math.round(x / S) + a, Math.round(zz / S) + b))) { ok = true; break; } return [n, ok]; })); }, [from, targets]);
let bad = 0; const report = (name, r) => { for (const [k, v] of Object.entries(r)) { console.log((v ? '  ok   ' : '  FAIL ') + name + ': ' + k); if (!v) bad++; } };
report('outdoor', await flood('outdoor', [-15.5, 0.6], { mailbox: [-11.9, 2.3], 'front door': [-7.8, 0], window: [7.4, 1.6], 'north side': [0, -7], 'south side': [0, 7] }));
await goto(page, 'house', 4.9, 1.6, 0);
report('house', await flood('house', [4.9, 1.6], { table: [3.6, 1.5], hearth: [4.6, -2.0], calendar: [5.0, -0.2], 'lantern table': [-4.6, -2.4], 'trophy case': [-2.4, -2.5], rug: [-2.3, 2.0], 'nailed door': [-4.9, 0] }));
await goto(page, 'cave', -2.35, 2.15, 0); await page.evaluate(() => { window.__gue.game.s.flags.troll = 1; window.__gue.game.sync(); });
report('cave', await flood('cave', [-2.35, 2.15], { stairs: [-3.3, 2.8], casks: [2.6, -0.2], troll: [0.6, -14], 'east passage': [8.5, -17.4], 'west passage': [-7.9, -15.2], painting: [10, 15.4], easel: [8.9, 7.0], chimney: [10, 3.6] }));
console.log(bad ? `\n${bad} unreachable` : '\nEverything reachable'); await browser.close(); process.exit(bad ? 1 : 0);
