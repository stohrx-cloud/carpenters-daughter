/* The Carpenter's Daughter sample: the opening, the cart, the piece view, the shop's categories. No libraries. */
(function () {
  'use strict';

  var root = document.documentElement;
  var data = JSON.parse(document.getElementById('pieces').textContent);
  var bySlug = {};
  data.pieces.forEach(function (p) { bySlug[p.slug] = p; });
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
  var KEY = 'tcd-cart';

  function money(n) { return '$' + n.toLocaleString('en-US'); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- the opening: the name alone on blush, then it settles into its place ---------- */
  (function () {
    if (!root.classList.contains('intro')) return;
    var h1 = document.querySelector('.hero-words h1');
    var veil = document.querySelector('.veil');
    function finish() {
      root.classList.add('intro-done');
      root.classList.remove('intro');
      try { sessionStorage.setItem('tcd-intro', '1'); } catch (e) { /* private mode: it plays again next page load */ }
    }
    if (!h1 || !veil || !h1.animate || window.scrollY > 10) { finish(); return; }

    /* anyone who scrolls, taps or types during the opening gets the page straight away: everything left runs six times faster */
    var all = [], rate = 1;
    function run(node, frames, opts) {
      var a = node.animate(frames, opts);
      a.playbackRate = rate;
      all.push(a);
      return a;
    }
    function hurry() {
      if (rate > 1) return;
      rate = 6;
      all.forEach(function (a) { a.playbackRate = rate; });
    }
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (type) {
      window.addEventListener(type, hurry, { passive: true, once: true });
    });
    window.addEventListener('scroll', function () { if (window.scrollY > 10) hurry(); }, { passive: true });

    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var wait = new Promise(function (res) { setTimeout(res, 1200); });
    Promise.race([fonts, wait]).then(function () {
      var r = h1.getBoundingClientRect();
      var scale = Math.min(1.18, (window.innerWidth - 32) / r.width);
      var dx = window.innerWidth / 2 - (r.left + r.width / 2);
      var dy = window.innerHeight / 2 - (r.top + r.height / 2);
      var centre = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';

      /* 1: the name arrives in the middle of the screen */
      var arrive = run(h1, [
        { opacity: 0, transform: centre + ' translateY(18px)' },
        { opacity: 1, transform: centre }
      ], { duration: 1000, easing: EASE, fill: 'forwards' });

      arrive.finished.then(function () {
        /* 2: one move: the name glides home while the blush lifts off the page */
        var home = run(h1, [{ opacity: 1, transform: centre }, { opacity: 1, transform: 'none' }],
          { duration: 1150, delay: 380, easing: EASE, fill: 'forwards' });
        run(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: 1000, delay: 480, easing: 'ease', fill: 'forwards' });
        var photos = [].slice.call(document.querySelectorAll('.hero-photo img')).map(function (img, i) {
          return run(img, [{ transform: 'scale(1.08)' }, { transform: 'none' }],
            { duration: 1700, delay: 480 + i * 90, easing: EASE, fill: 'both' });
        });
        var rest = [].slice.call(document.querySelectorAll('.hero-words > :not(h1)')).map(function (node, i) {
          return run(node, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
            { duration: 800, delay: 1000 + i * 90, easing: EASE, fill: 'both' });
        });
        /* hand the page back to the stylesheet only once every part has landed */
        Promise.all([home].concat(photos, rest).map(function (a) { return a.finished; })).then(function () {
          finish();
          [arrive, home].concat(photos, rest).forEach(function (a) { a.cancel(); });
        });
      });
    });
  })();

  /* ---------- the cart ---------- */
  var cart = {};
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    Object.keys(saved).forEach(function (s) {
      var q = Math.floor(saved[s]);
      if (bySlug[s] && q > 0) cart[s] = bySlug[s].one ? 1 : Math.min(q, 20);
    });
  } catch (e) { cart = {}; }

  var cartBox = document.getElementById('cart');
  var cartItems = document.getElementById('cart-items');
  var cartFoot = document.getElementById('cart-foot');
  var cartEmpty = document.getElementById('cart-empty');
  var cartSum = document.getElementById('cart-sum');
  var cartNote = document.getElementById('cart-note');
  var cartCount = document.getElementById('cart-count');
  var toast = document.getElementById('toast');
  var NOTE = cartNote.textContent;
  var toastTimer = 0;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* private mode: the cart lasts for this page */ }
  }
  function slugs() { return Object.keys(cart); }
  function units() { return slugs().reduce(function (n, s) { return n + cart[s]; }, 0); }
  function total() { return slugs().reduce(function (n, s) { return n + cart[s] * bySlug[s].price; }, 0); }

  function row(slug) {
    var p = bySlug[slug], q = cart[slug];
    var r = el('div', 'cart-row');
    var img = el('img');
    img.src = 'assets/img/' + slug + '-480.webp'; img.width = p.w; img.height = p.h; img.alt = p.alt;
    r.appendChild(img);
    r.appendChild(el('span', 'cart-name', p.name));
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
    document.querySelectorAll('[data-add]').forEach(function (b) {
      var on = !!cart[b.dataset.add], name = bySlug[b.dataset.add].name;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? name + ' is in your cart. Open the cart' : 'Add ' + name + ' to your cart');
    });
    cartCount.textContent = n;
    cartItems.textContent = '';
    slugs().forEach(function (s) { cartItems.appendChild(row(s)); });
    cartItems.hidden = cartFoot.hidden = n === 0;
    cartEmpty.hidden = n !== 0;
    cartSum.textContent = money(total());
    syncSheet();
  }

  function bump() {
    cartCount.classList.remove('is-bump');
    void cartCount.offsetWidth;
    cartCount.classList.add('is-bump');
  }

  function say(text) {
    document.getElementById('toast-text').textContent = text;
    toast.hidden = true; void toast.offsetWidth; toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 3200);
  }

  function add(slug) {
    var p = bySlug[slug];
    cart[slug] = p.one ? 1 : Math.min((cart[slug] || 0) + 1, 20);
    cartNote.textContent = NOTE;
    save(); render(); bump();
  }
  function change(slug, by) {
    if (!cart[slug]) return;
    var q = Math.min(cart[slug] + by, 20);
    if (q < 1) delete cart[slug]; else cart[slug] = q;
    cartNote.textContent = NOTE;
    save(); render();
  }

  /* hold the page still behind the cart or a piece, without the page jumping sideways when its scrollbar goes */
  function hold() {
    var on = cartBox.open || sheet.open;
    if (on === root.classList.contains('is-held')) return;
    root.style.paddingRight = on ? (window.innerWidth - root.clientWidth) + 'px' : '';
    root.classList.toggle('is-held', on);
  }

  function openCart() {
    toast.hidden = true;
    if (sheet.open) sheet.close();
    if (!cartBox.open && cartBox.showModal) cartBox.showModal();
    hold();
  }
  cartBox.addEventListener('close', hold);

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var a = t.closest('[data-add]');
    if (a) {
      if (cart[a.dataset.add]) openCart();
      else { add(a.dataset.add); say(bySlug[a.dataset.add].name + ' added'); }
      return;
    }
    if (t.closest('[data-cart-open]')) { openCart(); return; }
    if (t.closest('[data-cart-close]')) { cartBox.close(); return; }
    var b;
    if ((b = t.closest('[data-inc]'))) { change(b.dataset.inc, 1); return; }
    if ((b = t.closest('[data-dec]'))) { change(b.dataset.dec, -1); return; }
    if ((b = t.closest('[data-remove]'))) { delete cart[b.dataset.remove]; save(); render(); return; }
    var open = t.closest('[data-open]');
    if (open && sheet.showModal) { ev.preventDefault(); openSheet(open.dataset.open); }
  });
  cartBox.addEventListener('click', function (ev) { if (ev.target === cartBox) cartBox.close(); });
  document.getElementById('cart-go').addEventListener('click', function () {
    cartNote.textContent = 'This is a sample shop, so checkout is not switched on yet. On the live site this step takes the card payment.';
  });

  /* ---------- the piece view ---------- */
  var sheet = document.getElementById('sheet');
  var sheetImg = document.getElementById('sheet-img');
  var sheetAdd = document.getElementById('sheet-add');
  var sheetCart = document.getElementById('sheet-cart');
  var current = null;

  function syncSheet() {
    if (!current) return;
    var p = bySlug[current], q = cart[current] || 0;
    sheetAdd.textContent = !q ? 'Add to cart' : (p.one ? 'In your cart' : 'Add another');
    sheetAdd.disabled = !!(q && p.one);
    sheetAdd.style.opacity = sheetAdd.disabled ? '0.55' : '';
    sheetCart.hidden = !q;
  }

  function openSheet(slug) {
    var p = bySlug[slug];
    if (!p) return;
    current = slug;
    sheetImg.removeAttribute('srcset');
    sheetImg.src = 'assets/img/' + slug + '-480.webp';
    sheetImg.width = p.w; sheetImg.height = p.h; sheetImg.alt = p.alt;
    /* a wide photo is cropped to the tall box, so it is drawn larger than the box and needs the bigger file */
    var grow = Math.max(1, (p.w / p.h) / 0.8);
    sheetImg.sizes = '(max-width: 699px) ' + Math.round(100 * grow) + 'vw, ' + Math.round(480 * grow) + 'px';
    sheetImg.srcset = ['480', '960', '1600'].map(function (w) { return 'assets/img/' + slug + '-' + w + '.webp ' + w + 'w'; }).join(', ');
    document.getElementById('sheet-kind').textContent = data.kinds[p.kind] + (p.one ? ' \u00b7 One of a kind' : '');
    document.getElementById('sheet-name').textContent = p.name;
    document.getElementById('sheet-price').textContent = money(p.price);
    document.getElementById('sheet-desc').textContent = p.desc;
    document.getElementById('sheet-size').textContent = p.size;
    document.getElementById('sheet-ship').textContent = p.kind === 'furniture' ? 'Pickup, or delivery for $45' : 'Pickup, or shipping for $8';
    syncSheet();
    sheet.showModal();
    sheet.scrollTop = 0;   /* the browser scrolls to the first button; start at the photo instead */
    hold();
  }

  sheetAdd.addEventListener('click', function () { if (current) add(current); });
  document.getElementById('sheet-close').addEventListener('click', function () { sheet.close(); });
  sheet.addEventListener('click', function (ev) { if (ev.target === sheet) sheet.close(); });
  sheet.addEventListener('close', function () { current = null; hold(); });

  /* ---------- the shop page: one category at a time, and sorting ---------- */
  (function () {
    var bar = document.getElementById('cats');
    if (!bar) return;
    var links = [].slice.call(bar.querySelectorAll('a'));
    var sections = [].slice.call(document.querySelectorAll('[data-kind]'));
    var sort = document.getElementById('sort');

    function show(cat, quiet) {
      if (cat && !data.kinds[cat]) cat = '';
      if (quiet) document.body.classList.add('is-still');
      sections.forEach(function (s) { s.hidden = !!cat && s.dataset.kind !== cat; });
      links.forEach(function (a) {
        if (a.dataset.cat === cat) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      document.body.classList.toggle('is-one', !!cat);
    }

    bar.addEventListener('click', function (ev) {
      var a = ev.target.closest('a');
      if (!a) return;
      ev.preventDefault();
      var cat = a.dataset.cat;
      show(cat, true);
      try { history.replaceState(null, '', cat ? '#' + cat : location.pathname + location.search); } catch (e) { /* file pages in some browsers */ }
      var top = bar.getBoundingClientRect().top + window.scrollY - 24;
      if (window.scrollY > top) window.scrollTo({ top: top, behavior: 'auto' });
    });
    /* a link to one category lands at the top of the shop, not part-way down where that section used to start */
    function toTop() { window.scrollTo({ top: 0, behavior: 'instant' }); }
    window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); if (data.kinds[location.hash.slice(1)]) toTop(); });

    sort.addEventListener('change', function () {
      var how = sort.value;
      document.body.classList.add('is-still');
      sections.forEach(function (s) {
        var grid = s.querySelector('.grid');
        var cards = [].slice.call(grid.children);
        cards.sort(function (a, b) {
          if (how === 'low') return a.dataset.price - b.dataset.price || a.dataset.n - b.dataset.n;
          if (how === 'high') return b.dataset.price - a.dataset.price || a.dataset.n - b.dataset.n;
          return a.dataset.n - b.dataset.n;
        });
        cards.forEach(function (c) { grid.appendChild(c); });
      });
    });

    show(location.hash.slice(1), false);
    if (data.kinds[location.hash.slice(1)]) { toTop(); window.addEventListener('load', function () { if (data.kinds[location.hash.slice(1)]) toTop(); }); }
  })();

  /* ---------- the note form (sample: nothing leaves the page) ---------- */
  var form = document.getElementById('ask-form');
  if (form) {
    var status = document.getElementById('ask-status');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var name = form.elements.name, email = form.elements.email;
      if (!name.value.trim()) { status.textContent = 'Add your name first.'; name.focus(); return; }
      if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) { status.textContent = 'Add an email Julia can reply to.'; email.focus(); return; }
      status.textContent = 'Thank you. This sample is not connected to an inbox yet, so the note was not sent.';
    });
  }

  /* ---------- entrances: each band arrives once, as it comes into view ---------- */
  var targets = document.querySelectorAll('[data-seq], [data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(function (t) { t.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
    targets.forEach(function (t) { io.observe(t); });
  }

  render();
})();
