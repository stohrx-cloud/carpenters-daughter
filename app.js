/* The Carpenter's Daughter sample: the opening, the cart, add-to-cart buttons, sorting, the two forms. No libraries. */
(function () {
  'use strict';

  var root = document.documentElement;
  var data = window.TCD || { kinds: {}, pieces: [] };
  /* pages inside piece/ sit one folder down, so pictures and links start from the top of the site */
  var ROOT = root.dataset.root || '';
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

  /* ---------- the opening ----------
     The name rises word by word on a blush cover. Two small picture cards arrive beside it and roll through a few
     of the shop's pieces, one upward, one downward. Then the cover lifts and everything opens out to its place on the page. */
  (function () {
    if (!root.classList.contains('intro')) return;
    var h1 = document.querySelector('.hero-words h1');
    var veil = document.querySelector('.veil');
    var cards = [].slice.call(document.querySelectorAll('.hero-photo'));
    var strips = [];
    function finish() {
      root.classList.add('intro-done');
      root.classList.remove('intro');
      strips.forEach(function (strip) { strip.remove(); });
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

    /* the pictures that roll through each card, fetched and unpacked before anything moves */
    var pics = [];
    cards.forEach(function (card, i) {
      var own = card.querySelector('img');
      if (own) pics.push(own);
      var strip = el('div', 'reel');
      var slugs = (card.dataset.reel || '').split(' ').filter(Boolean);
      if (i) slugs.reverse(); /* the second card rolls downward, so its first picture sits at the foot of the strip */
      slugs.forEach(function (slug) {
        var im = el('img');
        im.alt = '';
        im.src = ROOT + 'assets/img/' + slug + '-480.webp';
        strip.appendChild(im);
        pics.push(im);
      });
      strip.style.height = (slugs.length * 100) + '%';
      strips.push(strip);
    });
    function loaded(im) {
      if (im.decode) return im.decode().catch(function () { /* a missing picture: the simple opening plays */ });
      return new Promise(function (res) { if (im.complete) res(); else im.onload = im.onerror = res; });
    }

    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var wait = new Promise(function (res) { setTimeout(res, 1500); });
    Promise.race([Promise.all([fonts].concat(pics.map(loaded))), wait]).then(function () {
      var vw = window.innerWidth, vh = window.innerHeight;
      var n = h1.getBoundingClientRect();
      var words = [].slice.call(h1.querySelectorAll('.hw'));
      /* where the letters themselves start and stop (the heading's own box can be wider) */
      var inkL = n.left, inkR = n.right;
      if (words.length) {
        inkL = Math.min.apply(null, words.map(function (w) { return w.getBoundingClientRect().left; }));
        inkR = Math.max.apply(null, words.map(function (w) { return w.getBoundingClientRect().right; }));
      }
      var inkW = inkR - inkL;
      var dx = vw / 2 - (inkL + inkW / 2);
      var dy = vh / 2 - (n.top + n.height / 2);

      /* where the two cards wait: either side of the name where the page has room, under it on narrower screens */
      var homes = cards.map(function (c) { return c.getBoundingClientRect(); });
      var ready = cards.length === 2 && strips.every(function (s) { return s.children.length > 0; }) &&
        pics.every(function (im) { return im.complete && im.naturalWidth > 0; });
      var spots = null, cardH = 0;
      if (ready) {
        var a = homes[0], b = homes[1];
        var ratio = a.width / a.height;
        var cardW;
        if (a.right <= inkL && b.left >= inkR) {
          var gap = Math.max(22, Math.min(52, vw * 0.03));
          cardH = Math.min(a.height * 0.66, vh * 0.5);
          cardW = Math.min(cardH * ratio, (vw - 48 - inkW) / 2 - gap);
          cardH = cardW / ratio;
          if (cardW >= 90) {
            spots = [
              { x: vw / 2 - inkW / 2 - gap - cardW / 2, y: vh / 2 },
              { x: vw / 2 + inkW / 2 + gap + cardW / 2, y: vh / 2 }
            ];
          }
        } else {
          var between = Math.max(12, Math.min(24, vw * 0.03));
          cardH = Math.min(a.height * 0.85, vh * 0.36, vh - 40 - n.height);
          cardW = Math.min(cardH * ratio, (vw - 40 - between) / 2);
          cardH = cardW / ratio;
          if (cardH >= 90) {
            var top = (vh - n.height - cardH) / 2;
            dy = top - n.top;
            spots = [
              { x: vw / 2 - between / 2 - cardW / 2, y: top + n.height + cardH / 2 },
              { x: vw / 2 + between / 2 + cardW / 2, y: top + n.height + cardH / 2 }
            ];
          }
        }
      }

      var REEL = 'cubic-bezier(0.6, 0, 0.12, 1)';
      var LIFT = spots ? 2050 : 1350; /* when the cover starts to lift */
      var centre = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';

      /* 1: the name, a word at a time, and the short rule under it */
      run(h1, [
        { opacity: 1, transform: centre, offset: 0 },
        { opacity: 1, transform: centre, offset: LIFT / (LIFT + 1200), easing: EASE },
        { opacity: 1, transform: 'none', offset: 1 }
      ], { duration: LIFT + 1200, fill: 'forwards' });
      words.forEach(function (w, i) {
        run(w, [{ opacity: 0, transform: 'translateY(0.55em)' }, { opacity: 1, transform: 'none' }],
          { duration: 850, delay: i * 110, easing: EASE, fill: 'both' });
      });
      try {
        run(h1, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
          { duration: 700, delay: 450, easing: EASE, fill: 'both', pseudoElement: '::after' });
      } catch (e) { /* older browsers: the rule is simply there */ }

      cards.forEach(function (card, i) {
        var own = card.querySelector('img');
        if (!spots) {
          /* no room, or the pictures were slow: the photographs arrive with the page, as before */
          run(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: LIFT + 80, easing: 'ease', fill: 'both' });
          if (own) run(own, [{ transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 1700, delay: LIFT + i * 90, easing: EASE, fill: 'both' });
          return;
        }
        /* 2: the card arrives small beside the name and rolls through its pictures */
        var r = homes[i];
        var s = cardH / r.height;
        var tx = spots[i].x - (r.left + r.width / 2);
        var ty = spots[i].y - (r.top + r.height / 2);
        var at = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
        var below = 'translate(' + tx.toFixed(1) + 'px,' + (ty + 26).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
        var t = 480 + i * 130;
        var dir = i ? 1 : -1;
        var strip = strips[i];
        card.appendChild(strip);
        run(card, [{ opacity: 0, transform: below }, { opacity: 1, transform: at }], { duration: 700, delay: t, easing: EASE, fill: 'both' });
        run(strip, [{ transform: 'none' }, { transform: 'translateY(' + (dir * 100) + '%)' }], { duration: 1700, delay: t, easing: REEL, fill: 'both' });
        run(own, [{ transform: 'translateY(' + (-dir * strip.children.length * 100) + '%)' }, { transform: 'none' }], { duration: 1700, delay: t, easing: REEL, fill: 'both' });
        /* 3: one move, the card grows out to its place on the page */
        run(card, [{ transform: at }, { transform: 'none' }], { duration: 1200, delay: LIFT, easing: EASE, fill: 'forwards' });
      });

      /* 3: the blush lifts off the page and the rest of the words follow */
      run(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: LIFT + 80, easing: 'ease', fill: 'forwards' });
      [].slice.call(document.querySelectorAll('.hero-words > :not(h1)')).forEach(function (node, i) {
        run(node, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
          { duration: 800, delay: LIFT + 500 + i * 90, easing: EASE, fill: 'both' });
      });

      /* hand the page back to the stylesheet only once every part has landed */
      Promise.all(all.map(function (a) { return a.finished; })).then(function () {
        finish();
        all.forEach(function (a) { a.cancel(); });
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
    var href = ROOT + 'piece/' + slug + '.html';
    var thumb = el('a', 'cart-thumb'); thumb.href = href; thumb.tabIndex = -1; thumb.setAttribute('aria-hidden', 'true');
    var img = el('img');
    img.src = ROOT + 'assets/img/' + slug + '-480.webp'; img.width = p.w; img.height = p.h; img.alt = '';
    thumb.appendChild(img);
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

    /* the large button on a piece's page, and on the home page's featured piece */
    document.querySelectorAll('[data-buy]').forEach(function (b) {
      var p = bySlug[b.dataset.buy], q = cart[p.slug] || 0;
      b.textContent = !q ? 'Add to cart' : (p.one ? 'In your cart' : 'Add another');
      b.disabled = !!(q && p.one);
    });
    document.querySelectorAll('[data-in-cart]').forEach(function (b) { b.hidden = !cart[b.dataset.inCart]; });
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

  /* hold the page still behind the cart, without the page jumping sideways when its scrollbar goes */
  function hold() {
    var on = cartBox.open;
    if (on === root.classList.contains('is-held')) return;
    root.style.paddingRight = on ? (window.innerWidth - root.clientWidth) + 'px' : '';
    root.classList.toggle('is-held', on);
  }

  function openCart() {
    toast.hidden = true;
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
    if ((b = t.closest('[data-buy]'))) { add(b.dataset.buy); say(bySlug[b.dataset.buy].name + ' added'); }
  });
  cartBox.addEventListener('click', function (ev) { if (ev.target === cartBox) cartBox.close(); });
  document.getElementById('cart-go').addEventListener('click', function () {
    cartNote.textContent = 'This is a sample shop, so checkout is not switched on yet. On the live site this step takes the card payment.';
  });

  /* ---------- a category's page: sorting its pieces ---------- */
  (function () {
    var sort = document.getElementById('sort');
    var grid = document.querySelector('.kind .grid');
    if (!sort || !grid) return;
    function order() {
      var how = sort.value;
      var cards = [].slice.call(grid.children);
      cards.sort(function (a, b) {
        if (how === 'low') return a.dataset.price - b.dataset.price || a.dataset.n - b.dataset.n;
        if (how === 'high') return b.dataset.price - a.dataset.price || a.dataset.n - b.dataset.n;
        return a.dataset.n - b.dataset.n;
      });
      cards.forEach(function (c) { grid.appendChild(c); });
    }
    sort.addEventListener('change', function () { document.body.classList.add('is-still'); order(); });
    /* coming back to the page, the browser may have kept the choice */
    if (sort.value) { document.body.classList.add('is-still'); order(); }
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

  /* ---------- the mailing list (sample: nothing leaves the page) ---------- */
  var news = document.getElementById('news-form');
  if (news) {
    var newsStatus = document.getElementById('news-status');
    news.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var mail = news.elements.email;
      if (!/^\S+@\S+\.\S+$/.test(mail.value.trim())) { newsStatus.textContent = 'Add your email first.'; mail.focus(); return; }
      newsStatus.textContent = 'Thank you. This sample is not connected to a mailing list yet, so nothing was saved.';
    });
  }

  /* the cart is shared by every page: if it changes in another tab, or on the way back to this one, catch up */
  function reload() {
    var next = {};
    try {
      var got = JSON.parse(localStorage.getItem(KEY) || '{}');
      Object.keys(got).forEach(function (s) {
        var q = Math.floor(got[s]);
        if (bySlug[s] && q > 0) next[s] = bySlug[s].one ? 1 : Math.min(q, 20);
      });
    } catch (e) { return; }
    cart = next;
    render();
  }
  window.addEventListener('storage', function (ev) { if (ev.key === KEY) reload(); });
  window.addEventListener('pageshow', function (ev) { if (ev.persisted) reload(); });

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
