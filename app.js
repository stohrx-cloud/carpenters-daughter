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
  var count = document.getElementById('list-count');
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
    count.textContent = list.length;
    fab.textContent = 'Ask about ' + (list.length === 1 ? '1 piece' : list.length + ' pieces');
    fab.hidden = list.length === 0 || askSeen;
    if (list.length) {
      askList.textContent = 'Asking about: ' + list.map(function (s) { return bySlug[s].name; }).join(', ') + '.';
    } else {
      askList.textContent = EMPTY_LINE;
    }
    strip.textContent = '';
    list.forEach(function (s) { strip.appendChild(stripImg(s)); });
    strip.hidden = list.length === 0;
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
    sheetImg.sizes = '(max-width: 699px) 100vw, 480px';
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

  /* ---------- entrances: each band arrives once, as it comes into view ---------- */
  var targets = document.querySelectorAll('[data-seq], [data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
    targets.forEach(function (el) { io.observe(el); });
  }

  render();
})();
