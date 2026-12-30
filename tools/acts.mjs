// node tools/acts.mjs [chrome|webkit]   the cart, the piece view, the categories and sorting, as pictures in shots/
import { chromium, webkit } from './pw.mjs';
import fs from 'fs';
const eng = process.argv[2] || 'chrome';
const base = 'file:///' + process.cwd().replace(/\\/g, '/') + '/';
fs.mkdirSync('shots', { recursive: true });
const b = eng === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const errs = [];
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('tcd-intro', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const snap = n => p.screenshot({ path: `shots/act-${eng}-${w}-${n}.jpg`, type: 'jpeg', quality: 80 });
  await p.goto(base + 'shop.html', { waitUntil: 'load' }); await p.waitForTimeout(1500);
  await p.click('#p-turquoise-console [data-add]'); await p.waitForTimeout(700); await snap('1-toast');
  await p.locator('#p-ribbon-boxes [data-add]').scrollIntoViewIfNeeded(); await p.click('#p-ribbon-boxes [data-add]');
  await p.locator('#p-peonies [data-add]').scrollIntoViewIfNeeded(); await p.click('#p-peonies [data-add]');
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
  await p.click('.top-cart'); await p.waitForTimeout(900); await snap('2-cart');
  await p.click('#cart [data-inc]'); await p.waitForTimeout(200);
  await p.click('#cart-go'); await p.waitForTimeout(400); await snap('3-cart-checkout');
  await p.click('#cart [data-cart-close]'); await p.waitForTimeout(500);
  await p.click('#p-turquoise-console [data-open]'); await p.waitForTimeout(900); await snap('4-sheet-in-cart');
  await p.click('#sheet-close'); await p.waitForTimeout(400);
  await p.click('#p-white-gold-cabinet [data-open]'); await p.waitForTimeout(900); await snap('5-sheet');
  await p.click('#sheet-close'); await p.waitForTimeout(400);
  await p.click('#cats a[data-cat="florals"]'); await p.waitForTimeout(1200); await snap('6-florals');
  await p.selectOption('#sort', { index: 1 }); await p.waitForTimeout(600); await snap('7-florals-low-high');
  await p.click('#cats a[data-cat=""]'); await p.waitForTimeout(600);
  await p.screenshot({ path: `shots/act-${eng}-${w}-8-all-low-high.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  // empty cart
  await p.click('.top-cart'); await p.waitForTimeout(600);
  for (let i = 0; i < 3; i++) { await p.click('#cart [data-remove]'); await p.waitForTimeout(150); }
  await p.waitForTimeout(400); await snap('9-cart-empty');
  await ctx.close();
}
await b.close();
console.log(errs.length ? errs.join('\n') : 'no page errors');
