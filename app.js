/* The Carpenter's Daughter sample: the list, the piece view, the ask form. No libraries. */
(function () {
  'use strict';

  var data = JSON.parse(document.getElementById('pieces').textContent);
  var bySlug = {};
  data.pieces.forEach(function (p) { bySlug[p.slug] = p; });
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var KEY = 'tcd-list';

  /* ---------- the list ---------- */
  var list = [];
  try {
    list = JSON.parse(localStorage.getItem(KEY) || '[]').filter(function (s) { return bySlug[s]; });
  } catch (e) { list = []; }

  var fab = document.getElementById('fab');
  var askList = document.getElementById('ask-list');
  var strip = document.getElementById('ask-strip');
  var EMPTY_LINE = askList.textContent;
  var askSeen = false;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* private mode: the list lasts for this visit */ }
  }

  function stripImg(slug) {
    var p = bySlug[slug];
    var img = document.createElement('img');
    img.src = 'assets/img/' + slug + '-480.webp';
    img.width = p.w; img.height = p.h; img.alt = p.alt; img.decoding = 'async';
    return img;
  }

  function render() {
    document.querySelectorAll('[data-add]').forEach(function (b) {
      var on = list.indexOf(b.dataset.add) > -1;
      var name = bySlug[b.dataset.add].name;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', (on ? 'Remove ' + name + ' from' : 'Add ' + name + ' to') + ' your list');
    });
    fab.textContent = 'Ask about ' + (list.length === 1 ? '1 piece' : list.length + ' pieces');
    fab.hidden = list.length === 0 || askSeen;
    if (list.length) {
      askList.textContent = 'Asking about: ' + list.map(function (s) { return bySlug[s].name; }).join(', ') + '.';
    } else {
      askList.textContent = EMPTY_LINE;
    }
    var show = list.length ? list : data.strip;
    strip.textContent = '';
    show.forEach(function (s) { strip.appendChild(stripImg(s)); });
    syncSheet();
  }

  function toggle(slug) {
    var i = list.indexOf(slug);
    if (i > -1) list.splice(i, 1); else list.push(slug);
    save(); render();
  }

  document.addEventListener('click', function (ev) {
    var add = ev.target.closest('[data-add]');
    if (add) { toggle(add.dataset.add); return; }
    var open = ev.target.closest('[data-open]');
    if (open && sheet.showModal) { ev.preventDefault(); openSheet(open.dataset.open); }
  });

  /* the button that follows you hides once the form is on screen */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      askSeen = es[0].isIntersecting;
      fab.hidden = list.length === 0 || askSeen;
    }, { threshold: 0.15 }).observe(document.getElementById('ask'));
  }

  /* ---------- the piece view ---------- */
  var sheet = document.getElementById('sheet');
  var sheetImg = document.getElementById('sheet-img');
  var sheetName = document.getElementById('sheet-name');
  var sheetKind = document.getElementById('sheet-kind');
  var sheetAdd = document.getElementById('sheet-add');
  var current = null;

  function syncSheet() {
    if (!current) return;
    sheetAdd.textContent = list.indexOf(current) > -1 ? 'On your list. Remove it' : 'Add to my list';
  }

  function openSheet(slug) {
    var p = bySlug[slug];
    if (!p) return;
    current = slug;
    sheetImg.removeAttribute('srcset');
    sheetImg.src = 'assets/img/' + slug + '-480.webp';
    sheetImg.width = p.w; sheetImg.height = p.h; sheetImg.alt = p.alt;
    sheetImg.sizes = '(max-width: 699px) 100vw, 540px';
    sheetImg.srcset = ['480', '960', '1600'].map(function (w) { return 'assets/img/' + slug + '-' + w + '.webp ' + w + 'w'; }).join(', ');
    sheetName.textContent = p.name;
    sheetKind.textContent = data.kinds[p.kind];
    syncSheet();
    sheet.showModal();
  }

  sheetAdd.addEventListener('click', function () { if (current) toggle(current); });
  document.getElementById('sheet-close').addEventListener('click', function () { sheet.close(); });
  document.getElementById('sheet-ask').addEventListener('click', function () {
    if (current && list.indexOf(current) === -1) { list.push(current); save(); render(); }
    sheet.close();
  });
  sheet.addEventListener('click', function (ev) { if (ev.target === sheet) sheet.close(); });
  sheet.addEventListener('close', function () { current = null; });

  /* ---------- the form (sample: nothing leaves the page) ---------- */
  var form = document.getElementById('ask-form');
  var status = document.getElementById('ask-status');
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = form.elements.name, email = form.elements.email;
    if (!name.value.trim()) { status.textContent = 'Add your name first.'; name.focus(); return; }
    if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) { status.textContent = 'Add an email Julia can reply to.'; email.focus(); return; }
    status.textContent = 'Sample only: nothing was sent. On the finished site this goes to Julia\'s inbox.';
  });

  /* ---------- drag the photo strip with a mouse ---------- */
  (function () {
    var down = false, startX = 0, startLeft = 0, moved = false;
    strip.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType !== 'mouse') return;
      down = true; moved = false; startX = ev.clientX; startLeft = strip.scrollLeft;
    });
    window.addEventListener('pointermove', function (ev) {
      if (!down) return;
      var dx = ev.clientX - startX;
      if (Math.abs(dx) > 4) { moved = true; strip.classList.add('is-dragging'); }
      if (moved) strip.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', function () { down = false; strip.classList.remove('is-dragging'); });
  })();

  /* ---------- fit the shop rows: every row ends on the right edge ---------- */
  (function () {
    var wide = window.matchMedia('(min-width: 700px)');
    var runs = [].slice.call(document.querySelectorAll('[data-run]'));
    var GAP = 8, CAP = 64;

    function ratio(el) { return parseFloat(el.style.getPropertyValue('--r')) || 1; }
    function set(el, w, h) { el.style.setProperty('--w', Math.floor(w) + 'px'); el.style.setProperty('--h', Math.round(h) + 'px'); }
    function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

    /* split ratios r[] into rows of width W, each as near to height T as it can be */
    function split(r, W, T) {
      var n = r.length, best = [0], cut = [0];
      for (var j = 1; j <= n; j++) {
        best[j] = Infinity;
        for (var i = j - 1; i >= 0 && j - i <= 8; i--) {
          var k = j - i, h = (W - GAP * (k - 1)) / sum(r.slice(i, j)), cost;
          if (j === n && h > T * 1.45) cost = 0.5 + (1 - (T * sum(r.slice(i, j)) + GAP * (k - 1)) / W);
          else if (h > T * 1.6 || h < T * 0.8) cost = 50;
          else cost = Math.pow((h - T) / T, 2) * (h < T ? 9 : 4);
          if (best[i] + cost < best[j]) { best[j] = best[i] + cost; cut[j] = i; }
        }
      }
      var rows = [];
      for (var e = n; e > 0; e = cut[e]) rows.unshift([cut[e], e]);
      return rows;
    }

    /* one row: whole-pixel widths that add up to exactly W (unless the row is left short on purpose) */
    function setRow(items, r, h, W, full) {
      var ws = r.map(function (x) { return Math.floor(h * x); });
      var spare = full ? W - GAP * (ws.length - 1) - sum(ws) : 0;
      items.forEach(function (el, i) { set(el, ws[i] + (i < spare ? 1 : 0), h); });
    }

    function place(items, r, rows, W, T) {
      rows.forEach(function (row, idx) {
        var k = row[1] - row[0], h = (W - GAP * (k - 1)) / sum(r.slice(row[0], row[1])), full = true;
        if (idx === rows.length - 1 && h > T * 1.45) { h = T; full = false; }
        setRow(items.slice(row[0], row[1]), r.slice(row[0], row[1]), h, W, full);
      });
    }

    function fitRun(run) {
        var box = run.querySelector('.run-frames');
        var items = [].slice.call(box.querySelectorAll('.piece'));
        if (!wide.matches) {
          run._w = 0;
          items.forEach(function (el) { el.style.removeProperty('--w'); el.style.removeProperty('--h'); });
          return;
        }
        var W = Math.floor(box.getBoundingClientRect().width) - GAP;
        var T = run.querySelector('.run-tile').offsetHeight;
        if (W < 200 || !T || (run._w === W && run._t === T)) return;
        run._w = W; run._t = T;
        var lift = items[0].classList.contains('lift') ? items.shift() : null;
        var r = items.map(ratio), start = 0;
        if (lift) {
          /* two rows sit beside the tall photo; solve its width so all three end together */
          var rl = ratio(lift), pick = null;
          for (var a = 1; a <= 4; a++) for (var b = 1; b <= 4 && a + b <= r.length; b++) {
            var R1 = sum(r.slice(0, a)), R2 = sum(r.slice(a, a + b));
            var wl = rl * ((W - GAP * a) / R1 + (W - GAP * b) / R2 + CAP) / (1 + rl / R1 + rl / R2);
            var h1 = (W - wl - GAP * a) / R1, h2 = (W - wl - GAP * b) / R2;
            var cost = Math.abs(h1 - T) + Math.abs(h2 - T);
            if (h1 > 0 && h2 > 0 && (!pick || cost < pick.cost)) pick = { a: a, b: b, wl: wl, h1: h1, h2: h2, cost: cost };
          }
          if (pick) {
            var wl = Math.floor(pick.wl), side = W - wl - GAP;
            var h1 = Math.round(pick.h1), h2 = Math.round(pick.h2);
            set(lift, wl, h1 + h2 + CAP);
            setRow(items.slice(0, pick.a), r.slice(0, pick.a), h1, side, true);
            setRow(items.slice(pick.a, pick.a + pick.b), r.slice(pick.a, pick.a + pick.b), h2, side, true);
            start = pick.a + pick.b;
          }
        }
        var rest = r.slice(start);
        if (rest.length) place(items.slice(start), rest, split(rest, W, T), W, T);
    }

    function fit() { runs.forEach(fitRun); }

    /* refit whenever a row's own width changes, however that came about */
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function (es) { es.forEach(function (en) { fitRun(en.target.closest('[data-run]')); }); });
      runs.forEach(function (run) { ro.observe(run.querySelector('.run-frames')); });
    } else {
      var t = 0;
      window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fit, 120); });
    }
    wide.addEventListener('change', fit);
    window.addEventListener('load', fit);
    fit();
  })();

  /* ---------- entrances ---------- */
  var targets = document.querySelectorAll('[data-reveal], [data-run]');
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* ---------- the wall drifts a little as the page scrolls ---------- */
  (function () {
    if (reduce) return;
    var wall = document.querySelector('.wall');
    var cols = [
      [document.querySelector('.c1'), -0.05],
      [document.querySelector('.c2'), -0.13],
      [document.querySelector('.c5'), -0.09],
      [document.querySelector('.c6'), -0.16]
    ];
    var wide = window.matchMedia('(min-width: 700px)');
    var ticking = false;
    function apply() {
      ticking = false;
      var y = wide.matches ? Math.min(window.scrollY, wall.offsetHeight + 200) : 0;
      cols.forEach(function (c) { c[0].style.transform = y ? 'translate3d(0,' + (y * c[1]).toFixed(1) + 'px,0)' : ''; });
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(apply); }
    }, { passive: true });
    wide.addEventListener('change', apply);
    apply();
  })();

  render();
})();
