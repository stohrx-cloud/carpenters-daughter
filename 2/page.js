/* The Carpenter's Daughter, second version: what this page does on its own.
   The cart, the toast and the mailing-list form come from ../app.js, shared with the shop pages. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- each chapter's parts arrive once, as it comes into view ---------- */
  var chapters = document.querySelectorAll('[data-chapter]');
  if (!reduce && 'IntersectionObserver' in window && !root.classList.contains('vt')) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -14% 0px', threshold: 0 });
    /* a chapter already on screen (a reload halfway down) is shown at once, not hidden and replayed */
    chapters.forEach(function (c) {
      if (c.getBoundingClientRect().top < window.innerHeight * 0.86) c.classList.add('is-in');
      else io.observe(c);
    });
    root.classList.add('io');
  }

  /* ---------- just finished: pick a piece, its photo and its paint colour come forward ---------- */
  var names = [].slice.call(document.querySelectorAll('[data-pick]'));
  var stage = document.querySelector('.stage');
  var arch = document.getElementById('arch');
  var fact = document.querySelector('.fact');
  var price = document.getElementById('fact-price');
  var desc = document.getElementById('fact-desc');
  var size = document.getElementById('fact-size');
  var buy = document.getElementById('fact-buy');
  var link = document.getElementById('fact-link');

  function choose(a) {
    if (a.hasAttribute('aria-current')) return;
    names.forEach(function (n) { n.removeAttribute('aria-current'); });
    a.setAttribute('aria-current', 'true');
    var slug = a.dataset.pick;
    stage.style.setProperty('--disc', a.dataset.paint);
    arch.querySelectorAll('.arch-in').forEach(function (s) { s.classList.toggle('is-on', s.dataset.slug === slug); });
    arch.href = link.href = a.getAttribute('href');
    price.textContent = a.dataset.price;
    desc.textContent = a.dataset.desc;
    size.textContent = a.dataset.size;
    buy.dataset.buy = slug;
    /* ../app.js keeps the Add to cart button in step with the cart whenever the cart is reloaded */
    try { window.dispatchEvent(new StorageEvent('storage', { key: 'tcd-cart' })); } catch (e) { /* very old browser: the button keeps its label */ }
    if (!reduce) {
      fact.classList.remove('is-swap');
      void fact.offsetWidth;
      fact.classList.add('is-swap');
    }
  }
  names.forEach(function (a) {
    a.addEventListener('click', function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      choose(a);
    });
  });
  /* the photos of the other five load once the chapter is near, so a choice never shows an empty arch */
  if ('IntersectionObserver' in window && arch) {
    var warm = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      arch.querySelectorAll('img').forEach(function (img) { img.loading = 'eager'; });
      warm.disconnect();
    }, { rootMargin: '600px 0px' });
    warm.observe(arch);
  }

  /* ---------- the glide into a piece or a category: the pressed picture becomes the next page's picture ---------- */
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('a[data-glide], #arch');
    if (!a || ev.defaultPrevented) return;
    document.querySelectorAll('[style*="view-transition-name"]').forEach(function (n) { n.style.viewTransitionName = ''; });
    var target = a.querySelector('.kind-photo') || a;
    target.style.viewTransitionName = a.id === 'arch' ? 'piece-' + buy.dataset.buy : a.dataset.glide;
  });
  /* coming back with the back button, the page is restored as it was left: clear the name so the next press works */
  window.addEventListener('pageshow', function () {
    document.querySelectorAll('a[data-glide], #arch, .kind-photo').forEach(function (n) { n.style.viewTransitionName = ''; });
  });

  /* ---------- the strip of pieces: a second copy follows the first so the drift never runs out ---------- */
  var strip = document.getElementById('strip');
  if (strip && !reduce) {
    [].slice.call(strip.children).forEach(function (n) { strip.appendChild(n.cloneNode(true)); });
  }
})();
