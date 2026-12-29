// node tools/check.mjs [chrome|webkit]   functional walk + screenshots into shots/
import { chromium, webkit } from './pw.mjs';
import fs from 'fs';
const which = process.argv[2] || 'chrome';
const url = 'file:///' + process.cwd().replace(/\\/g, '/') + '/index.html';
fs.mkdirSync('shots', { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const b = which === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });

async function open(w, h, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: opts.dpr || 1, reducedMotion: opts.reduce ? 'reduce' : 'no-preference', javaScriptEnabled: opts.js !== false, hasTouch: !!opts.touch });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(1400);
  return { p, ctx, errs };
}
async function walk(p) {
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(120); }
  await p.waitForTimeout(1800);
}

// ---------- desktop sizes: the first screen ----------
for (const [w, h] of [[1440, 900], [1920, 1080], [1280, 720], [1100, 800], [1024, 768], [768, 1024], [390, 844], [360, 640]]) {
  const { p, ctx, errs } = await open(w, h);
  const m = await p.evaluate(() => {
    const h1 = document.querySelector('h1'), r = h1.getBoundingClientRect(), panel = document.querySelector('.panel').getBoundingClientRect();
    const spans = [...h1.querySelectorAll('span')].map(s => { const q = s.getBoundingClientRect(); return [q.left, q.right]; });
    const btn = document.querySelector('.panel .button').getBoundingClientRect();
    const links = document.querySelector('.panel-links').getBoundingClientRect();
    return { h1: [r.top, r.bottom], panel: [panel.left, panel.right, panel.top, panel.bottom], spans, btnBottom: btn.bottom, linksBottom: links.bottom, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight,
      broken: [...document.images].filter(i => i.id !== 'sheet-img' && i.complete && !i.naturalWidth).length };
  });
  ok(m.sw <= m.iw, `${w}: sideways scroll ${m.sw} > ${m.iw}`);
  ok(m.spans.every(s => s[0] >= m.panel[0] && s[1] <= m.panel[1] - 8), `${w}: name runs outside its panel ${JSON.stringify(m.spans)} vs ${m.panel}`);
  ok(m.linksBottom <= m.panel[3] + 1, `${w}: panel links overflow panel`);
  ok(m.btnBottom <= m.ih, `${w}x${h}: See the shop button below the first screen (${Math.round(m.btnBottom)})`);
  ok(m.broken === 0, `${w}: ${m.broken} broken images`);
  ok(errs.length === 0, `${w}: errors ${errs.join(' | ')}`);
  await p.screenshot({ path: `shots/${which}-first-${w}x${h}.jpg`, type: 'jpeg', quality: 80 });
  await ctx.close();
}

// ---------- rows end flush, nothing overlaps, at several widths ----------
for (const w of [1440, 1920, 1280, 1100, 900, 768, 700]) {
  const { p, ctx } = await open(w, 900);
  await walk(p);
  const rows = await p.evaluate(() => [...document.querySelectorAll('[data-run]')].map(run => {
    const box = run.querySelector('.run-frames').getBoundingClientRect();
    const tile = run.querySelector('.run-tile').getBoundingClientRect();
    const ps = [...run.querySelectorAll('.piece')].map(f => { const r = f.getBoundingClientRect(); const ph = f.querySelector('.piece-photo').getBoundingClientRect(); return { l: r.left, r: r.right, t: Math.round(r.top), b: r.bottom, h: ph.height, lift: f.classList.contains('lift'), capH: f.querySelector('figcaption').scrollHeight, capC: f.querySelector('figcaption').clientHeight }; });
    const byTop = {}; ps.forEach(q => { (byTop[q.t] = byTop[q.t] || []).push(q); });
    const tops = Object.keys(byTop).map(Number).sort((a, b) => a - b);
    const ends = tops.map(t => Math.max(...byTop[t].map(q => q.r)));
    const T = tile.height;
    return { id: run.id, right: box.right - 8, ends, n: ps.length, T, hs: ps.filter(q => !q.lift).map(q => Math.round(q.h)), capOver: ps.filter(q => q.capH > q.capC + 1).length };
  }));
  for (const r of rows) {
    const flush = r.ends.slice(0, -1).every(e => Math.abs(e - r.right) <= 1.5);
    ok(flush, `${w}: ${r.id} rows not flush: ends ${r.ends.map(Math.round)} vs ${Math.round(r.right)}`);
    ok(r.ends.every(e => e <= r.right + 1), `${w}: ${r.id} a row runs past the edge`);
    ok(r.hs.every(h => h >= r.T * 0.7 && h <= r.T * 1.62), `${w}: ${r.id} photo heights out of range ${r.hs} (T ${r.T})`);
    ok(r.capOver === 0, `${w}: ${r.id} ${r.capOver} caption(s) taller than their slot`);
  }
  await ctx.close();
}

// ---------- the list, the piece view, the form (desktop + phone) ----------
for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
  const { p, ctx, errs } = await open(w, h, { touch });
  await p.evaluate(() => document.querySelector('#furniture').scrollIntoView({ behavior: 'instant' }));
  await p.waitForTimeout(900);
  ok(await p.locator('#fab').isHidden(), `${w}: list button shows with an empty list`);
  await p.locator('[data-add="sage-nightstand"]').click();
  await p.locator('[data-add="painted-bench"]').scrollIntoViewIfNeeded();
  await p.locator('[data-add="painted-bench"]').click();
  ok(await p.locator('[data-add="sage-nightstand"]').getAttribute('aria-pressed') === 'true', `${w}: plus did not press`);
  ok(await p.locator('#fab').isVisible(), `${w}: list button missing after adding`);
  ok((await p.locator('#fab').innerText()).includes('2 pieces'), `${w}: list button count wrong`);
  await p.screenshot({ path: `shots/${which}-list-${w}.jpg`, type: 'jpeg', quality: 80 });
  // piece view
  await p.locator('#p-mustard-armchair .piece-photo').scrollIntoViewIfNeeded();
  await p.locator('#p-mustard-armchair .piece-photo').click();
  await p.waitForTimeout(600);
  ok(await p.locator('#sheet').evaluate(d => d.open), `${w}: piece view did not open`);
  ok((await p.locator('#sheet-name').innerText()) === 'Mustard armchair', `${w}: piece view name wrong`);
  const fits = await p.evaluate(() => { const r = document.querySelector('#sheet').getBoundingClientRect(); const a = document.querySelector('.sheet-actions').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && a.bottom <= r.bottom + 1; });
  ok(fits, `${w}: piece view does not fit the screen`);
  await p.screenshot({ path: `shots/${which}-piece-${w}.jpg`, type: 'jpeg', quality: 80 });
  await p.locator('#sheet-add').click();
  ok((await p.locator('#sheet-add').innerText()).startsWith('On your list'), `${w}: piece view add button did not change`);
  await p.locator('#sheet-ask').click();
  await p.waitForTimeout(1500);
  ok(!(await p.locator('#sheet').evaluate(d => d.open)), `${w}: piece view stayed open after Ask`);
  const line = await p.locator('#ask-list').innerText();
  ok(line.includes('Sage green nightstand') && line.includes('Painted bench') && line.includes('Mustard armchair'), `${w}: ask line wrong: ${line}`);
  ok(await p.locator('#ask-strip img').count() === 3, `${w}: strip should show the 3 picked photos`);
  ok(await p.locator('#fab').isHidden(), `${w}: list button should hide once the form shows`);
  ok(await p.evaluate(() => { const r = document.querySelector('#ask').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), `${w}: did not arrive at the form`);
  // form
  await p.locator('.cell-send').click();
  ok((await p.locator('#ask-status').innerText()).includes('name'), `${w}: empty form should ask for a name`);
  await p.fill('#ask-name', 'Test Visitor'); await p.fill('#ask-email', 'not-an-email');
  await p.locator('.cell-send').click();
  ok((await p.locator('#ask-status').innerText()).includes('email'), `${w}: bad email not caught`);
  await p.fill('#ask-email', 'visitor@example.com');
  const before = await p.evaluate(() => document.documentElement.scrollHeight);
  await p.locator('.cell-send').click();
  ok((await p.locator('#ask-status').innerText()).startsWith('Sample only'), `${w}: sample notice missing after send`);
  ok(before === await p.evaluate(() => document.documentElement.scrollHeight), `${w}: page height changed on send`);
  await p.screenshot({ path: `shots/${which}-ask-${w}.jpg`, type: 'jpeg', quality: 80 });
  // the list survives a reload, and removing works
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(800);
  ok(await p.locator('[data-add="painted-bench"]').getAttribute('aria-pressed') === 'true', `${w}: list lost on reload`);
  for (const s of ['sage-nightstand', 'painted-bench', 'mustard-armchair']) { await p.locator(`[data-add="${s}"]`).scrollIntoViewIfNeeded(); await p.locator(`[data-add="${s}"]`).click(); }
  ok(await p.locator('#fab').isHidden(), `${w}: list button stays after emptying the list`);
  ok((await p.locator('#ask-list').innerText()).startsWith('No pieces picked'), `${w}: empty line did not come back`);
  // escape closes the piece view; a wall frame opens it too
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(400);
  await p.locator('.wall .frame').first().click(); await p.waitForTimeout(500);
  ok(await p.locator('#sheet').evaluate(d => d.open), `${w}: wall frame did not open the piece view`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(!(await p.locator('#sheet').evaluate(d => d.open)), `${w}: Escape did not close the piece view`);
  ok(errs.length === 0, `${w}: errors ${errs.join(' | ')}`);
  await ctx.close();
}

// ---------- every picture has enough pixels at 2x; reveals all finish ----------
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const { p, ctx } = await open(w, h, { dpr: 2 });
  await walk(p);
  const soft = await p.evaluate(async () => {
    const out = [];
    for (const i of document.images) {
      const r = i.getBoundingClientRect(); if (!r.width) continue;
      const im = new Image(); im.src = i.currentSrc; await im.decode().catch(() => {});
      const need = Math.max(r.width / (i.width / i.height > r.width / r.height ? (r.height * (i.width / i.height)) / r.width : 1), r.width) * 2;
      const shownW = getComputedStyle(i).objectFit === 'cover' ? Math.max(r.width, r.height * im.naturalWidth / im.naturalHeight) : r.width;
      if (im.naturalWidth < shownW * 2 * 0.8) out.push(`${i.currentSrc.split('/').pop()} ${im.naturalWidth}px for ${Math.round(shownW)}px`);
    }
    return out;
  });
  ok(soft.length === 0, `${w}@2x soft pictures: ${soft.slice(0, 8).join('; ')}`);
  const hidden = await p.evaluate(() => [...document.querySelectorAll('[data-reveal], [data-run] .piece, [data-run] .run-tile, [data-rise]')].filter(e => e.getClientRects().length && getComputedStyle(e).opacity !== '1').length);
  ok(hidden === 0, `${w}: ${hidden} element(s) never finished appearing`);
  await ctx.close();
}

// ---------- reduced motion and no script: everything is there ----------
{
  const { p, ctx } = await open(1440, 900, { reduce: true });
  const hidden = await p.evaluate(() => [...document.querySelectorAll('[data-reveal], [data-run] .piece, [data-run] .run-tile, [data-rise]')].filter(e => getComputedStyle(e).opacity !== '1').length);
  ok(hidden === 0, `reduced motion: ${hidden} hidden element(s)`);
  await ctx.close();
}
{
  const { p, ctx } = await open(1440, 900, { js: false });
  const m = await p.evaluate(() => ({ hidden: [...document.querySelectorAll('[data-reveal], .piece, .run-tile, [data-rise]')].filter(e => getComputedStyle(e).opacity !== '1').length, adds: [...document.querySelectorAll('.add')].filter(e => getComputedStyle(e).display !== 'none').length, pieces: document.querySelectorAll('.piece').length, sw: document.documentElement.scrollWidth }));
  ok(m.hidden === 0, `no script: ${m.hidden} hidden element(s)`);
  ok(m.adds === 0, 'no script: plus buttons should not show');
  ok(m.pieces === 33, `no script: ${m.pieces} pieces in the markup`);
  ok(m.sw <= 1440, 'no script: sideways scroll');
  await p.screenshot({ path: `shots/${which}-noscript.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  await ctx.close();
}

console.log(`${which}: ${pass} pass, ${fail} fail`);
await b.close();
process.exit(fail ? 1 : 0);
