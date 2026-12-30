// node tools/check.mjs [chrome|webkit] [parts]   walks every kind of page and reports anything broken; a few pictures go into shots/
// parts is optional, to run some of it: links,first,grids,pieces,shop,glide,opening,sharp,plain
import { chromium, webkit } from './pw.mjs';
import { serve } from './serve.mjs';
import fs from 'fs';
import path from 'path';
const which = process.argv[2] || 'chrome';
const parts = (process.argv[3] || '').split(',').filter(Boolean);
const want = name => !parts.length || parts.includes(name);
const pagesOnly = (process.argv[4] || '').split(',').filter(Boolean);   // for the grids part: only pages whose name starts with one of these
const site = await serve();
const base = site.url;
fs.mkdirSync('shots', { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const b = which === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const SEQ = '[data-seq] > *, [data-seq] .grid > *, [data-seq] .tiles > *, [data-seq] .find-cards > *, [data-reveal], .hero-words > *, .hero-photo img, .shop-head > *, .kind-words > *, .pp-words > *';
const TOTAL = 35;
const KINDS = { furniture: ['furniture.html', 'Furniture', 15], gifts: ['gifts.html', 'Gifts', 4], florals: ['florals.html', 'Florals', 8], decor: ['home-decor.html', 'Home decor', 4], candles: ['candles.html', 'Candles', 4] };
const KIND_PAGES = Object.values(KINDS).map(k => k[0]);
const PIECES = fs.readdirSync('piece').filter(f => f.endsWith('.html')).map(f => 'piece/' + f);
const SOME_PIECES = ['piece/turquoise-console.html', 'piece/pink-desk.html', 'piece/twine-candles.html'];

// opts.intro leaves the opening animation on; every other check starts with it already seen
async function open(page, w, h, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: opts.dpr || 1, reducedMotion: opts.reduce ? 'reduce' : 'no-preference', javaScriptEnabled: opts.js !== false, hasTouch: !!opts.touch });
  if (!opts.intro) await ctx.addInitScript(() => { try { sessionStorage.setItem('tcd-intro', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + page, { waitUntil: opts.intro ? 'commit' : 'load' });
  if (!opts.intro) await p.waitForTimeout(opts.wait == null ? 1700 : opts.wait);
  return { p, ctx, errs };
}
async function walk(p) {
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(110); }
  await p.waitForTimeout(1300);
}
const shown = 'e => e.getClientRects().length';
const grids = p => p.evaluate(() => [...document.querySelectorAll('.grid, .tiles, .minis')].filter(g => g.getClientRects().length).map(g => {
  const box = g.getBoundingClientRect(), gap = parseFloat(getComputedStyle(g).columnGap);
  const cards = [...g.children].filter(c => c.getClientRects().length).map(c => { const r = c.getBoundingClientRect(); const ph = c.querySelector('.piece-photo, .tile-photo, .mini-photo').getBoundingClientRect(); const cap = c.querySelector('figcaption'); return { l: r.left, r: r.right, t: r.top, b: r.bottom, pw: ph.width, ph: ph.height, over: cap ? cap.scrollHeight > cap.clientHeight + 1 : false }; });
  const area = cards.reduce((s, c) => s + (c.r - c.l + gap) * (c.b - c.t + gap), 0);
  return { id: (g.closest('section') || g.parentElement).id || g.className, n: cards.length, fill: area / ((box.width + gap) * (box.height + gap)), past: cards.filter(c => c.l < box.left - 1 || c.r > box.right + 1).length,
    tiny: cards.filter(c => c.pw < 90 || c.ph < 100).length, over: cards.filter(c => c.over).length,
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
const linesOf = (p, sel) => p.evaluate(sel => Math.max(0, ...[...document.querySelectorAll(sel)].filter(s => s.getClientRects().length).map(s => { const range = document.createRange(); range.selectNodeContents(s); return new Set([...range.getClientRects()].map(q => Math.round(q.top))).size; })), sel);
// nothing but a real page-to-page move may share a name: two shown elements with one name cancels the move
const vtClash = p => p.evaluate(() => { const seen = {}, twice = []; for (const e of document.querySelectorAll('[style*="view-transition-name"]')) { if (!e.getClientRects().length) continue; const n = getComputedStyle(e).viewTransitionName; if (!n || n === 'none') continue; if (seen[n]) twice.push(n); seen[n] = 1; } return twice; });

// ---------- every link and picture on every page points at a file that exists ----------
if (want('links')) {
  const pages = ['index.html', 'shop.html', ...KIND_PAGES, ...PIECES];
  ok(pages.length === 42, `expected 42 pages, found ${pages.length}`);
  let dead = [];
  for (const page of pages) {
    const html = fs.readFileSync(page, 'utf8'), dir = path.dirname(page);
    for (const m of html.matchAll(/(?:href|src)="([^"#]+)(?:#[^"]*)?"/g)) {
      const u = m[1];
      if (/^(https?:|mailto:|tel:|data:)/.test(u)) continue;
      if (!fs.existsSync(path.join(dir, u))) dead.push(`${page} -> ${u}`);
    }
    for (const m of html.matchAll(/srcset="([^"]+)"/g)) for (const part of m[1].split(',')) { const u = part.trim().split(' ')[0]; if (!fs.existsSync(path.join(dir, u))) dead.push(`${page} -> ${u}`); }
    ok(!/id="(sheet|cats)"|data-open=/.test(html), `${page}: the old pop-up or category selector is still in the page`);
  }
  ok(dead.length === 0, `dead links: ${dead.slice(0, 6).join('; ')}`);
}

// ---------- the home page's first screen at eight sizes ----------
if (want('first')) for (const [w, h] of [[1440, 900], [1920, 1080], [1280, 720], [1100, 800], [1024, 768], [768, 1024], [390, 844], [360, 640]]) {
  const { p, ctx, errs } = await open('index.html', w, h);
  const m = await p.evaluate(() => {
    const h1 = document.querySelector('h1'), r = h1.getBoundingClientRect(), box = document.querySelector('.hero-words').getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents(h1);
    const words = [...h1.querySelectorAll('.hw')]; // each word of the name is its own box, so a line is a row of those boxes
    const lines = new Set((words.length ? words.map(x => x.getBoundingClientRect()) : [...range.getClientRects()]).map(q => Math.round(q.top / 4))).size;
    const btn = document.querySelector('.hero .button').getBoundingClientRect();
    const photos = [...document.querySelectorAll('.hero-photo')].map(e => { const q = e.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height), Math.round(q.top)]; });
    const cart = document.querySelector('.top-cart').getBoundingClientRect();
    return { lines, h1: [r.left, r.right], box: [box.left, box.right], btnBottom: btn.bottom, photos, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight, cart: [cart.left, cart.right, cart.height],
      bar: !!document.querySelector('.notice'), veil: getComputedStyle(document.querySelector('.veil')).display,
      broken: [...document.images].filter(i => i.complete && !i.naturalWidth).length };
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

// ---------- every grid is full on every kind of page: no holes, no card past the edge, captions fit ----------
if (want('grids')) for (const w of [1920, 1440, 1280, 1100, 900, 899, 768, 700, 699, 390, 360]) {
  for (const page of ['index.html', 'shop.html', ...KIND_PAGES, ...SOME_PIECES]) {
    if (pagesOnly.length && !pagesOnly.some(x => page.startsWith(x))) continue;
    const { p, ctx, errs } = await open(page, w, 900, { wait: 900 });
    await walk(p);
    judge(await grids(p), `${page} ${w}`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${page} ${w}: sideways scroll after walking the page`);
    ok(await linesOf(p, '.title span, .cat-name, .kind-words h1') <= 2, `${page} ${w}: a title runs over two lines`);
    ok(await linesOf(p, '.pp-name, .spot-name') <= 3, `${page} ${w}: a piece name runs over three lines`);
    ok((await vtClash(p)).length === 0, `${page} ${w}: two shown pictures share a page-move name (${await vtClash(p)})`);
    ok(await p.evaluate(() => [...document.images].filter(i => i.complete && !i.naturalWidth).length) === 0, `${page} ${w}: a broken image`);
    if (page === 'shop.html') {
      const cats = await p.evaluate(() => [...document.querySelectorAll('.cat')].map(c => {
        const ph = c.querySelector('.cat-photo').getBoundingClientRect(), wd = c.querySelector('.cat-words').getBoundingClientRect(), box = c.getBoundingClientRect(), btn = c.querySelector('.button').getBoundingClientRect();
        const img = c.querySelector('.cat-photo img').getBoundingClientRect();
        return { id: c.id, pw: ph.width, ph: ph.height, side: wd.left >= ph.right - 1 || wd.right <= ph.left + 1, level: Math.abs(ph.bottom - wd.bottom) < 1.5 && Math.abs(ph.top - wd.top) < 1.5, stacked: wd.top >= ph.bottom - 1,
          inside: ph.left >= box.left - 1 && ph.right <= box.right + 1 && wd.left >= box.left - 1 && wd.right <= box.right + 1, covers: img.width >= ph.width - 1 && img.height >= ph.height - 1, btn: btn.height >= 40 && btn.left >= 0 && btn.right <= innerWidth };
      }));
      ok(cats.length === 5, `shop ${w}: ${cats.length} category pictures, expected 5`);
      for (const c of cats) {
        ok(c.inside && c.covers && c.btn, `shop ${w}: ${c.id} picture, words or button out of place ${JSON.stringify(c)}`);
        if (w >= 700) { ok(c.side && c.level, `shop ${w}: ${c.id} picture and words are not level side by side`); ok(c.pw >= Math.min(w, 1440) * 0.28 && c.ph >= c.pw * 1.2, `shop ${w}: ${c.id} picture is small (${Math.round(c.pw)} x ${Math.round(c.ph)})`); }
        else { ok(c.stacked, `shop ${w}: ${c.id} words are not under the picture`); ok(c.pw >= w - 40 && c.ph >= c.pw * 1.2, `shop ${w}: ${c.id} picture is not full width (${Math.round(c.pw)})`); }
      }
    }
    if (KIND_PAGES.includes(page)) {
      for (const i of [1, 2, 0]) {
        await p.selectOption('#sort', { index: i }); await p.waitForTimeout(120);
        judge(await grids(p), `${page} ${w} sort ${i}`);
      }
      const head = await p.evaluate(() => { const ph = document.querySelector('.kind-photo').getBoundingClientRect(), wd = document.querySelector('.kind-words').getBoundingClientRect(), s = document.querySelector('.sort').getBoundingClientRect(); return { pw: ph.width, apart: wd.right <= ph.left + 1, on: ph.right <= innerWidth && wd.left >= 0, sort: s.right <= innerWidth - 4 && s.height >= 30 }; });
      ok(head.apart && head.on && head.pw >= 110, `${page} ${w}: the page head is out of place ${JSON.stringify(head)}`);
      ok(head.sort, `${page} ${w}: the sort box is cut off or too small to press`);
    }
    if (page.startsWith('piece/')) {
      const pp = await p.evaluate(() => { const ph = document.querySelector('.pp-photo').getBoundingClientRect(), wd = document.querySelector('.pp-words').getBoundingClientRect(), btn = document.querySelector('.pp [data-buy]').getBoundingClientRect(), img = document.querySelector('.pp-photo img'); const nat = img.naturalWidth / img.naturalHeight, box = ph.width / ph.height; return { pw: ph.width, ph: ph.height, clear: wd.left >= ph.right - 1 || wd.top >= ph.bottom - 1, on: ph.left >= 0 && ph.right <= innerWidth && wd.right <= innerWidth, btn: btn.height >= 40, kept: Math.min(nat / box, box / nat) }; });
      ok(pp.clear && pp.on && pp.btn && pp.pw >= 300, `${page} ${w}: the photo and words are out of place ${JSON.stringify(pp)}`);
      ok(pp.kept >= 0.75, `${page} ${w}: the photo is cropped to ${(pp.kept * 100).toFixed(0)}% of itself`);
    }
    ok(errs.length === 0, `${page} ${w}: errors ${errs.join(' | ')}`);
    await ctx.close();
  }
}

// ---------- all 35 piece pages: each one opens, shows its piece whole, and offers four others ----------
if (want('pieces')) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const { p, ctx, errs } = await open('shop.html', w, h, { wait: 200 });
  for (const page of PIECES) {
    await p.goto(base + page, { waitUntil: 'load' });
    const m = await p.evaluate(() => {
      const img = document.querySelector('.pp-photo img'), ph = document.querySelector('.pp-photo').getBoundingClientRect(), nat = img.naturalWidth / img.naturalHeight, box = ph.width / ph.height;
      const slug = location.pathname.split('/').pop().replace('.html', '');
      const name = document.querySelector('.pp-name'), range = document.createRange(); range.selectNodeContents(name);
      return { name: name.textContent.trim(), price: document.querySelector('.pp-price').textContent, desc: document.querySelector('.pp-desc').textContent.length, rows: document.querySelectorAll('.pp-rows > div').length,
        loaded: img.complete && img.naturalWidth > 0, kept: Math.min(nat / box, box / nat), sw: document.documentElement.scrollWidth, iw: innerWidth,
        lines: new Set([...range.getClientRects()].map(q => Math.round(q.top))).size, crumbs: [...document.querySelectorAll('.crumbs a')].map(a => a.getAttribute('href')),
        more: [...document.querySelectorAll('.grid .piece')].map(c => c.id), self: 'p-' + slug, title: document.title, buy: document.querySelector('.pp [data-buy]').dataset.buy === slug,
        buyTop: document.querySelector('.pp [data-buy]').getBoundingClientRect().bottom, ih: innerHeight };
    });
    ok(m.name.length > 3 && /^\$\d+$/.test(m.price) && m.desc > 20 && m.rows >= 3, `${page} ${w}: name, price, words or details missing ${JSON.stringify([m.name, m.price, m.desc, m.rows])}`);
    ok(m.loaded && m.kept >= 0.75, `${page} ${w}: photo missing or cropped to ${(m.kept * 100).toFixed(0)}%`);
    ok(m.sw <= m.iw, `${page} ${w}: sideways scroll`);
    ok(m.lines <= 3, `${page} ${w}: the name takes ${m.lines} lines`);
    ok(m.crumbs[0] === '../shop.html' && KIND_PAGES.includes(m.crumbs[1].replace('../', '')), `${page}: breadcrumb goes to ${m.crumbs}`);
    ok(m.more.length === 4 && !m.more.includes(m.self) && new Set(m.more).size === 4, `${page}: "also like" shows ${m.more}`);
    ok(m.title.includes(m.name) && m.buy, `${page}: page title or Add to cart does not belong to this piece`);
    if (w >= 700) ok(m.buyTop <= m.ih, `${page} ${w}: Add to cart is below the first screen (${Math.round(m.buyTop)})`);
  }
  ok(errs.length === 0, `piece pages ${w}: errors ${errs.slice(0, 4).join(' | ')}`);
  await ctx.close();
}

// ---------- the shop: pictures open category pages, pieces open piece pages, the cart follows everywhere ----------
if (want('shop')) for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
  const { p, ctx, errs } = await open('shop.html', w, h, { touch });
  const count = () => p.locator('#cart-count').innerText();
  const sum = () => p.locator('#cart-sum').innerText();
  const isOpen = id => p.locator(id).evaluate(d => d.open);
  const at = () => p.evaluate(() => location.pathname);
  const go = async (sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.locator(sel).first().click()]); await p.waitForTimeout(900); };
  const add = async s => { await p.locator(`#p-${s} [data-add]`).scrollIntoViewIfNeeded(); await p.locator(`#p-${s} [data-add]`).click(); };
  ok(await count() === '0', `${w}: cart does not start empty`);
  ok(await p.locator('.cat').count() === 5 && await p.locator('.piece').count() === 0, `${w}: the shop page should be five category pictures and no long list`);
  await p.screenshot({ path: `shots/${which}-shop-${w}.jpg`, type: 'jpeg', quality: 80 });

  // a category picture opens that category's own page
  await go('#florals .cat-photo');
  ok((await at()).endsWith('/florals.html'), `${w}: the Florals picture went to ${await at()}`);
  const fl = await p.evaluate(sel => ({ h1: document.querySelector('h1').textContent.trim(), cards: document.querySelectorAll('.kind .piece').length, count: document.querySelector('.kind-count').textContent, y: scrollY, top: document.querySelector('.kind .grid').getBoundingClientRect().top, hidden: [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && e.getBoundingClientRect().top < innerHeight && getComputedStyle(e).opacity !== '1').length, cur: getComputedStyle(document.querySelector('.top-links a[href$="shop.html"]')).color }), SEQ);
  ok(fl.h1 === 'Florals' && fl.cards === 8 && fl.count.startsWith('8'), `${w}: the Florals page shows ${JSON.stringify(fl)}`);
  ok(fl.y < 40, `${w}: the Florals page starts part-way down (${fl.y})`);
  ok(fl.hidden === 0, `${w}: ${fl.hidden} thing(s) on the Florals page never appeared`);
  ok(fl.top < h * 1.05, `${w}: the first Florals row starts below the first screen (${Math.round(fl.top)})`);
  await p.screenshot({ path: `shots/${which}-florals-${w}.jpg`, type: 'jpeg', quality: 80 });
  // sorting
  const prices = () => p.evaluate(() => [...document.querySelectorAll('.kind .piece')].map(c => +c.dataset.price));
  await p.selectOption('#sort', { index: 1 }); await p.waitForTimeout(200);
  let pr = await prices();
  ok(pr.length === 8 && pr.every((v, i) => !i || v >= pr[i - 1]), `${w}: low to high is out of order ${pr}`);
  await p.selectOption('#sort', { index: 2 }); await p.waitForTimeout(200);
  pr = await prices();
  ok(pr.every((v, i) => !i || v <= pr[i - 1]), `${w}: high to low is out of order ${pr}`);
  await p.selectOption('#sort', { index: 0 }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => [...document.querySelectorAll('.kind .piece')].every((c, i) => +c.dataset.n === i)), `${w}: Featured does not put the pieces back in order`);
  // the other four categories are offered at the foot, and the breadcrumb goes back
  ok(await p.evaluate(() => [...document.querySelectorAll('.tiles-4 .tile')].map(t => t.getAttribute('href')).join()) === 'furniture.html,gifts.html,home-decor.html,candles.html', `${w}: the Florals page does not offer the other four categories`);
  await go('.crumbs a');
  ok((await at()).endsWith('/shop.html'), `${w}: the breadcrumb went to ${await at()}`);
  await go('#furniture .button');
  ok((await at()).endsWith('/furniture.html') && await p.locator('.kind .piece').count() === 15, `${w}: Shop furniture did not open 15 pieces`);

  // adding from a category page
  await add('sage-nightstand');
  ok(await count() === '1', `${w}: count after one add is ${await count()}`);
  ok(await p.locator('#p-sage-nightstand [data-add]').getAttribute('aria-pressed') === 'true', `${w}: plus did not press`);
  ok(await p.locator('#toast').isVisible() && (await p.locator('#toast-text').innerText()).includes('Sage green nightstand'), `${w}: no "added" message`);
  const tr = await p.locator('#toast').boundingBox();
  ok(tr && tr.x >= 0 && tr.x + tr.width <= w && tr.y + tr.height <= h, `${w}: the "added" message is off the screen`);
  await go('.tiles-4 .tile[href="candles.html"]');
  ok(await count() === '1', `${w}: the cart did not follow to the Candles page`);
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
  await p.evaluate(() => scrollTo({ top: 500, behavior: 'instant' })); await p.waitForTimeout(200);
  const spot = () => p.evaluate(() => { const r = document.querySelector('.kind .piece').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)]; });
  const before = await spot();
  await p.evaluate(() => document.querySelector('.top-cart').click()); await p.waitForTimeout(600);
  const during = await spot();
  ok(await p.evaluate(() => getComputedStyle(document.documentElement).overflowY === 'hidden'), `${w}: the page still scrolls behind the cart`);
  await p.locator('#cart [data-cart-close]').click(); await p.waitForTimeout(500);
  const after = await spot();
  ok(String(before) === String(during) && String(before) === String(after), `${w}: the page jumps when the cart opens (${before} / ${during} / ${after})`);
  ok(await p.evaluate(() => getComputedStyle(document.documentElement).overflowY !== 'hidden'), `${w}: the page stays stuck after the cart closes`);
  // the cart survives a reload
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(900);
  ok(await count() === '3', `${w}: cart lost on reload (${await count()})`);
  ok(await p.locator('#p-small-jar-candles [data-add]').getAttribute('aria-pressed') === 'true', `${w}: plus not pressed after reload`);

  // a piece's photo opens the piece's own page
  await go('.crumbs a'); await go('#furniture .cat-photo');
  await go('#p-mustard-armchair .piece-photo');
  ok((await at()).endsWith('/piece/mustard-armchair.html'), `${w}: the armchair photo went to ${await at()}`);
  ok((await p.locator('.pp-name').innerText()) === 'Mustard armchair' && (await p.locator('.pp-price').innerText()) === '$380', `${w}: piece page name or price wrong`);
  ok((await p.locator('.pp .kind-tag').innerText()).toLowerCase().includes('one of a kind'), `${w}: furniture should read one of a kind`);
  ok((await p.locator('.pp-rows').innerText()).includes(' in') && (await p.locator('.pp-rows').innerText()).includes('final sale'), `${w}: piece page has no size or returns line`);
  ok(await count() === '3', `${w}: the cart did not follow to a piece page (${await count()})`);
  const buy = p.locator('.pp [data-buy]');
  ok((await buy.innerText()).toLowerCase() === 'add to cart' && await p.locator('.pp [data-in-cart]').isHidden(), `${w}: a piece not in the cart should read Add to cart`);
  await p.screenshot({ path: `shots/${which}-piece-${w}.jpg`, type: 'jpeg', quality: 80 });
  await buy.click();
  ok((await buy.innerText()).toLowerCase() === 'in your cart' && await buy.isDisabled(), `${w}: a one-of-a-kind piece can be added twice`);
  ok(await count() === '4', `${w}: count after adding from the piece page ${await count()}`);
  await p.locator('.pp [data-in-cart]').click(); await p.waitForTimeout(700);
  ok(await isOpen('#cart'), `${w}: View cart did not open the cart`);
  // inside piece/ the cart's pictures and links still resolve
  const rows = await p.evaluate(async () => { const out = []; for (const r of document.querySelectorAll('#cart .cart-row')) { const i = r.querySelector('img'); await i.decode().catch(() => {}); out.push([i.naturalWidth > 0, r.querySelector('a.cart-name').getAttribute('href')]); } return out; });
  ok(rows.length === 3 && rows.every(r => r[0] && r[1].startsWith('../piece/')), `${w}: cart pictures or links break on a piece page ${JSON.stringify(rows)}`);
  await p.screenshot({ path: `shots/${which}-piece-cart-${w}.jpg`, type: 'jpeg', quality: 80 });
  await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.locator('#cart a.cart-name', { hasText: 'Small jar candle' }).click()]); await p.waitForTimeout(700);
  ok((await at()).endsWith('/piece/small-jar-candles.html'), `${w}: a name in the cart went to ${await at()}`);
  ok((await p.locator('.pp [data-buy]').innerText()).toLowerCase() === 'add another' && await p.locator('.pp [data-buy]').isEnabled() && await p.locator('.pp [data-in-cart]').isVisible(), `${w}: a small thing already in the cart should offer Add another and View cart`);
  await p.locator('.pp [data-buy]').click();
  ok(await count() === '5', `${w}: Add another did not add (${await count()})`);
  await p.locator('.top-cart').click(); await p.waitForTimeout(600);
  for (let i = 0; i < 3; i++) { await p.locator('#cart [data-remove]').first().click(); await p.waitForTimeout(120); }
  ok(await count() === '0' && await p.locator('#cart-empty').isVisible() && await p.locator('#cart-foot').isHidden(), `${w}: emptied cart does not show its empty state`);
  await p.locator('#cart [data-cart-close]').click(); await p.waitForTimeout(400);
  ok((await p.locator('.pp [data-buy]').innerText()).toLowerCase() === 'add to cart' && await p.locator('.pp [data-in-cart]').isHidden(), `${w}: the button does not go back to Add to cart`);
  // from a piece page: its category, and the links back to the home page's parts
  await go('.band-last .band-more .button');
  ok((await at()).endsWith('/candles.html'), `${w}: All candles went to ${await at()}`);
  ok(errs.length === 0, `${w} shop: errors ${errs.join(' | ')}`);

  // the home page: tiles, the featured piece, the forms
  await p.goto(base + 'piece/peonies.html', { waitUntil: 'load' }); await p.waitForTimeout(600);
  await p.locator('.pp [data-buy]').click();
  if (w >= 900) { await go('.top-links a[href$="#about"]'); ok((await at()).endsWith('/index.html') && await p.evaluate(() => { const r = document.querySelector('#about').getBoundingClientRect(); return r.top < innerHeight * 0.7 && r.bottom > 0; }), `${w}: About from a piece page did not land on About`); }
  await p.goto(base + 'index.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  ok(await count() === '1', `${w}: the cart did not follow to the home page (${await count()})`);
  await p.locator('#p-twine-candles [data-add]').scrollIntoViewIfNeeded(); await p.locator('#p-twine-candles [data-add]').click();
  ok(await count() === '2', `${w}: adding from the home page does not count`);
  const sb = p.locator('#spot [data-buy]');
  await sb.scrollIntoViewIfNeeded(); await sb.click();
  ok(await count() === '3' && (await sb.innerText()).toLowerCase() === 'in your cart' && await sb.isDisabled() && await p.locator('#spot [data-in-cart]').isVisible(), `${w}: the featured piece's button did not add it`);
  const send = p.locator('#ask-form .button');
  await send.scrollIntoViewIfNeeded(); await send.click();
  ok((await p.locator('#ask-status').innerText()).includes('name'), `${w}: empty form should ask for a name`);
  await p.fill('#ask-name', 'Test Visitor'); await p.fill('#ask-email', 'not-an-email'); await send.click();
  ok((await p.locator('#ask-status').innerText()).includes('email'), `${w}: bad email not caught`);
  await p.fill('#ask-email', 'visitor@example.com'); await send.click();
  ok((await p.locator('#ask-status').innerText()).includes('not connected'), `${w}: the form does not say it is not connected`);
  const sign = p.locator('#news-form .button');
  await sign.scrollIntoViewIfNeeded(); await sign.click();
  ok((await p.locator('#news-status').innerText()).includes('email'), `${w}: empty sign-up should ask for an email`);
  await p.fill('#news-email', 'visitor@example.com'); await sign.click();
  ok((await p.locator('#news-status').innerText()).includes('not connected'), `${w}: the sign-up does not say it is not connected`);
  const nf = await p.evaluate(() => { const f = document.querySelector('.news-form').getBoundingClientRect(), s = document.querySelector('#news-status').getBoundingClientRect(); return f.left >= 0 && f.right <= innerWidth && s.height > 0 && s.right <= innerWidth; });
  ok(nf, `${w}: the sign-up box or its answer runs off the screen`);
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300);
  await go('.hero-photo');
  ok((await at()).endsWith('/piece/pedestal-table.html'), `${w}: a first-screen photo went to ${await at()}`);
  await p.goBack({ waitUntil: 'load' }); await p.waitForTimeout(900);
  ok(await count() === '3', `${w}: going back lost the cart (${await count()})`);
  await go('#shop .tile[href="candles.html"]');
  const cd = await p.evaluate(() => ({ path: location.pathname, y: scrollY, hidden: [...document.querySelectorAll('.kind .piece')].filter(e => getComputedStyle(e).opacity !== '1').length, n: document.querySelectorAll('.kind .piece').length }));
  ok(cd.path.endsWith('/candles.html') && cd.n === 4, `${w}: the Candles tile opens ${cd.path} with ${cd.n} pieces`);
  ok(cd.y < 40, `${w}: arriving on a category starts part-way down the page (${cd.y})`);
  ok(cd.hidden === 0, `${w}: ${cd.hidden} candle cards never appeared`);
  ok(await count() === '3', `${w}: the cart did not follow back to the shop`);
  ok(errs.length === 0, `${w} home: errors ${errs.join(' | ')}`);
  await ctx.close();
}

// ---------- from page to page: where the browser can glide, the pressed picture carries over and nothing replays on top ----------
if (want('glide')) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const { p, ctx, errs } = await open('shop.html', w, h);
  const can = await p.evaluate(() => 'CSSViewTransitionRule' in window);
  const hop = async sel => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.locator(sel).first().click()]); await p.waitForTimeout(150); return p.evaluate(sel => ({ vt: document.documentElement.classList.contains('vt'), hidden: [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && e.getBoundingClientRect().top < innerHeight && getComputedStyle(e).opacity !== '1').length }), SEQ); };
  let r = await hop('#furniture .cat-photo');
  if (can) { ok(r.vt, `${w}: no glide from the shop to Furniture`); ok(r.hidden === 0, `${w}: entrances replay over the glide into Furniture`); }
  r = await hop('#p-turquoise-console .piece-photo');
  if (can) { ok(r.vt, `${w}: no glide from Furniture to a piece`); ok(r.hidden === 0, `${w}: entrances replay over the glide into a piece`); }
  await p.waitForTimeout(900);
  ok(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0, `${w}: something is still moving a second after arriving`);
  console.log(`${which} ${w}: page-to-page glide ${can ? 'supported' : 'not supported by this browser, pages simply load'}`);
  ok(errs.length === 0, `${w} glide: errors ${errs.join(' | ')}`);
  await ctx.close();
}

// ---------- the opening: plays once, ends exactly where the page normally sits ----------
if (want('opening')) for (const [w, h] of [[1440, 900], [1180, 820], [768, 1024], [390, 844], [844, 390]]) {
  const still = await open('index.html', w, h);
  const rest = await still.p.evaluate(() => { const r = document.querySelector('h1').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
  const restCards = await still.p.evaluate(() => [...document.querySelectorAll('.hero-photo')].map(c => { const q = c.getBoundingClientRect(), g = getComputedStyle(c); return [q.left, q.top, q.width, q.height].map(Math.round).join() + ' ' + g.transform + ' ' + g.opacity + ' ' + getComputedStyle(c.querySelector('img')).transform; }));
  await still.ctx.close();
  const { p, ctx, errs } = await open('index.html', w, h, { intro: true });
  await p.waitForFunction(() => document.querySelector('.veil') && document.querySelector('h1'), null, { timeout: 5000 });
  const early = await p.evaluate(() => ({ on: document.documentElement.classList.contains('intro'), veil: getComputedStyle(document.querySelector('.veil')).display, line: getComputedStyle(document.querySelector('.hero-line')).opacity }));
  ok(early.on && early.veil === 'block', `${w}: the opening did not start (${JSON.stringify(early)})`);
  ok(early.line === '0', `${w}: the page's words show through before the name has arrived`);
  await p.waitForTimeout(1500);
  const mid = await p.evaluate(() => {
    const box = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const words = [...document.querySelectorAll('h1 .hw')].map(box);
    const ink = { l: Math.min(...words.map(w => w.l)), t: Math.min(...words.map(w => w.t)), r: Math.max(...words.map(w => w.r)), b: Math.max(...words.map(w => w.b)) };
    const cards = [...document.querySelectorAll('.hero-photo')].map(c => ({ ...box(c), o: +getComputedStyle(c).opacity, reel: c.querySelectorAll('.reel img').length }));
    return { ink, cards, last: +getComputedStyle(document.querySelector('h1 .hw:last-child')).opacity, o: +getComputedStyle(document.querySelector('h1')).opacity, iw: innerWidth, ih: innerHeight };
  });
  ok(Math.abs((mid.ink.l + mid.ink.r) / 2 - mid.iw / 2) < 4, `${w}: the name is not in the middle of the screen during the opening (${Math.round((mid.ink.l + mid.ink.r) / 2)})`);
  ok(mid.ink.l >= 8 && mid.ink.r <= mid.iw - 8, `${w}: the name is wider than the screen during the opening`);
  ok(mid.o > 0.9 && mid.last > 0.9, `${w}: the name is not fully there after 1.5 s (${mid.o}, last word ${mid.last})`);
  ok(mid.cards.length === 2 && mid.cards.every(c => c.o > 0.9 && c.reel === 3), `${w}: the two picture cards are not showing with their pictures during the opening (${JSON.stringify(mid.cards.map(c => [c.o, c.reel]))})`);
  ok(mid.cards.every(c => c.l >= 8 && c.r <= mid.iw - 8 && c.t >= 8 && c.b <= mid.ih - 8), `${w}: a picture card runs off the screen during the opening`);
  ok(mid.cards.every(c => c.r <= mid.ink.l || c.l >= mid.ink.r || c.t >= mid.ink.b || c.b <= mid.ink.t), `${w}: a picture card lies over the name during the opening`);
  { const all = [mid.ink, ...mid.cards], top = Math.min(...all.map(x => x.t)), bot = Math.max(...all.map(x => x.b));
    ok(Math.abs((top + bot) / 2 - mid.ih / 2) < mid.ih * 0.06, `${w}: the name and its cards do not sit in the middle of the screen (${Math.round(top)} to ${Math.round(bot)} of ${mid.ih})`); }
  await p.screenshot({ path: `shots/${which}-opening-${w}.jpg`, type: 'jpeg', quality: 80 });
  await p.waitForTimeout(3000);
  const end = await p.evaluate(sel => { const r = document.querySelector('h1').getBoundingClientRect(), c = document.documentElement.classList; return { on: c.contains('intro'), done: c.contains('intro-done'), veil: getComputedStyle(document.querySelector('.veil')).display, rect: [r.left, r.top, r.width, r.height].map(Math.round), tf: getComputedStyle(document.querySelector('h1')).transform, hidden: [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && e.getBoundingClientRect().top < innerHeight && getComputedStyle(e).opacity !== '1').length, seen: sessionStorage.getItem('tcd-intro'), reels: document.querySelectorAll('.reel').length, cards: [...document.querySelectorAll('.hero-photo')].map(c => { const q = c.getBoundingClientRect(), g = getComputedStyle(c); return [q.left, q.top, q.width, q.height].map(Math.round).join() + ' ' + g.transform + ' ' + g.opacity + ' ' + getComputedStyle(c.querySelector('img')).transform; }) }; }, SEQ);
  ok(!end.on && end.done && end.veil === 'none', `${w}: the opening did not finish (${JSON.stringify(end)})`);
  ok(String(end.rect) === String(rest) && end.tf === 'none', `${w}: the name ends at ${end.rect}, normally ${rest}`);
  ok(end.hidden === 0, `${w}: ${end.hidden} first-screen element(s) still hidden after the opening`);
  ok(end.seen === '1', `${w}: the opening is not marked as seen`);
  ok(end.reels === 0 && String(end.cards) === String(restCards), `${w}: the two photographs end at ${end.cards}, normally ${restCards}`);
  await p.reload({ waitUntil: 'commit' }); await p.waitForTimeout(250);
  ok(!(await p.evaluate(() => document.documentElement.classList.contains('intro'))), `${w}: the opening plays again on reload`);
  // someone who scrolls straight away is not kept waiting behind the cover
  await p.evaluate(() => sessionStorage.removeItem('tcd-intro'));
  await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.querySelector('.veil') && document.querySelector('h1'), null, { timeout: 5000 });
  await p.waitForTimeout(500);
  await p.mouse.move(200, 300); await p.mouse.wheel(0, 500); await p.waitForTimeout(900);
  const hur = await p.evaluate(() => ({ on: document.documentElement.classList.contains('intro'), veil: getComputedStyle(document.querySelector('.veil')).display, o: getComputedStyle(document.querySelector('.hero-line')).opacity }));
  ok(!hur.on && hur.veil === 'none' && hur.o === '1', `${w}: scrolling does not hurry the opening away (${JSON.stringify(hur)})`);
  for (const other of ['shop.html', 'furniture.html', 'piece/pink-desk.html']) {
    await p.goto(base + other, { waitUntil: 'commit' }); await p.waitForTimeout(250);
    ok(await p.evaluate(() => !document.documentElement.classList.contains('intro') && !document.querySelector('.veil')), `${w}: ${other} has an opening`);
  }
  ok(errs.length === 0, `${w} opening: errors ${errs.join(' | ')}`);
  await ctx.close();
}
if (want('opening')) { // the opening never plays for reduced motion, without script, or when the link points part-way down the page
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
if (want('sharp')) for (const page of ['index.html', 'shop.html', 'furniture.html', 'candles.html', ...SOME_PIECES]) for (const [w, h] of [[1440, 900], [768, 1024], [390, 844]]) {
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
  await ctx.close();
}

// ---------- reduced motion and no script: everything is there, and every picture still opens its page ----------
if (want('plain')) for (const [page, pieces] of [['index.html', 7], ['shop.html', 0], ['furniture.html', 15], ['piece/pink-desk.html', 4]]) {
  let { p, ctx } = await open(page, 1440, 900, { reduce: true });
  let hidden = await p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => getComputedStyle(e).opacity !== '1').length, SEQ);
  ok(hidden === 0, `${page} reduced motion: ${hidden} hidden element(s)`);
  await ctx.close();
  ({ p, ctx } = await open(page, 1440, 900, { js: false }));
  const m = await p.evaluate(sel => ({ hidden: [...document.querySelectorAll(sel)].filter(e => getComputedStyle(e).opacity !== '1').length, adds: [...document.querySelectorAll('.add, .top-cart, .sort, [data-buy], [data-in-cart], .news-form')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length, pieces: [...document.querySelectorAll('.piece')].filter(e => e.getClientRects().length).length, sw: document.documentElement.scrollWidth }), SEQ);
  ok(m.hidden === 0, `${page} no script: ${m.hidden} hidden element(s)`);
  ok(m.adds === 0, `${page} no script: ${m.adds} cart, sort or sign-up control(s) show that cannot work`);
  ok(m.pieces === pieces, `${page} no script: ${m.pieces} pieces show`);
  ok(m.sw <= 1440, `${page} no script: sideways scroll`);
  await p.screenshot({ path: `shots/${which}-noscript-${page.replace('.html', '').replace('/', '-')}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  if (page === 'shop.html') {
    await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.locator('#candles .cat-photo').click()]);
    ok(await p.evaluate(() => location.pathname.endsWith('/candles.html') && document.querySelectorAll('.kind .piece').length === 4), 'no script: the Candles picture does not open the Candles page');
    await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.locator('#p-twine-candles .piece-photo').click()]);
    ok(await p.evaluate(() => location.pathname.endsWith('/piece/twine-candles.html') && getComputedStyle(document.querySelector('.pp-name')).opacity === '1'), 'no script: a candle photo does not open its page');
  }
  await ctx.close();
}

console.log(`${which}${parts.length ? ' ' + parts : ''}: ${pass} pass, ${fail} fail`);
await b.close();
await site.close();
process.exit(fail ? 1 : 0);
