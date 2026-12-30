// node tools/check.mjs [chrome|webkit]   walks both pages and reports anything broken; a few pictures go into shots/
import { chromium, webkit } from './pw.mjs';
import fs from 'fs';
const which = process.argv[2] || 'chrome';
const base = 'file:///' + process.cwd().replace(/\\/g, '/') + '/';
fs.mkdirSync('shots', { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const b = which === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const SEQ = '[data-seq] > *, [data-seq] .grid > *, [data-seq] .tiles > *, [data-seq] .find-cards > *, [data-reveal], .hero-words > *, .hero-photo img';
const TOTAL = 35, KINDS = { furniture: 15, gifts: 4, florals: 8, decor: 4, candles: 4 };

// opts.intro leaves the opening animation on; every other check starts with it already seen
async function open(page, w, h, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: opts.dpr || 1, reducedMotion: opts.reduce ? 'reduce' : 'no-preference', javaScriptEnabled: opts.js !== false, hasTouch: !!opts.touch });
  if (!opts.intro) await ctx.addInitScript(() => { try { sessionStorage.setItem('tcd-intro', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + page, { waitUntil: opts.intro ? 'commit' : 'load' });
  if (!opts.intro) await p.waitForTimeout(1700);
  return { p, ctx, errs };
}
async function walk(p) {
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(110); }
  await p.waitForTimeout(1900);
}
const grids = p => p.evaluate(() => [...document.querySelectorAll('.grid, .tiles')].filter(g => g.getClientRects().length).map(g => {
  const box = g.getBoundingClientRect(), gap = parseFloat(getComputedStyle(g).columnGap);
  const cards = [...g.children].map(c => { const r = c.getBoundingClientRect(); const ph = c.querySelector('.piece-photo, .tile-photo').getBoundingClientRect(); const cap = c.querySelector('figcaption'); return { l: r.left, r: r.right, t: r.top, b: r.bottom, pw: ph.width, ph: ph.height, over: cap ? cap.scrollHeight > cap.clientHeight + 1 : false }; });
  const area = cards.reduce((s, c) => s + (c.r - c.l + gap) * (c.b - c.t + gap), 0);
  return { id: g.parentElement.id, n: cards.length, fill: area / ((box.width + gap) * (box.height + gap)), past: cards.filter(c => c.l < box.left - 1 || c.r > box.right + 1).length,
    tiny: cards.filter(c => c.pw < 100 || c.ph < 100).length, over: cards.filter(c => c.over).length,
    overlap: cards.some((a, i) => cards.some((c, j) => j > i && a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1)) };
}));
function judge(list, where) {
  for (const g of list) {
    ok(Math.abs(g.fill - 1) < 0.012, `${where}: ${g.id} grid has a hole or a short row (filled ${(g.fill * 100).toFixed(1)}%)`);
    ok(g.past === 0, `${where}: ${g.id} a card runs past the edge`);
    ok(g.tiny === 0, `${where}: ${g.id} a photo collapsed`);
    ok(g.over === 0, `${where}: ${g.id} a caption is cut`);
    ok(!g.overlap, `${where}: ${g.id} cards overlap`);
  }
}
const titlesOver = p => p.evaluate(() => [...document.querySelectorAll('.title span')].filter(s => { if (!s.getClientRects().length) return false; const range = document.createRange(); range.selectNodeContents(s); return new Set([...range.getClientRects()].map(q => Math.round(q.top))).size > 2; }).length);

// ---------- the home page's first screen at eight sizes ----------
for (const [w, h] of [[1440, 900], [1920, 1080], [1280, 720], [1100, 800], [1024, 768], [768, 1024], [390, 844], [360, 640]]) {
  const { p, ctx, errs } = await open('index.html', w, h);
  const m = await p.evaluate(() => {
    const h1 = document.querySelector('h1'), r = h1.getBoundingClientRect(), box = document.querySelector('.hero-words').getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents(h1);
    const lines = new Set([...range.getClientRects()].map(q => Math.round(q.top))).size;
    const btn = document.querySelector('.hero .button').getBoundingClientRect();
    const photos = [...document.querySelectorAll('.hero-photo')].map(e => { const q = e.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height), Math.round(q.top)]; });
    const cart = document.querySelector('.top-cart').getBoundingClientRect();
    return { lines, h1: [r.left, r.right], box: [box.left, box.right], btnBottom: btn.bottom, photos, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight, cart: [cart.left, cart.right, cart.height],
      bar: !!document.querySelector('.notice'), veil: getComputedStyle(document.querySelector('.veil')).display,
      broken: [...document.images].filter(i => i.id !== 'sheet-img' && i.complete && !i.naturalWidth).length };
  });
  ok(m.sw <= m.iw, `${w}: sideways scroll ${m.sw} > ${m.iw}`);
  ok(m.lines <= 2, `${w}: the name takes ${m.lines} lines`);
  ok(m.h1[0] >= m.box[0] - 1 && m.h1[1] <= m.box[1] + 1, `${w}: the name runs outside its column`);
  ok(m.btnBottom <= m.ih, `${w}x${h}: Shop button below the first screen (${Math.round(m.btnBottom)})`);
  ok(m.photos.every(q => q[0] > 120 && q[1] > 180), `${w}: a first-screen photo is too small ${JSON.stringify(m.photos)}`);
  ok(m.photos.some(q => q[2] < m.ih - 80), `${w}x${h}: no photo on the first screen`);
  ok(m.cart[0] >= 0 && m.cart[1] <= m.iw && m.cart[2] >= 24, `${w}: the Cart button is off the screen`);
  ok(!m.bar, `${w}: the sample bar is back`);
  ok(m.veil === 'none', `${w}: the opening cover shows on a later visit`);
  ok(m.broken === 0, `${w}: ${m.broken} broken images`);
  ok(errs.length === 0, `${w}: errors ${errs.join(' | ')}`);
  await ctx.close();
}

// ---------- every grid is full on both pages: no holes, no card past the edge, captions fit ----------
for (const w of [1920, 1440, 1280, 1100, 900, 768, 700, 699, 390, 360]) {
  for (const page of ['index.html', 'shop.html']) {
    const { p, ctx, errs } = await open(page, w, 900);
    await walk(p);
    judge(await grids(p), `${page} ${w}`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${page} ${w}: sideways scroll after walking the page`);
    ok(await titlesOver(p) === 0, `${page} ${w}: a title runs over two lines`);
    if (page === 'shop.html') {
      // each category on its own, then each sort order, must also leave full rows
      for (const k of Object.keys(KINDS)) {
        await p.evaluate(k => document.querySelector(`#cats a[data-cat="${k}"]`).click(), k); await p.waitForTimeout(120);
        const g = await grids(p);
        ok(g.length === 1 && g[0].n === KINDS[k], `shop ${w}: ${k} alone shows ${g.map(x => x.n)} `);
        judge(g, `shop ${w} ${k} alone`);
      }
      await p.evaluate(() => document.querySelector('#cats a[data-cat=""]').click());
      for (const i of [1, 2, 0]) {
        await p.selectOption('#sort', { index: i }); await p.waitForTimeout(120);
        judge(await grids(p), `shop ${w} sort ${i}`);
      }
      const bar = await p.evaluate(() => { const c = document.querySelector('.shop-bar').getBoundingClientRect(); return [...document.querySelectorAll('#cats a, .sort')].every(e => { const r = e.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= innerWidth - 4 && r.height >= 30; }); });
      ok(bar, `shop ${w}: a category or the sort box is cut off or too small to press`);
    }
    ok(errs.length === 0, `${page} ${w}: errors ${errs.join(' | ')}`);
    await ctx.close();
  }
}

// ---------- the shop: cart, piece view, categories, sorting (desktop + phone) ----------
for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
  const { p, ctx, errs } = await open('shop.html', w, h, { touch });
  const count = () => p.locator('#cart-count').innerText();
  const sum = () => p.locator('#cart-sum').innerText();
  const isOpen = id => p.locator(id).evaluate(d => d.open);
  const add = async s => { await p.locator(`#p-${s} [data-add]`).scrollIntoViewIfNeeded(); await p.locator(`#p-${s} [data-add]`).click(); };
  ok(await count() === '0', `${w}: cart does not start empty`);
  ok(await p.locator('#cats a[aria-current="true"]').getAttribute('data-cat') === '', `${w}: All is not the starting category`);
  ok(await p.locator('.piece').count() === TOTAL, `${w}: shop does not list ${TOTAL} pieces`);
  // adding
  await add('sage-nightstand');
  ok(await count() === '1', `${w}: count after one add is ${await count()}`);
  ok(await p.locator('#p-sage-nightstand [data-add]').getAttribute('aria-pressed') === 'true', `${w}: plus did not press`);
  ok(await p.locator('#toast').isVisible() && (await p.locator('#toast-text').innerText()).includes('Sage green nightstand'), `${w}: no "added" message`);
  const tr = await p.locator('#toast').boundingBox();
  ok(tr && tr.x >= 0 && tr.x + tr.width <= w && tr.y + tr.height <= h, `${w}: the "added" message is off the screen`);
  await add('small-jar-candles'); await add('small-jar-candles');   // second press opens the cart instead of adding twice
  await p.waitForTimeout(700);
  ok(await isOpen('#cart'), `${w}: pressing a piece already in the cart did not open the cart`);
  ok(await count() === '2', `${w}: count should be 2, is ${await count()}`);
  // the drawer
  const box = await p.evaluate(() => { const r = document.querySelector('#cart').getBoundingClientRect(), g = document.querySelector('#cart-go').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, iw: innerWidth, ih: innerHeight, go: g.bottom, sw: document.documentElement.scrollWidth }; });
  ok(Math.abs(box.r - box.iw) < 1 && box.l >= 0 && box.t === 0 && Math.abs(box.b - box.ih) < 1, `${w}: the cart does not sit on the right edge, full height ${JSON.stringify(box)}`);
  ok(box.go <= box.ih, `${w}: Checkout is below the screen`);
  ok(await p.locator('#cart .cart-row').count() === 2, `${w}: cart rows`);
  ok(await sum() === '$207', `${w}: subtotal ${await sum()}, expected $207`);
  ok(await p.locator('#cart .cart-row').first().locator('[data-inc]').count() === 0, `${w}: a one-of-a-kind piece has a quantity stepper`);
  await p.locator('#cart [data-inc]').click(); await p.locator('#cart [data-inc]').click();
  ok(await sum() === '$231' && await count() === '4', `${w}: after two more candles ${await sum()} / ${await count()}`);
  await p.locator('#cart [data-dec]').click();
  ok(await sum() === '$219' && await count() === '3', `${w}: after taking one back ${await sum()} / ${await count()}`);
  await p.locator('#cart-go').click();
  ok((await p.locator('#cart-note').innerText()).includes('sample shop'), `${w}: Checkout does not say it is a sample`);
  await p.screenshot({ path: `shots/${which}-cart-${w}.jpg`, type: 'jpeg', quality: 80 });
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok(!(await isOpen('#cart')), `${w}: Escape did not close the cart`);
  // the page behind does not jump when the cart opens and closes
  await p.evaluate(() => scrollTo({ top: 600, behavior: 'instant' })); await p.waitForTimeout(200);
  const spot = () => p.evaluate(() => { const r = document.querySelector('#p-pink-desk').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)]; });
  const before = await spot();
  await p.evaluate(() => document.querySelector('.top-cart').click()); await p.waitForTimeout(600);
  const during = await spot();
  ok(await p.evaluate(() => getComputedStyle(document.documentElement).overflowY === 'hidden'), `${w}: the page still scrolls behind the cart`);
  await p.locator('#cart [data-cart-close]').click(); await p.waitForTimeout(500);
  const after = await spot();
  ok(String(before) === String(during) && String(before) === String(after), `${w}: the page jumps when the cart opens (${before} / ${during} / ${after})`);
  ok(await p.evaluate(() => getComputedStyle(document.documentElement).overflowY !== 'hidden'), `${w}: the page stays stuck after the cart closes`);
  // the cart survives a reload and shows on the home page too
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(900);
  ok(await count() === '3', `${w}: cart lost on reload (${await count()})`);
  ok(await p.locator('#p-small-jar-candles [data-add]').getAttribute('aria-pressed') === 'true', `${w}: plus not pressed after reload`);
  // piece view
  await p.locator('#p-mustard-armchair .piece-photo').scrollIntoViewIfNeeded();
  await p.locator('#p-mustard-armchair .piece-photo').click(); await p.waitForTimeout(800);
  ok(await isOpen('#sheet'), `${w}: piece view did not open`);
  ok((await p.locator('#sheet-name').innerText()) === 'Mustard armchair' && (await p.locator('#sheet-price').innerText()) === '$380', `${w}: piece view name or price wrong`);
  ok((await p.locator('#sheet-kind').innerText()).toLowerCase().includes('one of a kind'), `${w}: furniture should read one of a kind`);
  ok((await p.locator('#sheet-desc').innerText()).length > 20 && (await p.locator('#sheet-size').innerText()).includes('in'), `${w}: piece view has no description or size`);
  const fits = await p.evaluate(() => { const d = document.querySelector('#sheet'), r = d.getBoundingClientRect(), ph = document.querySelector('.sheet-photo').getBoundingClientRect(), x = document.querySelector('#sheet-close').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 && ph.height > 150 && x.top >= r.top && x.right <= r.right && d.scrollWidth <= d.clientWidth + 1; });
  ok(fits, `${w}: piece view does not fit the screen`);
  ok(await p.evaluate(() => { const d = document.querySelector('#sheet').getBoundingClientRect(), i = document.querySelector('#sheet-img').getBoundingClientRect(), a = document.querySelector('#sheet-add').getBoundingClientRect(); return i.top >= d.top - 1 && a.bottom <= d.bottom + 1 && a.top > d.top; }), `${w}: piece view does not open at the top of its photo with Add to cart in reach`);
  await p.screenshot({ path: `shots/${which}-piece-${w}.jpg`, type: 'jpeg', quality: 80 });
  await p.locator('#sheet-add').scrollIntoViewIfNeeded();
  ok(await p.evaluate(() => { const a = document.querySelector('#sheet-add').getBoundingClientRect(), r = document.querySelector('#sheet').getBoundingClientRect(); return a.bottom <= r.bottom + 1 && a.top >= r.top; }), `${w}: Add to cart cannot be reached in the piece view`);
  await p.locator('#sheet-add').click();
  ok((await p.locator('#sheet-add').innerText()).toLowerCase() === 'in your cart' && await p.locator('#sheet-add').isDisabled(), `${w}: a one-of-a-kind piece can be added twice`);
  ok(await count() === '4', `${w}: count after adding from the piece view ${await count()}`);
  await p.locator('#sheet-cart').click(); await p.waitForTimeout(700);
  ok(await isOpen('#cart') && !(await isOpen('#sheet')), `${w}: View cart did not swap the piece view for the cart`);
  for (let i = 0; i < 3; i++) { await p.locator('#cart [data-remove]').first().click(); await p.waitForTimeout(120); }
  ok(await count() === '0' && await p.locator('#cart-empty').isVisible() && await p.locator('#cart-foot').isHidden(), `${w}: emptied cart does not show its empty state`);
  await p.locator('#cart [data-cart-close]').click(); await p.waitForTimeout(400);
  ok(await p.locator('#p-sage-nightstand [data-add]').getAttribute('aria-pressed') === 'false', `${w}: plus stays pressed after removing`);
  await p.locator('#p-peonies .piece-photo').scrollIntoViewIfNeeded();
  await p.locator('#p-peonies .piece-photo').click(); await p.waitForTimeout(500);
  await p.locator('#sheet-add').click();
  ok((await p.locator('#sheet-add').innerText()).toLowerCase() === 'add another' && await p.locator('#sheet-add').isEnabled(), `${w}: a small thing should offer Add another`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(!(await isOpen('#sheet')), `${w}: Escape did not close the piece view`);
  // categories
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(200);
  await p.locator('#cats a[data-cat="florals"]').click(); await p.waitForTimeout(900);
  const fl = await p.evaluate(() => ({ shown: [...document.querySelectorAll('[data-kind]')].filter(s => s.getClientRects().length).map(s => s.dataset.kind), cards: [...document.querySelectorAll('.piece')].filter(c => c.getClientRects().length).length, hash: location.hash, cur: document.querySelector('#cats a[aria-current="true"]').dataset.cat, title: [...document.querySelectorAll('.kind .title')].filter(t => t.getClientRects().length).length, top: document.querySelector('#florals .grid').getBoundingClientRect().top }));
  ok(String(fl.shown) === 'florals' && fl.cards === 8, `${w}: Florals shows ${fl.shown} with ${fl.cards} cards`);
  ok(fl.hash === '#florals' && fl.cur === 'florals', `${w}: address or marked category wrong (${fl.hash}, ${fl.cur})`);
  ok(fl.title === 0, `${w}: the category title repeats under its own tab`);
  ok(fl.top < h, `${w}: the first Florals row is below the first screen`);
  await p.screenshot({ path: `shots/${which}-florals-${w}.jpg`, type: 'jpeg', quality: 80 });
  // sorting
  const prices = () => p.evaluate(() => [...document.querySelectorAll('.piece')].filter(c => c.getClientRects().length).map(c => +c.dataset.price));
  await p.selectOption('#sort', { index: 1 }); await p.waitForTimeout(200);
  let pr = await prices();
  ok(pr.length === 8 && pr.every((v, i) => !i || v >= pr[i - 1]), `${w}: low to high is out of order ${pr}`);
  await p.selectOption('#sort', { index: 2 }); await p.waitForTimeout(200);
  pr = await prices();
  ok(pr.every((v, i) => !i || v <= pr[i - 1]), `${w}: high to low is out of order ${pr}`);
  await p.locator('#cats a[data-cat=""]').click(); await p.waitForTimeout(400);
  pr = await prices();
  ok(pr.length === TOTAL, `${w}: All shows ${pr.length} pieces`);
  await p.selectOption('#sort', { index: 0 }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => [...document.querySelectorAll('#furniture .piece')].map(c => c.id).slice(0, 3).join() === 'p-pink-desk,p-turquoise-console,p-pedestal-table'), `${w}: Featured does not put the pieces back in order`);
  ok(errs.length === 0, `${w} shop: errors ${errs.join(' | ')}`);

  // from the home page: the cart count carries over, a tile lands on its category, the form answers
  await p.goto(base + 'index.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  ok(await count() === '1', `${w}: the cart did not follow to the home page (${await count()})`);
  await p.locator('#new [data-add]').first().scrollIntoViewIfNeeded();
  await p.locator('#p-twine-candles [data-add]').scrollIntoViewIfNeeded(); await p.locator('#p-twine-candles [data-add]').click();
  ok(await count() === '2', `${w}: adding from the home page does not count`);
  await p.locator('.hero-photo').first().click(); await p.waitForTimeout(600);
  ok(await isOpen('#sheet') && (await p.locator('#sheet-name').innerText()) === 'White pedestal table', `${w}: a first-screen photo does not open its piece`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const send = p.locator('#ask-form .button');
  await send.scrollIntoViewIfNeeded(); await send.click();
  ok((await p.locator('#ask-status').innerText()).includes('name'), `${w}: empty form should ask for a name`);
  await p.fill('#ask-name', 'Test Visitor'); await p.fill('#ask-email', 'not-an-email'); await send.click();
  ok((await p.locator('#ask-status').innerText()).includes('email'), `${w}: bad email not caught`);
  await p.fill('#ask-email', 'visitor@example.com'); await send.click();
  ok((await p.locator('#ask-status').innerText()).includes('not connected'), `${w}: the form does not say it is not connected`);
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300);
  await p.locator('.tile[href="shop.html#candles"]').scrollIntoViewIfNeeded();
  await p.locator('.tile[href="shop.html#candles"]').click(); await p.waitForLoadState('load'); await p.waitForTimeout(1200);
  const cd = await p.evaluate(() => ({ shown: [...document.querySelectorAll('[data-kind]')].filter(s => s.getClientRects().length).map(s => s.dataset.kind), cur: document.querySelector('#cats a[aria-current="true"]').dataset.cat, y: scrollY, hidden: [...document.querySelectorAll('#candles .piece')].filter(e => getComputedStyle(e).opacity !== '1').length }));
  ok(String(cd.shown) === 'candles' && cd.cur === 'candles', `${w}: the Candles tile opens ${cd.shown}`);
  ok(cd.y < 40, `${w}: arriving on a category starts part-way down the page (${cd.y})`);
  ok(cd.hidden === 0, `${w}: ${cd.hidden} candle cards never appeared`);
  ok(await count() === '2', `${w}: the cart did not follow back to the shop`);
  ok(errs.length === 0, `${w} home: errors ${errs.join(' | ')}`);
  await ctx.close();
}

// ---------- the opening: plays once, ends exactly where the page normally sits ----------
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const still = await open('index.html', w, h);
  const rest = await still.p.evaluate(() => { const r = document.querySelector('h1').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
  await still.ctx.close();
  const { p, ctx, errs } = await open('index.html', w, h, { intro: true });
  await p.waitForFunction(() => document.querySelector('.veil') && document.querySelector('h1'), null, { timeout: 5000 });
  const early = await p.evaluate(() => ({ on: document.documentElement.classList.contains('intro'), veil: getComputedStyle(document.querySelector('.veil')).display, line: getComputedStyle(document.querySelector('.hero-line')).opacity }));
  ok(early.on && early.veil === 'block', `${w}: the opening did not start (${JSON.stringify(early)})`);
  ok(early.line === '0', `${w}: the page's words show through before the name has arrived`);
  await p.waitForTimeout(1300);
  const mid = await p.evaluate(() => { const r = document.querySelector('h1').getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, l: r.left, r: r.right, o: +getComputedStyle(document.querySelector('h1')).opacity, iw: innerWidth, ih: innerHeight }; });
  ok(Math.abs(mid.cx - mid.iw / 2) < 4 && Math.abs(mid.cy - mid.ih / 2) < 4, `${w}: the name is not in the middle of the screen during the opening (${Math.round(mid.cx)}, ${Math.round(mid.cy)})`);
  ok(mid.l >= 8 && mid.r <= mid.iw - 8, `${w}: the name is wider than the screen during the opening`);
  ok(mid.o > 0.9, `${w}: the name is not fully there after 1.3 s (${mid.o})`);
  await p.screenshot({ path: `shots/${which}-opening-${w}.jpg`, type: 'jpeg', quality: 80 });
  await p.waitForTimeout(2600);
  const end = await p.evaluate(sel => { const r = document.querySelector('h1').getBoundingClientRect(), c = document.documentElement.classList; return { on: c.contains('intro'), done: c.contains('intro-done'), veil: getComputedStyle(document.querySelector('.veil')).display, rect: [r.left, r.top, r.width, r.height].map(Math.round), tf: getComputedStyle(document.querySelector('h1')).transform, hidden: [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && e.getBoundingClientRect().top < innerHeight && getComputedStyle(e).opacity !== '1').length, moving: document.getAnimations().filter(a => a.playState === 'running').length, seen: sessionStorage.getItem('tcd-intro') }; }, SEQ);
  ok(!end.on && end.done && end.veil === 'none', `${w}: the opening did not finish (${JSON.stringify(end)})`);
  ok(String(end.rect) === String(rest) && end.tf === 'none', `${w}: the name ends at ${end.rect}, normally ${rest}`);
  ok(end.hidden === 0, `${w}: ${end.hidden} first-screen element(s) still hidden after the opening`);
  ok(end.seen === '1', `${w}: the opening is not marked as seen`);
  await p.reload({ waitUntil: 'commit' }); await p.waitForTimeout(250);
  ok(!(await p.evaluate(() => document.documentElement.classList.contains('intro'))), `${w}: the opening plays again on reload`);
  // someone who scrolls straight away is not kept waiting behind the cover
  await p.evaluate(() => sessionStorage.removeItem('tcd-intro'));
  await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.querySelector('.veil') && document.querySelector('h1'), null, { timeout: 5000 });
  await p.waitForTimeout(500);
  await p.mouse.move(200, 300); await p.mouse.wheel(0, 500); await p.waitForTimeout(900);
  const hur = await p.evaluate(() => ({ on: document.documentElement.classList.contains('intro'), veil: getComputedStyle(document.querySelector('.veil')).display, o: getComputedStyle(document.querySelector('.hero-line')).opacity }));
  ok(!hur.on && hur.veil === 'none' && hur.o === '1', `${w}: scrolling does not hurry the opening away (${JSON.stringify(hur)})`);
  await p.goto(base + 'shop.html', { waitUntil: 'commit' }); await p.waitForTimeout(250);
  ok(await p.evaluate(() => !document.documentElement.classList.contains('intro') && !document.querySelector('.veil')), `${w}: the shop page has an opening`);
  ok(errs.length === 0, `${w} opening: errors ${errs.join(' | ')}`);
  await ctx.close();
}
{ // the opening never plays for reduced motion, without script, or when the link points part-way down the page
  let o = await open('index.html', 1440, 900, { intro: true, reduce: true }); await o.p.waitForTimeout(400);
  ok(await o.p.evaluate(() => !document.documentElement.classList.contains('intro') && getComputedStyle(document.querySelector('.veil')).display === 'none'), 'reduced motion: the opening plays');
  await o.ctx.close();
  o = await open('index.html#find', 1440, 900, { intro: true }); await o.p.waitForTimeout(400);
  ok(await o.p.evaluate(() => !document.documentElement.classList.contains('intro')), 'a link to Visit plays the opening over it');
  await o.ctx.close();
  o = await open('index.html', 1440, 900, { intro: true, js: false }); await o.p.waitForTimeout(400);
  ok(await o.p.evaluate(() => getComputedStyle(document.querySelector('.veil')).display === 'none' && getComputedStyle(document.querySelector('h1')).opacity === '1'), 'no script: the cover hides the page');
  await o.ctx.close();
}

// ---------- every picture has enough pixels at 2x; everything finishes appearing ----------
for (const page of ['index.html', 'shop.html']) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const { p, ctx } = await open(page, w, h, { dpr: 2 });
  await walk(p);
  const soft = await p.evaluate(async () => {
    const out = [];
    for (const i of document.images) {
      const r = i.getBoundingClientRect(); if (!r.width) continue;
      const im = new Image(); im.src = i.currentSrc; await im.decode().catch(() => {});
      const shownW = getComputedStyle(i).objectFit === 'cover' ? Math.max(r.width, r.height * im.naturalWidth / im.naturalHeight) : r.width;
      if (im.naturalWidth < shownW * 2 * 0.8) out.push(`${i.currentSrc.split('/').pop()} ${im.naturalWidth}px for ${Math.round(shownW)}px`);
    }
    return out;
  });
  ok(soft.length === 0, `${page} ${w}@2x soft pictures: ${soft.slice(0, 8).join('; ')}`);
  const hidden = await p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && getComputedStyle(e).opacity !== '1').length, SEQ);
  ok(hidden === 0, `${page} ${w}: ${hidden} element(s) never finished appearing`);
  if (page === 'shop.html') {   // the piece view's picture is sharp too
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    for (const slug of ['turquoise-console', 'pink-desk']) {
      await p.locator(`#p-${slug} .piece-photo`).click(); await p.waitForTimeout(1200);
      const s = await p.evaluate(async () => { const i = document.querySelector('#sheet-img'), r = i.getBoundingClientRect(); const im = new Image(); im.src = i.currentSrc; await im.decode().catch(() => {}); const shownW = Math.max(r.width, r.height * im.naturalWidth / im.naturalHeight); return [im.naturalWidth, Math.round(shownW)]; });
      ok(s[0] >= s[1] * 2 * 0.8, `${page} ${w}@2x: ${slug} piece view picture ${s[0]}px for ${s[1]}px`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    }
  }
  await ctx.close();
}

// ---------- reduced motion and no script: everything is there ----------
for (const page of ['index.html', 'shop.html']) {
  let { p, ctx } = await open(page, 1440, 900, { reduce: true });
  let hidden = await p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => getComputedStyle(e).opacity !== '1').length, SEQ);
  ok(hidden === 0, `${page} reduced motion: ${hidden} hidden element(s)`);
  await ctx.close();
  ({ p, ctx } = await open(page, 1440, 900, { js: false }));
  const m = await p.evaluate(sel => ({ hidden: [...document.querySelectorAll(sel)].filter(e => getComputedStyle(e).opacity !== '1').length, adds: [...document.querySelectorAll('.add, .top-cart, .sort')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length, pieces: [...document.querySelectorAll('.piece')].filter(e => e.getClientRects().length).length, sw: document.documentElement.scrollWidth }), SEQ);
  ok(m.hidden === 0, `${page} no script: ${m.hidden} hidden element(s)`);
  ok(m.adds === 0, `${page} no script: ${m.adds} cart or sort control(s) show that cannot work`);
  ok(m.pieces === (page === 'shop.html' ? TOTAL : 8), `${page} no script: ${m.pieces} pieces show`);
  ok(m.sw <= 1440, `${page} no script: sideways scroll`);
  if (page === 'shop.html') {
    await p.locator('#cats a[data-cat="candles"]').click(); await p.waitForTimeout(2200);
    ok(await p.evaluate(() => { const r = document.querySelector('#candles').getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > 0; }), 'no script: the Candles link does not jump to Candles');
  }
  await p.screenshot({ path: `shots/${which}-noscript-${page.replace('.html', '')}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  await ctx.close();
}

console.log(`${which}: ${pass} pass, ${fail} fail`);
await b.close();
process.exit(fail ? 1 : 0);
