// node tools/opening.mjs [chrome|webkit] [shots]   frame times while the opening plays; add "shots" for pictures of it in shots/ (taking them slows frames)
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
  for (const t of [900, 1500, 2100, 2500, 2900, 3300]) {
    await p.waitForTimeout(Math.max(0, t - (Date.now() - t0)));
    if (process.argv[3]) await p.screenshot({ path: `shots/opening-${which}-${w}-${t}.jpg`, type: 'jpeg', quality: 70 });
  }
  await p.waitForTimeout(1200);
  const f = await p.evaluate(() => window.__f.slice(3));
  let at = 0; const when = []; f.forEach(x => { at += x; if (x > 34) when.push(Math.round(at) + ':' + Math.round(x)); });
  console.log(which, w, JSON.stringify({ frames: f.length, slow: when.length, worst: Math.round(Math.max(...f)), when }));
  await ctx.close();
}
await b.close();
