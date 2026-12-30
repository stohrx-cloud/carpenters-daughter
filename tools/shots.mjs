// node tools/shots.mjs   full-page looks at three widths into shots/, plus the opening frame by frame
import { chromium } from './pw.mjs';
import fs from 'fs';
const base = 'file:///' + process.cwd().replace(/\\/g, '/') + '/';
fs.mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  await p.goto(base + 'index.html', { waitUntil: 'commit' });
  const t0 = Date.now();
  for (const t of [250, 700, 1200, 1700, 2000, 2300, 2700, 3400]) {
    await p.waitForTimeout(Math.max(0, t - (Date.now() - t0)));
    await p.screenshot({ path: `shots/intro-${w}-${String(t).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 70 });
  }
  await ctx.close();
}
for (const page of ['index', 'shop']) {
  for (const [w, h] of [[1440, 900], [768, 1024], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('tcd-intro', '1'); } catch (e) {} });
    const p = await ctx.newPage();
    await p.goto(base + page + '.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    await p.screenshot({ path: `shots/look-${page}-${w}-first.jpg`, type: 'jpeg', quality: 82 });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 400) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(150); }
    await p.waitForTimeout(1500);
    let i = 0;
    const step = h * (w > 700 ? 2 : 3);
    for (let y = 0; y < H; y += step) {
      await p.screenshot({ path: `shots/look-${page}-${w}-${String(i++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 78, fullPage: true, clip: { x: 0, y, width: w, height: Math.min(step, H - y) } });
    }
    console.log(page, w, H, i);
    await ctx.close();
  }
}
await b.close();
