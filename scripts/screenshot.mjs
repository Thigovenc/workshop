// Takes screenshots of a generated viewer to check the result visually.
// Usage: node scripts/screenshot.mjs <output-dir> [prefix]
// Needs Playwright + Chrome/Chromium. The HTML embeds three.js, so this works offline.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] || '.');
const prefix = process.argv[3] || 'shot';
const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto('file://' + join(dir, 'index.html'));
await page.waitForFunction(() => window.__api, null, { timeout: 20000 });
await page.evaluate(() => window.__stop());
const snap = async (name) => { await page.evaluate(() => window.__draw()); await page.screenshot({ path: join(dir, `${prefix}-${name}.png`) }); };

await snap('1-overview');
await page.fill('#explode', '0.8'); await page.dispatchEvent('#explode', 'input');
await page.click('[data-tab="parts"]');
await snap('2-exploded');
await page.fill('#explode', '0'); await page.dispatchEvent('#explode', 'input');
await page.click('[data-tab="assembly"]');
const steps = await page.$$eval('[data-step]', (els) => els.length);
await page.click(`[data-step="${Math.min(3, steps)}"]`);
await snap('3-step');
await page.click('#sAll');
await page.click('[data-tab="cutting"]');
await snap('4-cutting');
await page.click('[data-tab="project"]');
await page.click('[data-cam="top"]');
await snap('5-plan');
console.log(errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
