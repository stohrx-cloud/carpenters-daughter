// node tools/shots.mjs   full-page looks at three widths into shots/
import { chromium } from './pw.mjs';
import fs from 'fs';
const url = 'file:///' + process.cwd().replace(/\\/g, '/') + '/index.html';
fs.mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
for (const [w, h] of [[1440, 900], [768, 1024], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1800);
  await p.screenshot({ path: `shots/look-${w}-first.jpg`, type: 'jpeg', quality: 82 });
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 400) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(150); }
  await p.waitForTimeout(1500);
  let i = 0;
  for (let y = 0; y < H; y += h * (w > 700 ? 2 : 3)) {
    await p.screenshot({ path: `shots/look-${w}-${String(i++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 78, fullPage: true, clip: { x: 0, y, width: w, height: Math.min(h * (w > 700 ? 2 : 3), H - y) } });
  }
  console.log(w, H, i);
  await ctx.close();
}
await b.close();
