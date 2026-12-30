/* The Carpenter's Daughter, /1: the opening, the photo stage, the cart, the width filter, sorting, entrances. No libraries. */
(function () {
  'use strict';

  var root = document.documentElement;
  var data = window.TCD1 || { kinds: {}, pieces: [] };
  var LINK = root.dataset.link || '';
  var ASSETS = root.dataset.assets || '../';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  var EASE_IO = 'cubic-bezier(0.65, 0, 0.35, 1)';
  var KEY = 'tcd1-cart';
  var bySlug = {};
  var grid = document.getElementById('grid');
  data.pieces.forEach(function (p) { bySlug[p.slug] = p; });
  window.TCD1_READY = true;

  function money(n) { return '$' + n.toLocaleString('en-US'); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function all(sel, from) { return [].slice.call((from || document).querySelectorAll(sel)); }

  /* ---------- entrances: each section's parts arrive in turn, once, as it comes into view ---------- */
  var sections = all('[data-in]');
  sections.forEach(function (s) {
    all('.in', s).forEach(function (node, i) { node.style.setProperty('--i', Math.min(i, 8)); });
  });
  function watch() {
    if (reduce || !('IntersectionObserver' in window)) { sections.forEach(function (s) { s.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    sections.forEach(function (s) { io.observe(s); });
  }

  /* ---------- the opening: once per visit, the photograph opens upward in one move while the words arrive ---------- */
  (function () {
    if (!root.classList.contains('intro')) { watch(); return; }
    var panel = window.matchMedia('(max-width: 899px)').matches ? document.querySelector('.hero .phone-photo') : document.querySelector('.stage-photo');
    if (!panel || !panel.animate || window.scrollY > 10) { root.classList.remove('intro'); watch(); return; }
    var open = panel.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
      { duration: 1250, delay: 120, easing: EASE_IO, fill: 'both' });
    root.classList.remove('intro');
    watch();
    function hurry() { open.playbackRate = 4; }
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (t) { window.addEventListener(t, hurry, { passive: true, once: true }); });
    open.finished.then(function () { open.cancel(); });
  })();

  /* ---------- home: the fixed photograph changes with the part of the page being read ---------- */
  (function () {
    var frames = all('.frame');
    if (!frames.length) return;
    var current = frames[0].dataset.frame, resting = current;
    function show(slug) {
      if (!slug || slug === current) return;
      current = slug;
      frames.forEach(function (f) { f.classList.toggle('is-on', f.dataset.frame === slug); });
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { resting = en.target.dataset.photo; show(resting); } });
      }, { rootMargin: '-48% 0px -48% 0px' });
      all('.stage-read [data-photo]').forEach(function (s) { io.observe(s); });
    }
    /* pointing at a category shows its picture; leaving the list goes back */
    all('.kind').forEach(function (k) {
      k.addEventListener('pointerenter', function () { show(k.dataset.show); k.classList.add('is-on'); });
      k.addEventListener('pointerleave', function () { k.classList.remove('is-on'); });
      k.addEventListener('focus', function () { show(k.dataset.show); });
    });
    var list = document.querySelector('.kind-list');
    if (list) list.addEventListener('pointerleave', function () { show(resting); });
  })();

  /* ---------- will it fit: keep only the furniture narrower than the space ---------- */
  (function () {
    var control = document.querySelector('[data-fit-control]');
    var range = document.getElementById('fit-range');
    var out = document.getElementById('fit-out');
    var none = document.getElementById('fit-none');
    if (!control || !range) return;
    control.hidden = false;
    var rows = all('.fit-table tbody tr');
    var cards = all('#grid > [data-w]');
    var countLine = document.getElementById('fit-count');
    var count = document.getElementById('count');
    function apply() {
      var w = +range.value, shown = 0;
      out.textContent = w + ' in';
      rows.concat(cards).forEach(function (r) {
        var fits = +r.dataset.w <= w;
        r.hidden = !fits;
        if (fits) shown++;
      });
      var total = rows.length || cards.length;
      if (countLine) countLine.textContent = shown === total ? 'All ' + total + ' pieces fit.' : shown + ' of ' + total + ' pieces fit in ' + w + ' inches.';
      if (count) count.textContent = shown;
      if (none) none.hidden = shown > 0;
      if (cards.length) lead();
    }
    range.addEventListener('input', apply);
    if (+range.value !== +range.max) apply();
  })();

  /* ---------- a category: sorting ---------- */
  function lead() {
    if (!grid) return;
    var first = null;
    all(':scope > .card', grid).forEach(function (c) {
      c.classList.remove('is-first');
      if (!first && !c.hidden) first = c;
    });
    if (first) first.classList.add('is-first');
  }
  (function () {
    var sort = document.getElementById('sort');
    var label = document.querySelector('[data-sort]');
    if (!sort || !grid) return;
    label.hidden = false;
    function order() {
      var how = sort.value;
      var cards = all(':scope > .card', grid);
      cards.sort(function (a, b) {
        if (how === 'low') return a.dataset.price - b.dataset.price || a.dataset.n - b.dataset.n;
        if (how === 'high') return b.dataset.price - a.dataset.price || a.dataset.n - b.dataset.n;
        return a.dataset.n - b.dataset.n;
      });
      cards.forEach(function (c) { grid.appendChild(c); });
      lead();
    }
    sort.addEventListener('change', order);
    if (sort.value) order();
  })();
  lead();

  /* ---------- the cart ---------- */
  function load() {
    var next = {};
    try {
      var got = JSON.parse(localStorage.getItem(KEY) || '{}');
      Object.keys(got).forEach(function (s) {
        var q = Math.floor(got[s]);
        if (bySlug[s] && q > 0) next[s] = bySlug[s].one ? 1 : Math.min(q, 20);
      });
    } catch (e) { /* a broken saved cart starts empty */ }
    return next;
  }
  var cart = load();
  var box = document.getElementById('cart');
  var items = document.getElementById('cart-items');
  var foot = document.getElementById('cart-foot');
  var empty = document.getElementById('cart-empty');
  var sum = document.getElementById('cart-sum');
  var noteEl = document.getElementById('cart-note');
  var countEl = document.getElementById('cart-count');
  var toast = document.getElementById('toast');
  var NOTE = noteEl.textContent;
  var toastTimer = 0;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* private mode: the cart lasts for this page */ } }
  function slugs() { return Object.keys(cart); }
  function units() { return slugs().reduce(function (n, s) { return n + cart[s]; }, 0); }
  function total() { return slugs().reduce(function (n, s) { return n + cart[s] * bySlug[s].price; }, 0); }

  function row(slug) {
    var p = bySlug[slug], q = cart[slug], href = LINK + 'piece/' + slug + '.html';
    var r = el('div', 'cart-row');
    var thumb = el('a', 'cart-thumb'); thumb.href = href; thumb.tabIndex = -1; thumb.setAttribute('aria-hidden', 'true');
    var im = el('img'); im.src = ASSETS + 'assets/img/' + slug + '-480.webp'; im.width = p.w; im.height = p.h; im.alt = '';
    thumb.appendChild(im);
    r.appendChild(thumb);
    var name = el('a', 'cart-name', p.name); name.href = href;
    r.appendChild(name);
    r.appendChild(el('span', 'cart-price', money(p.price * q)));
    r.appendChild(el('span', 'cart-meta', p.one ? 'One of a kind' : (q > 1 ? money(p.price) + ' each' : data.kinds[p.kind])));
    var tools = el('div', 'cart-tools');
    if (!p.one) {
      var qty = el('div', 'qty');
      var less = el('button', '', '\u2212'); less.type = 'button'; less.dataset.dec = slug; less.setAttribute('aria-label', 'One fewer ' + p.name);
      var more = el('button', '', '+'); more.type = 'button'; more.dataset.inc = slug; more.setAttribute('aria-label', 'One more ' + p.name);
      qty.appendChild(less); qty.appendChild(el('span', '', q)); qty.appendChild(more);
      tools.appendChild(qty);
    }
    var rm = el('button', 'cart-remove', 'Remove'); rm.type = 'button'; rm.dataset.remove = slug; rm.setAttribute('aria-label', 'Remove ' + p.name);
    tools.appendChild(rm);
    r.appendChild(tools);
    return r;
  }

  function render() {
    var n = units();
    all('[data-add]').forEach(function (b) {
      var p = bySlug[b.dataset.add];
      if (!p) return;
      var on = !!cart[p.slug];
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? p.name + ' is in the cart. Open the cart' : 'Add ' + p.name + ' to the cart');
    });
    countEl.textContent = n;
    items.textContent = '';
    slugs().forEach(function (s) { items.appendChild(row(s)); });
    items.hidden = foot.hidden = n === 0;
    empty.hidden = n !== 0;
    sum.textContent = money(total());
    all('[data-buy]').forEach(function (b) {
      var p = bySlug[b.dataset.buy], q = cart[p.slug] || 0;
      b.textContent = !q ? 'Add to cart' : (p.one ? 'In your cart' : 'Add another');
      b.disabled = !!(q && p.one);
    });
    all('[data-in-cart]').forEach(function (b) { b.hidden = !cart[b.dataset.inCart]; });
  }

  function bump() { countEl.classList.remove('is-bump'); void countEl.offsetWidth; countEl.classList.add('is-bump'); }
  function say(text) {
    document.getElementById('toast-text').textContent = text;
    toast.hidden = true; void toast.offsetWidth; toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 3200);
  }
  function add(slug) {
    var p = bySlug[slug];
    cart[slug] = p.one ? 1 : Math.min((cart[slug] || 0) + 1, 20);
    noteEl.textContent = NOTE;
    save(); render(); bump();
    say(p.name + ' added');
  }
  function change(slug, by) {
    if (!cart[slug]) return;
    var q = Math.min(cart[slug] + by, 20);
    if (q < 1) delete cart[slug]; else cart[slug] = q;
    noteEl.textContent = NOTE;
    save(); render();
  }

  /* hold the page still behind the cart, padded by the scrollbar's width so nothing shifts sideways */
  function hold(on) {
    root.style.paddingRight = on ? (window.innerWidth - root.clientWidth) + 'px' : '';
    root.classList.toggle('is-held', on);
  }
  function openCart() {
    toast.hidden = true;
    if (box.open || !box.showModal) return;
    var gap = window.innerWidth - root.clientWidth;
    box.showModal();
    items.scrollTop = 0;
    hold(true);
    if (gap) root.style.paddingRight = gap + 'px';
    if (!reduce && box.animate) box.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 520, easing: EASE });
  }
  var closing = false;
  function closeCart() {
    if (!box.open || closing) return;
    if (reduce || !box.animate) { box.close(); return; }
    closing = true;
    box.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 320, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' })
      .finished.then(function (a) { box.close(); closing = false; box.getAnimations().forEach(function (x) { x.cancel(); }); });
  }
  box.addEventListener('close', function () { hold(false); });
  box.addEventListener('cancel', function (ev) { ev.preventDefault(); closeCart(); });

  document.addEventListener('click', function (ev) {
    var t = ev.target, b;
    if ((b = t.closest('[data-add]'))) {
      if (cart[b.dataset.add]) openCart(); else add(b.dataset.add);
      return;
    }
    if (t.closest('[data-cart-open]')) { openCart(); return; }
    if (t.closest('[data-cart-close]')) { closeCart(); return; }
    if ((b = t.closest('[data-inc]'))) { change(b.dataset.inc, 1); return; }
    if ((b = t.closest('[data-dec]'))) { change(b.dataset.dec, -1); return; }
    if ((b = t.closest('[data-remove]'))) { delete cart[b.dataset.remove]; save(); render(); return; }
    if ((b = t.closest('[data-buy]'))) { add(b.dataset.buy); }
  });
  box.addEventListener('click', function (ev) { if (ev.target === box) closeCart(); });
  document.getElementById('cart-go').addEventListener('click', function () {
    noteEl.textContent = 'This is a sample shop, so checkout is not switched on yet. On the live site this step takes the card payment.';
  });
  window.addEventListener('storage', function (ev) { if (ev.key === KEY) { cart = load(); render(); } });
  window.addEventListener('pageshow', function (ev) { if (ev.persisted) { cart = load(); render(); } });

  /* ---------- the mailing list (a sample: nothing leaves the page) ---------- */
  var news = document.getElementById('news-form');
  if (news) {
    var status = document.getElementById('news-status');
    news.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var mail = news.elements.email;
      if (!/^\S+@\S+\.\S+$/.test(mail.value.trim())) { status.textContent = 'Add your email first.'; mail.focus(); return; }
      status.textContent = 'Thank you. This sample is not connected to a mailing list yet, so nothing was saved.';
    });
  }

  render();
})();
