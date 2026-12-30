// node tools/opening.mjs [chrome|webkit]   frame times while the opening plays, and pictures of it in shots/
import { chromium, webkit } from './pw.mjs';
const which = process.argv[2] || 'chrome';
const b = which === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => {
    window.__f = []; let last = performance.now();
    (function tick(t) { window.__f.push(t - last); last = t; requestAnimationFrame(tick); })(last);
  });
  const p = await ctx.newPage();
  await p.goto('file:///' + process.cwd().replace(/\\/g, '/') + '/index.html', { waitUntil: 'commit' });
  const t0 = Date.now();
  for (const t of [1300, 1800, 2100, 2500]) {
    await p.waitForTimeout(Math.max(0, t - (Date.now() - t0)));
    if (which !== 'chrome' || process.argv[3]) await p.screenshot({ path: `shots/opening-${which}-${w}-${t}.jpg`, type: 'jpeg', quality: 70 });
  }
  await p.waitForTimeout(1500);
  const f = await p.evaluate(() => window.__f.slice(3));
  console.log(which, w, JSON.stringify({ frames: f.length, slow: f.filter(x => x > 34).length, worst: Math.round(Math.max(...f)) }));
  await ctx.close();
}
await b.close();
