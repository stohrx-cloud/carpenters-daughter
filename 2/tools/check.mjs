// Checks 2/ in a real browser: the piece picker, the cart, a category link, no script, reduced motion.
// Run: node 2/tools/check.mjs [chrome|webkit]   (pictures go to 2/shots/)
import { chromium, webkit } from '../../tools/pw.mjs';
import { serve } from '../../tools/serve.mjs';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const shots = path.resolve(here, '..', 'shots');
fs.mkdirSync(shots, { recursive: true });
const which = process.argv[2] || 'chrome';

const server = await serve(root);
const url = server.url + '2/';
const browser = which === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
let bad = 0;
const ok = (cond, what) => { console.log((cond ? '  ok   ' : '  FAIL ') + what); if (!cond) bad++; };

try {
  for (const width of [1440, 390]) {
    console.log(`${which} ${width}px`);
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(shots, `${which}-${width}-first.jpg`), quality: 80 });

    await page.locator('#finished').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    await page.click('[data-pick="mustard-armchair"]');
    await page.waitForTimeout(700);
    ok(await page.getAttribute('[data-pick="mustard-armchair"]', 'aria-current') === 'true', 'the chosen name is marked');
    ok((await page.textContent('#fact-price')).trim() === '$380', 'the price follows the choice');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.disc')).backgroundColor) === 'rgb(223, 185, 99)', 'the disc takes the mustard paint');
    ok(await page.evaluate(() => document.querySelector('.arch-in.is-on').dataset.slug) === 'mustard-armchair', 'the arch shows the armchair');
    ok(await page.evaluate(() => { const i = document.querySelector('.arch-in.is-on img'); return i.complete && i.naturalWidth > 0; }), 'its photo has loaded');
    ok(page.url() === url, 'choosing a name stays on the page');
    await page.screenshot({ path: path.join(shots, `${which}-${width}-picked.jpg`), quality: 80 });

    await page.click('#fact-buy');
    await page.waitForTimeout(300);
    ok((await page.textContent('#cart-count')).trim() === '1', 'Add to cart puts it in the cart');
    ok(await page.isDisabled('#fact-buy'), 'a one-of-a-kind piece cannot be added twice');
    ok(await page.isVisible('#toast'), 'the toast says so');
    await page.click('[data-pick="pink-desk"]');
    await page.waitForTimeout(200);
    ok(!(await page.isDisabled('#fact-buy')) && (await page.textContent('#fact-buy')).trim() === 'Add to cart', 'another piece can be added');
    await page.click('[data-pick="mustard-armchair"]');
    await page.waitForTimeout(200);
    ok((await page.textContent('#fact-buy')).trim() === 'In your cart', 'coming back to it shows it is in the cart');

    await page.click('#toast [data-cart-open]');
    await page.waitForTimeout(600);
    ok(await page.evaluate(() => document.getElementById('cart').open), 'the cart opens');
    ok(await page.locator('.cart-row').count() === 1, 'with one piece in it');
    ok(await page.evaluate(() => document.querySelector('.cart-row img').naturalWidth > 0), 'and its picture');
    await page.screenshot({ path: path.join(shots, `${which}-${width}-cart.jpg`), quality: 80 });
    await page.click('[data-cart-close]');
    await page.waitForTimeout(400);

    await page.locator('#news-form').scrollIntoViewIfNeeded();
    await page.click('#news-form button');
    ok((await page.textContent('#news-status')).includes('email'), 'the sign-up asks for an email');

    for (const n of ['#finished', '#shop', '#about', '.c-news', '.c-made']) {
      await page.locator(n).scrollIntoViewIfNeeded();
    }
    await page.waitForTimeout(1500);
    const hidden = await page.evaluate(() => [...document.querySelectorAll('[data-in]')].filter(e => +getComputedStyle(e).opacity < 0.99).length);
    ok(hidden === 0, `every part has arrived after scrolling (${hidden} still hidden)`);

    await page.click('.k-furniture');
    await page.waitForURL(/furniture\.html$/, { timeout: 5000 }).catch(() => {});
    ok(page.url().endsWith('/furniture.html'), 'a category picture opens its page');
    ok((await page.textContent('#cart-count')).trim() === '1', 'the shop pages share the same cart');
    await page.goBack();
    await page.waitForTimeout(800);
    ok(page.url() === url, 'back returns here');

    ok(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await ctx.close();
  }

  for (const mode of ['noscript', 'reduce']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: mode !== 'noscript', reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const dim = await page.evaluate(() => [...document.querySelectorAll('[data-in], [data-load], [data-line], .cell')].filter(e => +getComputedStyle(e).opacity < 0.99 || getComputedStyle(e).transform !== 'none').length);
    ok(dim === 0, `${mode}: everything is in place at once (${dim} not)`);
    await page.screenshot({ path: path.join(shots, `${which}-${mode}.jpg`), quality: 70, fullPage: true });
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
