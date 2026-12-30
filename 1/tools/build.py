"""Writes every page of the /1 sample (the minimal build) from the piece lists of the first sample.
Pages: index.html, shop.html, one page per category, one page per piece (piece/), and data.js for the cart.
The photos are shared with the first sample and served from ../assets/img.
Run from anywhere: python -P 1/tools/build.py
"""
import json, os, re, html

here = os.path.dirname(os.path.abspath(__file__))
site = os.path.normpath(os.path.join(here, '..'))
first = os.path.normpath(os.path.join(site, '..', 'tools'))
pieces = json.load(open(os.path.join(first, 'pieces.out.json'), encoding='utf8'))
scenes = json.load(open(os.path.join(first, 'scenes.out.json'), encoding='utf8'))
by = {p['slug']: p for p in pieces + scenes}

NAME = "The Carpenter's Daughter"
ADDRESS = '123 Main Street'
TOWN = 'Bowling Green, KY 42101'
PHONE = '(270) 555-0142'
EMAIL = 'hello@thecarpentersdaughterky.com'

KINDS = [
    dict(key='furniture', file='furniture.html', name='Furniture', cover='scene-furniture',
         line='Vintage pieces, repaired, then painted or refinished by hand. Each one is the only one.'),
    dict(key='florals', file='florals.html', name='Florals', cover='milk-can-peonies',
         line='Fresh bunches, dried flowers and wreaths, made up in the shop.'),
    dict(key='decor', file='home-decor.html', name='Home decor', cover='scene-decor',
         line='Vases, urns and ceramics for shelves, mantels and tables.'),
    dict(key='candles', file='candles.html', name='Candles', cover='scene-candles',
         line='Soy wax candles in glass jars, in a few sizes, some with a wooden wick.'),
    dict(key='gifts', file='gifts.html', name='Gifts', cover='ribbon-boxes',
         line='Small things, boxed and tied, ready to hand over.'),
]
KIND = {k['key']: k for k in KINDS}
for k in KINDS:
    k['items'] = [p for p in pieces if p['kind'] == k['key']]
    k['low'] = min(p['price'] for p in k['items'])

HERO = 'carved-dresser'
SPOT = 'turquoise-console'
NEW = ['pink-desk', 'sage-nightstand', 'peonies', 'twine-candles']
BORROW = {'gifts': 'small-jar-candles', 'decor': 'dried-bunches', 'candles': 'kraft-box'}

DIM = re.compile(r'(\d+)\s*\u00d7\s*(\d+)\s*\u00d7\s*(\d+)\s*in')
for p in pieces:
    m = DIM.search(p['size']) if p['kind'] == 'furniture' else None
    if m:
        p['dims'] = tuple(int(x) for x in m.groups())


def e(s):
    return html.escape(s, quote=True)


def img(p, sizes, A, eager=False, cls=''):
    s = p['slug']
    srcset = ', '.join(f'{A}assets/img/{s}-{w}.webp {w}w' for w in (480, 960, 1600))
    c = f' class="{cls}"' if cls else ''
    load = 'eager" fetchpriority="high' if eager else 'lazy'
    return (f'<img{c} src="{A}assets/img/{s}-960.webp" srcset="{srcset}" sizes="{sizes}" '
            f'width="{p["w"]}" height="{p["h"]}" alt="{e(p["alt"])}" loading="{load}" decoding="async">')


def money(n):
    return f'${n:,}'


def ship(p):
    return 'Free pickup, or local delivery for $45' if p['kind'] == 'furniture' else 'Free pickup, or shipping for $8'


def note(p):
    return 'One of a kind' if p.get('one') else KIND[p['kind']]['name']


# ---------------------------------------------------------------- shared parts

def head(title, desc, L, A, extra=''):
    return f'''<!DOCTYPE html>
<html lang="en" data-link="{L}" data-assets="{A}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#f2f2f0">
<link rel="icon" href="data:,">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600&amp;display=swap">
<link rel="stylesheet" href="{L}styles.css">
<style>@view-transition {{ navigation: auto; }}</style>
<script>
(function () {{
  var r = document.documentElement, s = window.sessionStorage;
  r.classList.add('js');
  setTimeout(function () {{ if (!window.TCD1_READY) r.classList.remove('js'); }}, 4000);
  {extra}
  try {{ s.setItem('tcd1-seen', '1'); }} catch (e) {{}}
  window.addEventListener('pagereveal', function (ev) {{ if (ev.viewTransition) r.classList.add('vt'); }});
}})();
</script>
</head>
'''


INTRO = ("try { if (!s.getItem('tcd1-seen') && !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches) "
         "r.classList.add('intro'); } catch (e) {}")


def bar(L, here_=''):
    def link(href, text, key):
        cur = ' aria-current="page"' if key == here_ else ''
        return f'<a href="{L}{href}"{cur}>{text}</a>'
    return f'''<body>
<a class="skip" href="#main">Skip to the content</a>
<header class="bar">
  <a class="mark" href="{L}index.html">{NAME}</a>
  <nav class="bar-links" aria-label="Main">
    {link('shop.html', 'Shop', 'shop')}
    {link('furniture.html', 'Furniture', 'furniture')}
    <a href="{L}index.html#about">About</a>
    <a href="{L}index.html#visit">Visit</a>
  </nav>
  <button class="bar-cart" type="button" data-cart-open aria-label="Open the cart">Cart <span class="bar-count" id="cart-count">0</span></button>
</header>
<main id="main">
'''


def end(L, A, tight=False):
    return f'''</main>

<section class="news{' news-tight' if tight else ''}" aria-labelledby="news-title" data-in>
  <div class="news-in">
    <h2 class="in" id="news-title">First look at new furniture</h2>
    <p class="in news-line">One short email when a piece is finished, before it goes on the floor.</p>
    <form class="in news-form" id="news-form" novalidate>
      <label class="sr" for="news-email">Email</label>
      <input id="news-email" name="email" type="email" autocomplete="email" placeholder="Your email" required>
      <button class="button" type="submit">Join the list</button>
    </form>
    <p class="news-status" id="news-status" role="status"></p>
  </div>
</section>

<footer class="foot">
  <p class="foot-what">Vintage furniture, refinished in Bowling Green, Kentucky</p>
  <nav class="foot-links" aria-label="Footer">
    <a href="{L}shop.html">Shop</a>
    <a href="{L}furniture.html">Furniture</a>
    <a href="{L}index.html#about">About</a>
    <a href="{L}index.html#visit">Visit</a>
  </nav>
  <p class="foot-fine">&copy; 2026 {NAME} &middot; Sample site by STOHRX</p>
</footer>

<div class="toast" id="toast" role="status" hidden><span id="toast-text">Added to your cart</span><button type="button" data-cart-open>View cart</button></div>

<dialog class="cart" id="cart" aria-labelledby="cart-title">
  <div class="cart-head">
    <h2 id="cart-title">Cart</h2>
    <button class="x" type="button" data-cart-close aria-label="Close the cart">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
    </button>
  </div>
  <div class="cart-items" id="cart-items"></div>
  <div class="cart-foot" id="cart-foot">
    <p class="cart-sum"><span>Subtotal</span><span id="cart-sum">$0</span></p>
    <p class="cart-note" id="cart-note">Tax, delivery or shipping are added at checkout. Pickup is free.</p>
    <button class="button button-full" type="button" id="cart-go">Checkout</button>
  </div>
  <div class="cart-empty" id="cart-empty">
    <p>Your cart is empty.</p>
    <a class="button" href="{L}shop.html">Go to the shop</a>
  </div>
</dialog>

<script src="{L}data.js"></script>
<script src="{L}app.js"></script>
</body>
</html>
'''


def card(p, L, A, cls='', vt=True, sizes='(max-width: 767px) 50vw, 25vw'):
    s = p['slug']
    name = f' style="view-transition-name:piece-{s}"' if vt else ''
    sub = p['size'] if p['kind'] == 'furniture' else note(p)
    return (f'<article class="card {cls} in" data-price="{p["price"]}">'
            f'<div class="card-top"><a class="card-photo" href="{L}piece/{s}.html"{name}>{img(p, sizes, A)}</a>'
            f'<button class="add" type="button" data-add="{s}" aria-pressed="false" aria-label="Add {e(p["name"])} to the cart">'
            f'<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path class="add-plus" d="M8 2.5v11M2.5 8h11"/>'
            f'<path class="add-tick" d="M3 8.5 6.5 12 13 4.5"/></svg></button></div>'
            f'<div class="card-words"><h3 class="card-name"><a href="{L}piece/{s}.html">{e(p["name"])}</a></h3>'
            f'<p class="card-price">{money(p["price"])}</p><p class="card-sub">{e(sub)}</p></div></article>')


def specs(p, full=False):
    rows = []
    if 'dims' in p:
        w, d, h = p['dims']
        rows += [('Width', f'{w} in'), ('Depth', f'{d} in'), ('Height', f'{h} in')]
        if p['size'].startswith('Desk'):
            rows[0] = ('Width', f'{w} in (desk)')
    else:
        rows.append(('Size', p['size']))
    rows.append(('Getting it home', ship(p)))
    if full:
        if p['kind'] == 'furniture':
            rows.append(('See it first', f'On the floor at {ADDRESS}'))
            rows.append(('Returns', 'One-of-a-kind pieces are final sale'))
        else:
            rows.append(('Returns', 'Within 14 days, unused'))
    return '\n'.join(f'      <div><dt>{a}</dt><dd>{e(b)}</dd></div>' for a, b in rows)


def buy(p, L, link=True):
    more = f'<a class="link" href="{L}piece/{p["slug"]}.html">View the piece</a>' if link else ''
    return (f'<div class="buy"><button class="button" type="button" data-buy="{p["slug"]}">Add to cart</button>'
            f'<button class="link" type="button" data-cart-open data-in-cart="{p["slug"]}" hidden>View cart</button>{more}</div>')


# ---------------------------------------------------------------- home

def home():
    L, A = '', '../'
    hero = by[HERO]
    spot = by[SPOT]
    stage_photos = [HERO] + [k['cover'] for k in KINDS] + [SPOT]
    frames = '\n'.join(
        f'    <div class="frame{" is-on" if n == 0 else ""}" data-frame="{s}">{img(by[s], "50vw", A, eager=n == 0)}</div>'
        for n, s in enumerate(stage_photos))
    kinds = '\n'.join(
        f'''      <li class="in"><a class="kind" href="{L}{k["file"]}" data-show="{k["cover"]}">
        <span class="kind-thumb">{img(by[k["cover"]], "96px", A)}</span>
        <span class="kind-name">{e(k["name"])}</span>
        <span class="kind-meta">{len(k["items"])} pieces, from {money(k["low"])}</span>
        <span class="kind-line">{e(k["line"])}</span>
      </a></li>''' for k in KINDS)
    w, d, h = spot['dims']
    new = '\n'.join(card(by[s], L, A) for s in NEW)
    furn = sorted(KIND['furniture']['items'], key=lambda p: (p['dims'][0], p['price']))
    rows = '\n'.join(
        f'''      <tr data-w="{p["dims"][0]}">
        <th scope="row"><a href="{L}piece/{p["slug"]}.html"><span class="fit-thumb">{img(p, "64px", A)}</span><span>{e(p["name"])}</span></a></th>
        <td>{p["dims"][0]} in</td><td>{p["dims"][1]} in</td><td>{p["dims"][2]} in</td><td>{money(p["price"])}</td>
      </tr>''' for p in furn)
    widest = max(p['dims'][0] for p in furn)
    narrowest = min(p['dims'][0] for p in furn)
    brushes = by['scene-brushes']
    return head(f'{NAME} | Vintage furniture, refinished by hand | Bowling Green, KY',
                'Vintage, painted and refinished furniture, with gifts, florals, home decor and candles. Bowling Green, Kentucky.',
                L, A, INTRO) + bar(L) + f'''
<div class="stage">
  <div class="stage-read">

    <section class="hero first" data-in data-photo="{HERO}" aria-labelledby="hero-title">
      <figure class="phone-photo">{img(hero, "100vw", A)}</figure>
      <div class="hero-words">
        <h1 class="in" id="hero-title">Vintage furniture, refinished by hand</h1>
        <p class="in lead">Painted and refinished pieces, each one of a kind, with gifts, florals, home decor and candles. In Bowling Green, Kentucky.</p>
        <div class="in acts"><a class="button" href="{L}furniture.html">Shop furniture</a><a class="link" href="{L}shop.html">See the whole shop</a></div>
      </div>
      <dl class="in hero-facts">
        <div><dt>Open</dt><dd>Tuesday to Saturday</dd></div>
        <div><dt>Find us</dt><dd>{ADDRESS}, Bowling Green</dd></div>
      </dl>
    </section>

    <section class="kinds" id="shop" data-in data-photo="{KINDS[0]["cover"]}" aria-labelledby="kinds-title">
      <h2 class="in" id="kinds-title">The shop</h2>
      <ul class="kind-list">
{kinds}
      </ul>
    </section>

    <section class="spot" data-in data-photo="{SPOT}" aria-labelledby="spot-title">
      <figure class="phone-photo">{img(spot, "100vw", A)}</figure>
      <h2 class="in" id="spot-title">Just finished</h2>
      <div class="in spot-head">
        <h3 class="spot-name"><a href="{L}piece/{SPOT}.html">{e(spot["name"])}</a></h3>
        <p class="spot-price">{money(spot["price"])}</p>
      </div>
      <p class="in spot-desc">{e(spot["desc"])}</p>
      <dl class="in specs">
{specs(spot)}
      </dl>
      <div class="in">{buy(spot, L)}</div>
    </section>

  </div>
  <div class="stage-photo" aria-hidden="true">
{frames}
  </div>
</div>

<section class="band new" data-in aria-labelledby="new-title">
  <div class="band-head in">
    <h2 id="new-title">New this week</h2>
    <a class="link" href="{L}shop.html">Shop everything</a>
  </div>
  <div class="grid grid-4">
{new}
  </div>
</section>

<section class="band fit" id="fit" data-in aria-labelledby="fit-title">
  <div class="fit-side">
    <h2 class="in" id="fit-title">Will it fit?</h2>
    <p class="in fit-line">Every piece is measured before it goes on the floor. Set the wall space you have and the list keeps only the furniture that fits.</p>
    <div class="in fit-control" data-fit-control hidden>
      <output id="fit-out" for="fit-range">{widest} in</output>
      <label for="fit-range">of wall space</label>
      <input id="fit-range" type="range" min="{narrowest}" max="{widest}" step="1" value="{widest}" aria-describedby="fit-count">
      <p class="fit-count" id="fit-count" aria-live="polite">All {len(furn)} pieces fit.</p>
    </div>
  </div>
  <div class="in fit-table-wrap">
    <table class="fit-table">
      <caption class="sr">Furniture in the shop, narrowest first, with width, depth and height in inches</caption>
      <thead><tr><th scope="col">Piece</th><th scope="col">Width</th><th scope="col">Depth</th><th scope="col">Height</th><th scope="col">Price</th></tr></thead>
      <tbody>
{rows}
      </tbody>
    </table>
    <p class="fit-none" id="fit-none" hidden>Nothing that narrow on the floor right now. Join the list below to hear when a new piece is finished.</p>
  </div>
</section>

<section class="band about" id="about" data-in aria-labelledby="about-title">
  <figure class="in about-photo">{img(brushes, "(max-width: 767px) 100vw, 50vw", A)}</figure>
  <div class="about-words">
    <h2 class="in" id="about-title">About the shop</h2>
    <p class="in">{NAME} is Julia's shop in Bowling Green, Kentucky. Old furniture comes in, gets repaired, then painted or refinished by hand, and goes back out ready for another home.</p>
    <p class="in">Around the furniture are gifts, fresh and dried florals, home decor and candles, with new things arriving every week.</p>
    <dl class="in specs">
      <div><dt>Pickup</dt><dd>Free, from the shop</dd></div>
      <div><dt>Furniture delivery</dt><dd>$45 within 30 miles</dd></div>
      <div><dt>Shipping</dt><dd>Small things, $8 anywhere in the US</dd></div>
      <div><dt>Payment</dt><dd>Cards, Apple Pay and cash</dd></div>
    </dl>
  </div>
</section>

<section class="visit" id="visit" data-in aria-labelledby="visit-title">
  <h2 class="in visit-title" id="visit-title">Visit the shop</h2>
  <dl class="visit-rows">
    <div class="in row"><dt>Address</dt><dd>{ADDRESS}</dd></div>
    <div class="in row"><dt>Town</dt><dd>{TOWN}</dd></div>
    <div class="in row"><dt>Open</dt><dd>Tue to Fri 10&ndash;5, Sat 10&ndash;4</dd></div>
    <div class="in row"><dt>Phone</dt><dd>{PHONE}</dd></div>
    <div class="in row row-mail"><dt>Email</dt><dd>{EMAIL}</dd></div>
  </dl>
</section>
''' + end(L, A, tight=True)


# ---------------------------------------------------------------- shop

def shop():
    L, A = '', '../'
    tiles = []
    for n, k in enumerate(KINDS):
        big = n < 2
        sizes = '(max-width: 767px) 100vw, 50vw' if big else '(max-width: 767px) 100vw, 33vw'
        tiles.append(
            f'''  <a class="tile in{" tile-big" if big else ""}" href="{L}{k["file"]}">
    <span class="tile-photo" style="view-transition-name:kind-{k["key"]}">{img(by[k["cover"]], sizes, A, eager=n < 2)}</span>
    <span class="tile-words"><span class="tile-name">{e(k["name"])}</span><span class="tile-meta">{len(k["items"])} pieces, from {money(k["low"])}</span></span>
    <span class="tile-line">{e(k["line"])}</span>
  </a>''')
    return head(f'Shop | {NAME}', 'Furniture, florals, home decor, candles and gifts from The Carpenter\u2019s Daughter in Bowling Green, Kentucky.', L, A) + bar(L, 'shop') + f'''
<section class="page-head first" data-in aria-labelledby="shop-title">
  <h1 class="in" id="shop-title">Shop</h1>
  <p class="in lead">Painted and refinished furniture, each piece one of a kind, with florals, home decor, candles and gifts.</p>
</section>

<section class="tiles first" data-in aria-label="Categories">
{chr(10).join(tiles)}
</section>

<section class="band terms" data-in aria-labelledby="terms-title">
  <h2 class="in" id="terms-title">Getting it home</h2>
  <dl class="terms-list">
    <div class="in"><dt>Pickup</dt><dd>Free from {ADDRESS}, Tuesday to Saturday. We hold a piece for seven days.</dd></div>
    <div class="in"><dt>Furniture delivery</dt><dd>$45 within 30 miles of Bowling Green, carried in and placed.</dd></div>
    <div class="in"><dt>Shipping</dt><dd>Small things ship anywhere in the US for $8, packed by hand.</dd></div>
    <div class="in"><dt>Returns</dt><dd>Small things within 14 days, unused. Furniture is final sale, so come and see it first.</dd></div>
  </dl>
</section>
''' + end(L, A)


# ---------------------------------------------------------------- a category

def kind_page(k):
    L, A = '', '../'
    cover = by[k['cover']]
    items = k['items']
    cards = '\n'.join(card(p, L, A, sizes='(max-width: 767px) 50vw, 33vw' if k['key'] == 'furniture' else '(max-width: 767px) 50vw, 25vw')
                      .replace('<article class="card ', f'<article data-n="{n}"' + (f' data-w="{p["dims"][0]}"' if 'dims' in p else '') + ' class="card ', 1)
                      for n, p in enumerate(items))
    others = [x for x in KINDS if x is not k]
    tiles = '\n'.join(
        f'''  <a class="mini in" href="{L}{x["file"]}"><span class="mini-photo" style="view-transition-name:kind-{x["key"]}">{img(by[x["cover"]], "(max-width: 767px) 50vw, 25vw", A)}</span>'''
        f'''<span class="mini-name">{e(x["name"])}</span><span class="mini-meta">{len(x["items"])} pieces</span></a>''' for x in others)
    fit = ''
    if k['key'] == 'furniture':
        ws = [p['dims'][0] for p in items]
        fit = (f'''<div class="fit-mini" data-fit-control hidden><label for="fit-range">Fits a space of</label>'''
               f'''<input id="fit-range" type="range" min="{min(ws)}" max="{max(ws)}" step="1" value="{max(ws)}">'''
               f'''<output id="fit-out" for="fit-range">{max(ws)} in</output></div>''')
    cols = 'grid-3' if k['key'] == 'furniture' else 'grid-4'
    return head(f'{k["name"]} | {NAME}', f'{k["line"]} From The Carpenter\u2019s Daughter in Bowling Green, Kentucky.', L, A) + bar(L, k['key']) + f'''
<section class="cat-head first" data-in aria-labelledby="cat-title">
  <div class="cat-words">
    <nav class="in crumbs" aria-label="You are here"><a href="{L}shop.html">Shop</a><span aria-hidden="true">/</span><span aria-current="page">{e(k["name"])}</span></nav>
    <h1 class="in" id="cat-title">{e(k["name"])}</h1>
    <p class="in lead">{e(k["line"])}</p>
  </div>
  <div class="in cat-photo" style="view-transition-name:kind-{k["key"]}">{img(cover, "(max-width: 767px) 100vw, 60vw", A, eager=True)}</div>
</section>

<section class="band pieces" id="pieces" data-in aria-labelledby="pieces-title">
  <div class="tools in">
    <h2 class="count" id="pieces-title" aria-live="polite"><span id="count">{len(items)}</span> pieces</h2>
    {fit}
    <label class="sort" for="sort" data-sort hidden><span>Sort</span>
      <select id="sort">
        <option value="">Featured</option>
        <option value="low">Price, low to high</option>
        <option value="high">Price, high to low</option>
      </select>
    </label>
  </div>
  <div class="grid {cols}" id="grid">
{cards}
  </div>
  <p class="fit-none" id="fit-none" hidden>Nothing that narrow on the floor right now. Join the list below to hear when a new piece is finished.</p>
</section>

<section class="band others" data-in aria-labelledby="others-title">
  <h2 class="in" id="others-title">More from the shop</h2>
  <nav class="minis" aria-label="Other categories">
{tiles}
  </nav>
</section>
''' + end(L, A)


# ---------------------------------------------------------------- a piece

def piece_page(p):
    L, A = '../', '../../'
    k = KIND[p['kind']]
    same = [x for x in k['items'] if x is not p]
    start = k['items'].index(p)
    more = (k['items'][start + 1:] + k['items'][:start])[:4]
    if len(more) < 4:
        more.append(by[BORROW[k['key']]])
    grid = '\n'.join(card(x, L, A) for x in more)
    return head(f'{p["name"]} | {NAME}', f'{p["desc"]} {money(p["price"])}.', L, A) + bar(L) + f'''
<section class="pp first" data-in aria-labelledby="pp-title">
  <figure class="pp-photo" style="view-transition-name:piece-{p["slug"]}">{img(p, "(max-width: 767px) 100vw, 58vw", A, eager=True)}</figure>
  <div class="pp-words">
    <nav class="in crumbs" aria-label="You are here"><a href="{L}shop.html">Shop</a><span aria-hidden="true">/</span><a href="{L}{k["file"]}">{e(k["name"])}</a></nav>
    <h1 class="in" id="pp-title">{e(p["name"])}</h1>
    <p class="in pp-price">{money(p["price"])}<span>{note(p)}</span></p>
    <div class="in">{buy(p, L, link=False)}</div>
    <p class="in pp-desc">{e(p["desc"])}</p>
    <dl class="in specs">
{specs(p, full=True)}
    </dl>
    <p class="in pp-ask">A question about this piece? Call {PHONE}.</p>
  </div>
</section>

<section class="band more" data-in aria-labelledby="more-title">
  <div class="band-head in">
    <h2 id="more-title">More {e(k["name"].lower())}</h2>
    <a class="link" href="{L}{k["file"]}">All {e(k["name"].lower())}</a>
  </div>
  <div class="grid grid-4">
{grid}
  </div>
</section>
''' + end(L, A)


# ---------------------------------------------------------------- write

def write(rel, text):
    names = re.findall(r'view-transition-name:([\w-]+)', text)
    assert len(names) == len(set(names)), (rel, [n for n in names if names.count(n) > 1])
    path = os.path.join(site, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf8', newline='\n') as f:
        f.write(text)


write('index.html', home())
write('shop.html', shop())
for k in KINDS:
    write(k['file'], kind_page(k))
for p in pieces:
    write(f'piece/{p["slug"]}.html', piece_page(p))

data = {'kinds': {k['key']: k['name'] for k in KINDS},
        'pieces': [{key: p[key] for key in ('slug', 'kind', 'name', 'w', 'h', 'price')} | ({'one': True} if p.get('one') else {})
                   for p in pieces]}
with open(os.path.join(site, 'data.js'), 'w', encoding='utf8', newline='\n') as f:
    f.write('window.TCD1 = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('wrote', 2 + len(KINDS) + len(pieces), 'pages')
