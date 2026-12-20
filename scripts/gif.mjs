// Records the assembly of a generated page as an animated GIF (for a README, a post or a client message).
// Usage: node scripts/gif.mjs <output-dir> [out.gif] [--width 720] [--lang pt]
// Needs Playwright + Chrome/Chromium and ffmpeg. Each step: its parts slide into place, then a short hold.
import { chromium } from 'playwright';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const width = +opt('--width', 720), lang = opt('--lang', '');
const dir = resolve(args[0] || '.');
const out = resolve(args[1] || join(dir, 'assembly.gif'));
const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await page.goto('file://' + join(dir, 'index.html') + (lang ? `#lang=${lang}` : ''));
await page.waitForFunction(() => window.__api, null, { timeout: 30000 });
await page.evaluate(() => { window.__stop(); document.getElementById('panel').style.display = 'none'; document.querySelector('#view .ctrl').style.display = 'none'; window.dispatchEvent(new Event('resize')); });
await page.waitForTimeout(300);
const tmp = mkdtempSync(join(tmpdir(), 'gif-'));
let n = 0;
const view = await page.$('#view');
const shot = async (times = 1) => { for (let k = 0; k < times; k++) await view.screenshot({ path: join(tmp, `f${String(n++).padStart(4, '0')}.png`) }); };
const steps = await page.evaluate(() => window.__D.items.reduce((s, f) => s + f.steps.length, 0));
await page.evaluate(() => { window.__api.goStep(null); window.__api.frame('iso'); window.__draw(); });
await shot(4);
for (let s = 1; s <= steps; s++) {
  await page.evaluate((s) => { window.__api.goStep(s); window.__draw(); }, s);
  for (const t of [0, 0.35, 0.7, 1]) { await page.evaluate((t) => { window.__api.state.anim = null; window.__api.apply(t); window.__draw(); }, t); await shot(); }
  await shot(2);
}
await page.evaluate(() => { window.__api.goStep(null); window.__api.frame('iso'); window.__draw(); });
await shot(8);
await browser.close();
// 5 frames per second, palette per file for clean colours
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '5', '-i', join(tmp, 'f%04d.png'),
  '-vf', `scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, '-loop', '0', out]);
rmSync(tmp, { recursive: true, force: true });
console.log(`✔ ${out} (${n} frames, ${steps} steps)`);
