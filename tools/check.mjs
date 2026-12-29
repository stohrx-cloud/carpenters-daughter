// node tools/check.mjs [chrome|webkit]   functional walk + screenshots into shots/
import { chromium, webkit } from './pw.mjs';
import fs from 'fs';
const which = process.argv[2] || 'chrome';
const url = 'file:///' + process.cwd().replace(/\\/g, '/') + '/index.html';
fs.mkdirSync('shots', { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const b = which === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const SEQ = '[data-seq] > *, [data-seq] .grid > *, [data-seq] .tiles > *, [data-seq] .find-cards > *, [data-reveal], .hero-words > *, .hero-photo img';

async function open(w, h, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: opts.dpr || 1, reducedMotion: opts.reduce ? 'reduce' : 'no-preference', javaScriptEnabled: opts.js !== false, hasTouch: !!opts.touch });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(1900);
  return { p, ctx, errs };
}
async function walk(p) {
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(120); }
  await p.waitForTimeout(2200);
}

// ---------- the first screen at eight sizes ----------
for (const [w, h] of [[1440, 900], [1920, 1080], [1280, 720], [1100, 800], [1024, 768], [768, 1024], [390, 844], [360, 640]]) {
  const { p, ctx, errs } = await open(w, h);
  const m = await p.evaluate(() => {
    const h1 = document.querySelector('h1'), r = h1.getBoundingClientRect(), box = document.querySelector('.hero-words').getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents(h1);
    const lines = new Set([...range.getClientRects()].map(q => Math.round(q.top))).size;
    const btn = document.querySelector('.hero .button').getBoundingClientRect();
    const photos = [...document.querySelectorAll('.hero-photo')].map(e => { const q = e.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height), Math.round(q.top)]; });
    return { lines, h1: [r.left, r.right], box: [box.left, box.right], btnBottom: btn.bottom, photos, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight,
      size: parseFloat(getComputedStyle(h1).fontSize),
      broken: [...document.images].filter(i => i.id !== 'sheet-img' && i.complete && !i.naturalWidth).length };
  });
  ok(m.sw <= m.iw, `${w}: sideways scroll ${m.sw} > ${m.iw}`);
  ok(m.lines <= 2, `${w}: the name takes ${m.lines} lines`);
  ok(m.h1[0] >= m.box[0] - 1 && m.h1[1] <= m.box[1] + 1, `${w}: the name runs outside its column`);
  ok(m.btnBottom <= m.ih, `${w}x${h}: Shop button below the first screen (${Math.round(m.btnBottom)})`);
  ok(m.photos.every(q => q[0] > 120 && q[1] > 180), `${w}: a first-screen photo is too small ${JSON.stringify(m.photos)}`);
  ok(m.photos.some(q => q[2] < m.ih - 80), `${w}x${h}: no photo on the first screen`);
  ok(m.broken === 0, `${w}: ${m.broken} broken images`);
  ok(errs.length === 0, `${w}: errors ${errs.join(' | ')}`);
  await p.screenshot({ path: `shots/${which}-first-${w}x${h}.jpg`, type: 'jpeg', quality: 80 });
  await ctx.close();
}

// ---------- every grid is full: no holes, no card past the edge, captions fit ----------
for (const w of [1920, 1440, 1280, 1100, 900, 768, 700, 699, 390, 360]) {
  const { p, ctx } = await open(w, 900);
  await walk(p);
  const grids = await p.evaluate(() => [...document.querySelectorAll('.grid, .tiles')].map(g => {
    const box = g.getBoundingClientRect(), gap = parseFloat(getComputedStyle(g).columnGap);
    const cards = [...g.children].map(c => { const r = c.getBoundingClientRect(); const ph = c.querySelector('.piece-photo, .tile-photo').getBoundingClientRect(); const cap = c.querySelector('figcaption'); return { l: r.left, r: r.right, t: r.top, b: r.bottom, pw: ph.width, ph: ph.height, over: cap ? cap.scrollHeight > cap.clientHeight + 1 : false }; });
    const area = cards.reduce((s, c) => s + (c.r - c.l + gap) * (c.b - c.t + gap), 0);
    return { id: g.parentElement.id, n: cards.length, fill: area / ((box.width + gap) * (box.height + gap)), past: cards.filter(c => c.l < box.left - 1 || c.r > box.right + 1).length,
      tiny: cards.filter(c => c.pw < 100 || c.ph < 100).length, over: cards.filter(c => c.over).length,
      overlap: cards.some((a, i) => cards.some((c, j) => j > i && a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1)) };
  }));
  for (const g of grids) {
    ok(Math.abs(g.fill - 1) < 0.012, `${w}: ${g.id} grid has a hole or a short row (filled ${(g.fill * 100).toFixed(1)}%)`);
    ok(g.past === 0, `${w}: ${g.id} a card runs past the edge`);
    ok(g.tiny === 0, `${w}: ${g.id} a photo collapsed`);
    ok(g.over === 0, `${w}: ${g.id} a caption is cut`);
    ok(!g.overlap, `${w}: ${g.id} cards overlap`);
  }
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}: sideways scroll after walking the page`);
  const titles = await p.evaluate(() => [...document.querySelectorAll('.title span')].filter(s => { const range = document.createRange(); range.selectNodeContents(s); return new Set([...range.getClientRects()].map(q => Math.round(q.top))).size > 2; }).length);
  ok(titles === 0, `${w}: ${titles} title(s) over two lines`);
  await ctx.close();
}

// ---------- the list, the piece view, the form (desktop + phone) ----------
for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
  const { p, ctx, errs } = await open(w, h, { touch });
  await p.evaluate(() => document.querySelector('#furniture').scrollIntoView({ behavior: 'instant' }));
  await p.waitForTimeout(1600);
  ok(await p.locator('#fab').isHidden(), `${w}: list button shows with an empty list`);
  await p.locator('[data-add="sage-nightstand"]').scrollIntoViewIfNeeded();
  await p.locator('[data-add="sage-nightstand"]').click();
  await p.locator('[data-add="painted-bench"]').scrollIntoViewIfNeeded();
  await p.locator('[data-add="painted-bench"]').click();
  ok(await p.locator('[data-add="sage-nightstand"]').getAttribute('aria-pressed') === 'true', `${w}: plus did not press`);
  ok(await p.locator('#fab').isVisible(), `${w}: list button missing after adding`);
  ok((await p.locator('#fab').innerText()).toLowerCase().includes('2 pieces'), `${w}: list button count wrong`);
  ok((await p.locator('#list-count').innerText()) === '2', `${w}: header count wrong`);
  await p.screenshot({ path: `shots/${which}-list-${w}.jpg`, type: 'jpeg', quality: 80 });
  // piece view
  await p.locator('#p-mustard-armchair .piece-photo').scrollIntoViewIfNeeded();
  await p.locator('#p-mustard-armchair .piece-photo').click();
  await p.waitForTimeout(700);
  ok(await p.locator('#sheet').evaluate(d => d.open), `${w}: piece view did not open`);
  ok((await p.locator('#sheet-name').innerText()) === 'Mustard armchair', `${w}: piece view name wrong`);
  const fits = await p.evaluate(() => { const r = document.querySelector('#sheet').getBoundingClientRect(); const a = document.querySelector('.sheet-actions').getBoundingClientRect(); const ph = document.querySelector('.sheet-photo').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && a.bottom <= r.bottom + 1 && ph.height > 150; });
  ok(fits, `${w}: piece view does not fit the screen`);
  await p.screenshot({ path: `shots/${which}-piece-${w}.jpg`, type: 'jpeg', quality: 80 });
  await p.locator('#sheet-add').click();
  ok((await p.locator('#sheet-add').innerText()).toLowerCase().startsWith('on your list'), `${w}: piece view add button did not change`);
  await p.locator('#sheet-ask').click();
  await p.waitForTimeout(1800);
  ok(!(await p.locator('#sheet').evaluate(d => d.open)), `${w}: piece view stayed open after Ask`);
  const line = await p.locator('#ask-list').innerText();
  ok(line.includes('Sage green nightstand') && line.includes('Painted bench') && line.includes('Mustard armchair'), `${w}: ask line wrong: ${line}`);
  ok(await p.locator('#ask-strip img').count() === 3, `${w}: strip should show the 3 picked photos`);
  ok(await p.locator('#fab').isHidden(), `${w}: list button should hide once the form shows`);
  ok(await p.evaluate(() => { const r = document.querySelector('#ask').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), `${w}: did not arrive at the form`);
  // form
  const send = p.locator('#ask-form .button');
  await send.scrollIntoViewIfNeeded();
  await send.click();
  ok((await p.locator('#ask-status').innerText()).includes('name'), `${w}: empty form should ask for a name`);
  await p.fill('#ask-name', 'Test Visitor'); await p.fill('#ask-email', 'not-an-email');
  await send.click();
  ok((await p.locator('#ask-status').innerText()).includes('email'), `${w}: bad email not caught`);
  await p.fill('#ask-email', 'visitor@example.com');
  const before = await p.evaluate(() => document.documentElement.scrollHeight);
  await send.click();
  ok((await p.locator('#ask-status').innerText()).startsWith('Sample only'), `${w}: sample notice missing after send`);
  ok(before === await p.evaluate(() => document.documentElement.scrollHeight), `${w}: page height changed on send`);
  await p.screenshot({ path: `shots/${which}-ask-${w}.jpg`, type: 'jpeg', quality: 80 });
  // the list survives a reload, and removing works
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(900);
  ok(await p.locator('[data-add="painted-bench"]').getAttribute('aria-pressed') === 'true', `${w}: list lost on reload`);
  for (const s of ['sage-nightstand', 'painted-bench', 'mustard-armchair']) { await p.locator(`[data-add="${s}"]`).scrollIntoViewIfNeeded(); await p.locator(`[data-add="${s}"]`).click(); }
  ok(await p.locator('#fab').isHidden(), `${w}: list button stays after emptying the list`);
  ok((await p.locator('#ask-list').innerText()).startsWith('No pieces picked'), `${w}: empty line did not come back`);
  ok(await p.locator('#ask-strip').isHidden(), `${w}: empty strip still shows`);
  // escape closes the piece view; a tile jumps to its kind
  await p.locator('#p-peonies .piece-photo').scrollIntoViewIfNeeded();
  await p.locator('#p-peonies .piece-photo').click(); await p.waitForTimeout(500);
  ok(await p.locator('#sheet').evaluate(d => d.open), `${w}: large photo did not open the piece view`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(!(await p.locator('#sheet').evaluate(d => d.open)), `${w}: Escape did not close the piece view`);
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300);
  await p.locator('.tile[href="#candles"]').scrollIntoViewIfNeeded();
  await p.locator('.tile[href="#candles"]').click(); await p.waitForTimeout(1800);
  ok(await p.evaluate(() => { const r = document.querySelector('#candles').getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > 0; }), `${w}: Candles tile did not go to Candles`);
  ok(errs.length === 0, `${w}: errors ${errs.join(' | ')}`);
  await ctx.close();
}

// ---------- every picture has enough pixels at 2x; everything finishes appearing ----------
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const { p, ctx } = await open(w, h, { dpr: 2 });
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
  ok(soft.length === 0, `${w}@2x soft pictures: ${soft.slice(0, 8).join('; ')}`);
  const hidden = await p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && getComputedStyle(e).opacity !== '1').length, SEQ);
  ok(hidden === 0, `${w}: ${hidden} element(s) never finished appearing`);
  await ctx.close();
}

// ---------- reduced motion and no script: everything is there ----------
{
  const { p, ctx } = await open(1440, 900, { reduce: true });
  const hidden = await p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => getComputedStyle(e).opacity !== '1').length, SEQ);
  ok(hidden === 0, `reduced motion: ${hidden} hidden element(s)`);
  await ctx.close();
}
{
  const { p, ctx } = await open(1440, 900, { js: false });
  const m = await p.evaluate(sel => ({ hidden: [...document.querySelectorAll(sel)].filter(e => getComputedStyle(e).opacity !== '1').length, adds: [...document.querySelectorAll('.add')].filter(e => getComputedStyle(e).display !== 'none').length, pieces: document.querySelectorAll('.piece').length, sw: document.documentElement.scrollWidth }), SEQ);
  ok(m.hidden === 0, `no script: ${m.hidden} hidden element(s)`);
  ok(m.adds === 0, 'no script: plus buttons should not show');
  ok(m.pieces === 29, `no script: ${m.pieces} pieces in the markup`);
  ok(m.sw <= 1440, 'no script: sideways scroll');
  await p.screenshot({ path: `shots/${which}-noscript.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  await ctx.close();
}

console.log(`${which}: ${pass} pass, ${fail} fail`);
await b.close();
process.exit(fail ? 1 : 0);
