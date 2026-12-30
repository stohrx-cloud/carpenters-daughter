// Walks the shop in Chrome: cart, width filter, sorting, piece page, page-to-page glide, console errors.
import { serve } from '../../tools/serve.mjs';
import { chromium, webkit } from '../../tools/pw.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const srv = await serve(root);
const base = srv.url + '1/';
const browser = process.argv[2] === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  console.log('--', vp.width);
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('tcd1-seen', '1'); } catch (e) {} });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('requestfailed', r => errs.push('failed ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  await page.goto(base + 'index.html');
  await page.click('[data-buy="turquoise-console"]');
  ok(await page.textContent('#cart-count') === '1', 'home: add featured piece -> count 1');
  ok(await page.textContent('[data-buy="turquoise-console"]') === 'In your cart', 'home: button says In your cart');
  await page.click('.bar-cart');
  await page.waitForTimeout(700);
  ok(await page.isVisible('#cart .cart-row'), 'cart opens with a row');
  ok((await page.textContent('#cart-sum')) === '$485', 'cart subtotal $485');
  await page.click('#cart-go');
  ok((await page.textContent('#cart-note')).includes('not switched on'), 'checkout says sample');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  ok(!(await page.evaluate(() => document.getElementById('cart').open)), 'Escape closes the cart');
  await page.locator('#fit-range').fill('30');
  const fit = await page.textContent('#fit-count');
  ok(fit.startsWith('7 of 15'), 'home fit at 30 in: ' + fit);
  await page.goto(base + 'furniture.html');
  await page.locator('#fit-range').fill('24');
  ok(await page.textContent('#count') === '4', 'furniture filter at 24 -> 4 pieces');
  await page.locator('#fit-range').fill('60');
  await page.selectOption('#sort', 'high');
  const first = await page.getAttribute('#grid > .card:first-child', 'data-price');
  ok(first === '640', 'sort high first $' + first);
  ok(await page.evaluate(() => document.querySelector('#grid > .card').classList.contains('is-first')), 'first card marked');
  await page.click('[data-add="white-gold-cabinet"]', { force: true });
  ok(await page.textContent('#cart-count') === '2', 'quick add -> count 2');
  await page.click('#grid > .card:nth-child(2) .card-photo');
  await page.waitForLoadState('load');
  ok(page.url().includes('/piece/'), 'card opens piece page');
  const vt = await page.evaluate(() => document.documentElement.classList.contains('vt'));
  console.log('     glide on arrival:', vt);
  await page.goto(base + 'piece/peonies.html');
  await page.click('[data-buy="peonies"]');
  await page.click('[data-buy="peonies"]');
  await page.click('.bar-cart'); await page.waitForTimeout(600);
  ok((await page.textContent('#cart-sum')) === '$1,201', 'cart total after 2 peonies: ' + await page.textContent('#cart-sum'));
  await page.click('[data-dec="peonies"]');
  ok((await page.textContent('#cart-sum')) === '$1,163', 'minus one peony');
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.href));
  ok(errs.length === 0, 'no console/network errors ' + errs.slice(0, 5).join(' | '));
  await ctx.close();
}
// every link on every page resolves
const ctx = await browser.newContext(); const page = await ctx.newPage();
const seen = new Set(), bad = [];
const pages = ['index.html', 'shop.html', 'furniture.html', 'gifts.html', 'florals.html', 'home-decor.html', 'candles.html', 'piece/pink-desk.html'];
for (const p of pages) {
  await page.goto(base + p);
  for (const h of await page.evaluate(() => [...document.querySelectorAll('a[href], img[src]')].map(a => a.href || a.currentSrc || a.src))) {
    const u = h.split('#')[0]; if (seen.has(u) || !u.startsWith(srv.url)) continue; seen.add(u);
    const r = await page.request.get(u); if (r.status() !== 200) bad.push(r.status() + ' ' + u);
  }
}
ok(bad.length === 0, `links and images: ${seen.size} checked ${bad.slice(0, 5).join(' ')}`);
await browser.close(); await srv.close();
