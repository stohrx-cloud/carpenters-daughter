// Pictures into 1/shots: phone first screens, the cart open, and the opening part-way through.
import { serve } from '../../tools/serve.mjs';
import { chromium } from '../../tools/pw.mjs';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const srv = await serve(path.resolve(here, '..', '..'));
const base = srv.url + '1/';
const out = path.resolve(here, '..', 'shots'); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
async function ctx(vp, intro = false) {
  const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
  if (!intro) await c.addInitScript(() => { try { sessionStorage.setItem('tcd1-seen', '1'); } catch (e) {} });
  return c;
}
const phone = { width: 390, height: 844 }, desk = { width: 1440, height: 900 };
for (const [vp, tag] of [[phone, '390'], [desk, '1440']]) {
  const c = await ctx(vp); const p = await c.newPage();
  for (const pg of ['index', 'shop', 'furniture', 'candles', 'piece/pink-desk']) {
    await p.goto(base + pg + '.html'); await p.waitForTimeout(1400);
    await p.screenshot({ path: `${out}/${tag}-${pg.replace('/', '-')}.jpg`, quality: 80 });
  }
  await p.goto(base + 'furniture.html'); await p.waitForTimeout(800);
  await p.click('[data-add="pink-desk"]', { force: true }); await p.click('[data-add="peonies"]', { force: true }).catch(() => {});
  await p.goto(base + 'piece/peonies.html'); await p.click('[data-buy="peonies"]'); await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${tag}-toast.jpg`, quality: 80 });
  await p.click('.bar-cart'); await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/${tag}-cart.jpg`, quality: 80 });
  await c.close();
  const ci = await ctx(vp, true); const pi = await ci.newPage();
  await pi.goto(base + 'index.html', { waitUntil: 'commit' });
  for (const t of [450, 900, 1600]) { await pi.waitForTimeout(t === 450 ? 450 : t - (t === 900 ? 450 : 900)); await pi.screenshot({ path: `${out}/${tag}-opening-${t}.jpg`, quality: 70 }); }
  await ci.close();
}
await browser.close(); await srv.close();
console.log('shots in', out);
