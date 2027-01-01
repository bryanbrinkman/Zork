// Shared helpers for the headless browser tests (software WebGL via SwiftShader/llvmpipe).
import { chromium } from 'playwright-core';
export async function open({ q = 'medium', w = 1280, h = 720, url = 'http://localhost:4173', touch = false, extra = '' } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  await page.goto(`${url}/?q=${q}${extra}`);
  await page.waitForFunction(() => window.__gue && !document.getElementById('start').disabled, null, { timeout: 180000 });
  return { browser, page, errors };
}
export const frames = (page, n = 3) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
export async function start(page) { await page.evaluate(() => { localStorage.removeItem('gue-save-v3'); return window.__gue.begin(null); }); await frames(page, 3); }
export async function goto(page, zone, x, z, yaw, pitch = 0) {
  await page.evaluate(async ([zone, x, z, yaw, pitch]) => { const g = window.__gue; if (g.zone.name !== zone) await g.game.onTravel(zone, [x, z, yaw]); g.player.place(x, z, yaw, g.zone); g.player.pitch = pitch; g.game.sync(); }, [zone, x, z, yaw, pitch]);
  await frames(page, 4);
}
