// node tools/shots.mjs [intro] [page ...]   full-page looks at three widths into shots/; "intro" adds the opening frame by frame
// pages default to one of each kind: home, shop, a category, a tall piece, a wide piece, a small thing
import { chromium } from './pw.mjs';
import fs from 'fs';
import { serve } from './serve.mjs';
const site = await serve();
const base = site.url;
fs.mkdirSync('shots', { recursive: true });
const args = process.argv.slice(2);
const intro = args.includes('intro');
let pages = args.filter(a => a !== 'intro');
if (!pages.length) pages = ['index', 'shop', 'furniture', 'candles', 'piece/turquoise-console', 'piece/pink-desk', 'piece/twine-candles'];
const b = await chromium.launch({ channel: 'chrome' });
if (intro) {
  for (const [w, h] of [[1440, 900], [390, 844], [768, 1024], [1180, 820]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    await p.goto(base + 'index.html', { waitUntil: 'commit' });
    const t0 = Date.now();
    for (const t of [300, 600, 900, 1200, 1500, 1800, 2100, 2400, 2700, 3000, 3400, 4200]) {
      await p.waitForTimeout(Math.max(0, t - (Date.now() - t0)));
      await p.screenshot({ path: `shots/intro-${w}-${String(t).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 70 });
    }
    await ctx.close();
  }
}
for (const page of pages) {
  const name = page.replace('piece/', 'piece-');
  for (const [w, h] of [[1440, 900], [768, 1024], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('tcd-intro', '1'); } catch (e) {} });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(base + page + '.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    await p.screenshot({ path: `shots/look-${name}-${w}-first.jpg`, type: 'jpeg', quality: 82 });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 400) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(150); }
    await p.waitForTimeout(1500);
    let i = 0;
    const step = h * (w > 700 ? 2 : 3);
    for (let y = 0; y < H; y += step) {
      await p.screenshot({ path: `shots/look-${name}-${w}-${String(i++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 78, fullPage: true, clip: { x: 0, y, width: w, height: Math.min(step, H - y) } });
    }
    console.log(page, w, H, i, errs.length ? errs : '');
    await ctx.close();
  }
}
await b.close();
await site.close();
