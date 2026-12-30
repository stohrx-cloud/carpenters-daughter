// node tools/acts.mjs [chrome|webkit]   a visit, as pictures in shots/: shop, a category, a piece, the cart, and the page-to-page move part-way through
import { chromium, webkit } from './pw.mjs';
import { serve } from './serve.mjs';
import fs from 'fs';
const eng = process.argv[2] || 'chrome';
const site = await serve();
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
  // press a picture and catch the move between the two pages
  const move = async (sel, n) => {
    await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
    const nav = p.waitForNavigation({ waitUntil: 'commit' });
    await p.locator(sel).first().click(); await nav;
    for (const t of [120, 260]) { await p.waitForTimeout(t === 120 ? 120 : 140); await snap(`${n}-move-${t}`); }
    await p.waitForLoadState('load'); await p.waitForTimeout(1100); await snap(`${n}-there`);
  };
  await p.goto(site.url + 'shop.html', { waitUntil: 'load' }); await p.waitForTimeout(1500); await snap('1-shop');
  await move('#furniture .cat-photo', '2-furniture');
  await p.click('#p-sage-nightstand [data-add]'); await p.waitForTimeout(700); await snap('3-toast');
  await move('#p-turquoise-console .piece-photo', '4-piece');
  await p.click('.pp [data-buy]'); await p.waitForTimeout(500); await snap('5-piece-added');
  await p.click('.pp [data-in-cart]'); await p.waitForTimeout(900); await snap('6-cart');
  await p.click('#cart-go'); await p.waitForTimeout(400); await snap('7-cart-checkout');
  for (let i = 0; i < 2; i++) { await p.click('#cart [data-remove]'); await p.waitForTimeout(150); }
  await p.waitForTimeout(400); await snap('8-cart-empty');
  await p.click('#cart [data-cart-close]'); await p.waitForTimeout(400);
  await p.locator('#news-form .button').scrollIntoViewIfNeeded(); await p.fill('#news-email', 'visitor@example.com'); await p.click('#news-form .button'); await p.waitForTimeout(300); await snap('9-sign-up');
  await ctx.close();
}
await b.close();
await site.close();
console.log(errs.length ? errs.join('\n') : 'no page errors');
