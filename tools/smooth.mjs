// node tools/smooth.mjs [chrome|webkit]   scrolls each kind of page and reports slow frames and layout shifts
import { chromium, webkit } from './pw.mjs';
import { serve } from './serve.mjs';
const which = process.argv[2] || 'chrome';
const site = await serve();
const b = which === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
for (const page of ['index.html', 'shop.html', 'furniture.html', 'piece/turquoise-console.html']) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('tcd-intro', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(site.url + page, { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => new Promise(done => {
    let cls = 0;
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
    const H = document.documentElement.scrollHeight - innerHeight, frames = []; let last = performance.now(), y = 0;
    function step(t) {
      frames.push(t - last); last = t; y += 28; scrollTo({ top: y, behavior: 'instant' });
      if (y < H) requestAnimationFrame(step); else setTimeout(() => done({ n: frames.length, slow: frames.filter(f => f > 34).length, worst: Math.round(Math.max(...frames.slice(2))), cls: +cls.toFixed(4) }), 300);
    }
    requestAnimationFrame(step);
  }));
  console.log(which, page, w, JSON.stringify(r));
  await ctx.close();
}
await b.close();
await site.close();
