"""Writes every page of the sample from the templates in tools/ and the photo lists made by img.py:
index.html, shop.html, one page per category, one page per piece (in piece/), and data.js for the cart.
Run: python -P tools/build.py
"""
import json, os, re, html

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..')
pieces = json.load(open(os.path.join(here, 'pieces.out.json'), encoding='utf8'))
scenes = json.load(open(os.path.join(here, 'scenes.out.json'), encoding='utf8'))
by = {p['slug']: p for p in pieces + scenes}


def read(name):
    return open(os.path.join(here, name), encoding='utf8').read()


# Each category: its page, its cover photo, the line under its name, and the three pieces shown beside it on the shop page.
KINDS = [
    dict(key='furniture', file='furniture.html', name='Furniture', cover='scene-furniture',
         line='Vintage pieces, repaired and then painted or refinished by hand. Each one is the only one.',
         minis=['turquoise-console', 'sage-nightstand', 'mustard-armchair']),
    dict(key='gifts', file='gifts.html', name='Gifts', cover='ribbon-boxes',
         line='Small things, boxed and tied with ribbon, ready to hand over.',
         minis=['kraft-box', 'print-wrapped', 'wrapped-pair']),
    dict(key='florals', file='florals.html', name='Florals', cover='milk-can-peonies',
         line='Fresh bunches, dried flowers and wreaths, made up in the shop.',
         minis=['peonies', 'leaf-wreath', 'red-bouquet']),
    dict(key='decor', file='home-decor.html', name='Home decor', cover='scene-decor',
         line='Vases, urns and ceramics for shelves, mantels and tables.',
         minis=['stoneware-vases', 'white-urns', 'ribbed-vase']),
    dict(key='candles', file='candles.html', name='Candles', cover='scene-candles',
         line='Soy wax candles in glass jars, in a few sizes, some with a wooden wick.',
         minis=['twine-candles', 'wood-wick-candles', 'candle-on-tray']),
]
KIND = {k['key']: k for k in KINDS}
for k in KINDS:
    k['items'] = [p for p in pieces if p['kind'] == k['key']]

# Every grid is four cards wide (two on phones). A wide card takes two places,
# so the number of pieces in a grid has to fill whole rows: tools/check.mjs fails if a grid has a hole.
WIDE = {'pink-desk'}
SPOT = 'turquoise-console'
NEW = ['pink-desk', 'sage-nightstand', 'white-gold-cabinet', 'peonies', 'twine-candles', 'ribbon-boxes', 'small-vases']
# on a piece's own page, a category of only four pieces borrows one from a neighbour to fill the row of four
BORROW = {'gifts': 'small-jar-candles', 'decor': 'dried-bunches', 'candles': 'kraft-box'}


def e(s):
    return html.escape(s, quote=True)


def grow(p, box):
    """A photo wider than its box is cropped to fit, so it is drawn larger than the box and needs more pixels."""
    return max(1, (p['w'] / p['h']) / box)


def vw(n, p, box):
    return f'{round(n * grow(p, box))}vw'


def img(p, sizes, R, eager=False):
    s = p['slug']
    srcset = ', '.join(f'{R}assets/img/{s}-{w}.webp {w}w' for w in (480, 960, 1600))
    load = 'eager' if eager else 'lazy'
    return (f'<img src="{R}assets/img/{s}-480.webp" srcset="{srcset}" sizes="{sizes}" '
            f'width="{p["w"]}" height="{p["h"]}" alt="{e(p["alt"])}" loading="{load}" decoding="async">')


def tag(p):
    return KIND[p['kind']]['name'] + (' &middot; One of a kind' if p.get('one') else '')


def ship(p):
    return 'Free pickup, or delivery for $45' if p['kind'] == 'furniture' else 'Free pickup, or shipping for $8'


def tile(k, n, R, cols=5):
    """A category as a picture: pressing it opens that category's page."""
    p = by[k['cover']]
    first = '100vw' if n == 0 and cols == 5 else vw(50, p, 0.8)
    sizes = f'(max-width: 699px) {first}, {vw(100 // cols, p, 0.8)}'
    return (f'    <a class="tile card" href="{R}{k["file"]}" style="--n:{n}">'
            f'<span class="tile-photo" style="view-transition-name:kind-{k["key"]}">{img(p, sizes, R)}</span>'
            f'<span class="tile-name">{e(k["name"])}</span>'
            f'<span class="tile-count">{len(k["items"])} pieces</span></a>')


def card(p, n, R, wide=False):
    """A piece in a grid: the photo opens the piece's page, the plus puts it in the cart."""
    s = p['slug']
    if wide:
        cls, sizes = 'piece card wide', '(max-width: 699px) 100vw, 50vw'
    else:
        cls, sizes = 'piece card', f'(max-width: 699px) {vw(50, p, 0.8)}, {vw(25, p, 0.8)}'
    return (f'    <figure class="{cls}" id="p-{s}" data-price="{p["price"]}" data-n="{n}" style="--n:{n}">'
            f'<div class="piece-top"><a class="piece-photo" href="{R}piece/{s}.html" style="view-transition-name:piece-{s}">{img(p, sizes, R)}</a>'
            f'<button class="add" type="button" data-add="{s}" aria-pressed="false" '
            f'aria-label="Add {e(p["name"])} to your cart"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">'
            f'<path class="add-plus" d="M8 2v12M2 8h12"/><path class="add-tick" d="M2.5 8.5 6.5 12.5 13.5 4"/></svg></button></div>'
            f'<figcaption><a class="piece-name" href="{R}piece/{s}.html" tabindex="-1">{e(p["name"])}</a>'
            f'<span class="piece-price">${p["price"]}</span></figcaption></figure>')


def mini(p, R):
    s = p['slug']
    sizes = f'(max-width: 899px) {vw(25, p, 0.8)}, {vw(18, p, 0.8)}'
    return (f'      <a class="mini card" href="{R}piece/{s}.html">'
            f'<span class="mini-photo" style="view-transition-name:piece-{s}">{img(p, sizes, R)}</span>'
            f'<span class="mini-name">{e(p["name"])}</span><span class="mini-price">${p["price"]}</span></a>')


def rows(p, more=False):
    out = [f'<div><dt>Size</dt><dd>{e(p["size"])}</dd></div>',
           f'<div><dt>Getting it home</dt><dd>{ship(p)}</dd></div>']
    if more:
        if p['kind'] == 'furniture':
            out.append('<div><dt>See it first</dt><dd>On the floor at 123 Main Street</dd></div>')
            out.append('<div><dt>Returns</dt><dd>One-of-a-kind pieces are final sale</dd></div>')
        else:
            out.append('<div><dt>Returns</dt><dd>Within 14 days</dd></div>')
    return '\n        '.join(out)


def buy(p, link=''):
    return (f'<div class="buy"><button class="button" type="button" data-buy="{p["slug"]}">Add to cart</button>'
            f'<button class="text-link" type="button" data-cart-open data-in-cart="{p["slug"]}" hidden>View cart</button>{link}</div>')


# ---------- the shop page: each category as a large picture, with three of its pieces beside it ----------
def shop_main(R):
    out = ['<section class="band shop-head">',
           '  <h1 class="title"><span>The shop</span></h1>',
           '  <p class="shop-line">Painted and refinished furniture, each piece one of a kind, with gifts, florals, home decor and candles.</p>',
           '</section>\n']
    for n, k in enumerate(KINDS):
        p = by[k['cover']]
        low = min(x['price'] for x in k['items'])
        sizes = f'(max-width: 699px) 100vw, (max-width: 899px) 50vw, {vw(40, p, 0.8)}'
        out += [f'<section class="band cat" id="{k["key"]}" data-seq>',
                f'  <a class="cat-photo card" href="{R}{k["file"]}" style="view-transition-name:kind-{k["key"]}" '
                f'aria-label="Shop {e(k["name"].lower())}">{img(p, sizes, R, eager=n == 0)}</a>',
                '  <div class="cat-words">',
                '    <div class="cat-top">',
                f'      <h2 class="cat-name"><a href="{R}{k["file"]}">{e(k["name"])}</a></h2>',
                f'      <p class="cat-line">{e(k["line"])}</p>',
                f'      <p class="cat-count">{len(k["items"])} pieces, from ${low}</p>',
                f'      <a class="button" href="{R}{k["file"]}">Shop {e(k["name"].lower())}</a>',
                '    </div>',
                '    <div class="minis">',
                '\n'.join(mini(by[s], R) for s in k['minis']),
                '    </div>',
                '  </div>',
                '</section>\n']
    out.append('<p class="more" data-reveal>And more, as the shop grows.</p>')
    return '\n'.join(out)


# ---------- a category's own page ----------
def kind_main(k, R):
    p = by[k['cover']]
    others = [x for x in KINDS if x is not k]
    cards = '\n'.join(card(x, n, R, wide=x['slug'] in WIDE) for n, x in enumerate(k['items']))
    tiles = '\n'.join(tile(x, n, R, cols=4) for n, x in enumerate(others))
    return f'''<section class="band kind-head">
  <div class="kind-words">
    <nav class="crumbs" aria-label="You are here"><a href="{R}shop.html">Shop</a><span aria-hidden="true">/</span><span>{e(k["name"])}</span></nav>
    <h1>{e(k["name"])}</h1>
    <p class="kind-line">{e(k["line"])}</p>
  </div>
  <div class="kind-photo card" style="view-transition-name:kind-{k["key"]}">{img(p, '(max-width: 699px) 40vw, (max-width: 899px) 55vw, 30vw', R, eager=True)}</div>
</section>

<section class="band kind" id="pieces" data-seq>
  <div class="kind-bar">
    <p class="kind-count">{len(k["items"])} pieces</p>
    <label class="sort" for="sort">Sort
      <select id="sort">
        <option value="">Featured</option>
        <option value="low">Price, low to high</option>
        <option value="high">Price, high to low</option>
      </select>
    </label>
  </div>
  <div class="grid">
{cards}
  </div>
</section>

<section class="band band-last" data-seq>
  <h2 class="title"><span>More from the shop</span></h2>
  <nav class="tiles tiles-4" aria-label="Other categories">
{tiles}
  </nav>
</section>'''


# ---------- a piece's own page ----------
def piece_main(p, R):
    k = KIND[p['kind']]
    items = k['items']
    i = items.index(p)
    rest = [items[(i + j) % len(items)] for j in range(1, len(items))][:4]
    if len(rest) < 4:
        rest.append(by[BORROW[k['key']]])
    assert len(rest) == 4 and p not in rest
    box = min(1.5, max(0.8, p['w'] / p['h']))   # the photo's box: never taller than a card, never wider than 3:2
    sizes = f'(max-width: 899px) {vw(100, p, box)}, {vw(46, p, box)}'
    cards = '\n'.join(card(x, n, R) for n, x in enumerate(rest))
    return f'''<section class="band pp">
  <nav class="crumbs" aria-label="You are here"><a href="{R}shop.html">Shop</a><span aria-hidden="true">/</span><a href="{R}{k["file"]}">{e(k["name"])}</a><span aria-hidden="true">/</span><span>{e(p["name"])}</span></nav>
  <div class="pp-in{' pp-wide' if box > 1 else ''}">
    <div class="pp-photo card" style="view-transition-name:piece-{p["slug"]}; --ar:{box:.3f}">{img(p, sizes, R, eager=True)}</div>
    <div class="pp-words">
      <p class="kind-tag">{tag(p)}</p>
      <h1 class="pp-name">{e(p["name"])}</h1>
      <p class="pp-price">${p["price"]}</p>
      {buy(p)}
      <p class="pp-desc">{e(p["desc"])}</p>
      <dl class="rows pp-rows">
        {rows(p, more=True)}
      </dl>
      <p class="pp-ask">A question about this piece? <a href="{R}index.html#ask">Send Julia a note</a></p>
    </div>
  </div>
</section>

<section class="band band-last" data-seq>
  <h2 class="title"><span>You may also like</span></h2>
  <div class="grid">
{cards}
  </div>
  <p class="band-more"><a class="button" href="{R}{k["file"]}">All {e(k["name"].lower())}</a></p>
</section>'''


# ---------- the home page ----------
def home_main(R):
    page = read('page.html')
    spot = by[SPOT]
    fill = {
        'HERO:pedestal-table': img(by['pedestal-table'], '(max-width: 1099px) 50vw, 31vw', R, eager=True),
        'HERO:cream-nightstand': img(by['cream-nightstand'], '(max-width: 1099px) 50vw, 31vw', R, eager=True),
        'REEL:a': ' '.join(REEL[0]),
        'REEL:b': ' '.join(REEL[1]),
        'TILES': '\n'.join(tile(k, n, R) for n, k in enumerate(KINDS)),
        'SPOT:IMG': img(spot, '(max-width: 899px) 100vw, 42vw', R),
        'SPOT:TAG': tag(spot),
        'SPOT:NAME': e(spot['name']),
        'SPOT:PRICE': f'${spot["price"]}',
        'SPOT:DESC': e(spot['desc']),
        'SPOT:ROWS': rows(spot),
        'SPOT:BUY': buy(spot, f'<a class="text-link" href="piece/{SPOT}.html">See the piece</a>'),
        'NEW': '\n'.join(card(by[s], n, R, wide=s in WIDE) for n, s in enumerate(NEW)),
        'ABOUT:IMG': img(by['scene-brushes'], '(max-width: 899px) 100vw, 36vw', R),
    }
    for key, value in fill.items():
        assert f'<!--{key}-->' in page, key
        page = page.replace(f'<!--{key}-->', value)
    return page.strip()


# the pieces each of the two first-screen photographs rolls through during the opening, in the order they are seen
REEL = (['mustard-armchair', 'blue-white-arrangement', 'wood-wick-candles'], ['kraft-box', 'ribbed-vase', 'red-bouquet'])

INTRO = '''<script>
/* the opening: once per visit, never with reduced motion, and never left stuck */
try {
  if (!sessionStorage.getItem('tcd-intro') && !matchMedia('(prefers-reduced-motion: reduce)').matches && !location.hash) {
    document.documentElement.classList.add('intro');
    'REELSLUGS'.split(' ').forEach(function (s) { new Image().src = 'assets/img/' + s + '-480.webp'; });
    setTimeout(function () { document.documentElement.classList.remove('intro'); }, 9000);
  }
} catch (e) {}
</script>'''.replace('REELSLUGS', ' '.join(REEL[0] + REEL[1]))

made = []


def write(name, title, desc, main, cls='', intro=False):
    R = '../' if '/' in name else ''
    H = '' if name == 'index.html' else R + 'index.html'

    def part(file):
        return read(file).strip().replace('{R}', R).replace('{H}', H)

    page = f'''<!doctype html>
<html lang="en" data-root="{R}">
<head>
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
{part('head.html')}
{INTRO if intro else ''}</head>
<body{f' class="{cls}"' if cls else ''}>
{'<div class="veil" aria-hidden="true"></div>' if intro else ''}
{part('part-top.html')}

<main>

{main}

</main>

{part('part-end.html')}
</body>
</html>
'''
    assert '<!--' not in page and '{R}' not in page and '{H}' not in page, name
    # two things on one page must never share a transition name, or the browser drops the whole transition
    names = re.findall(r'view-transition-name:\s*([\w-]+)', page)
    assert len(names) == len(set(names)), (name, [n for n in names if names.count(n) > 1])
    path = os.path.join(root, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf8', newline='\n').write(page)
    made.append(name)


SHOP = "The Carpenter's Daughter"
write('index.html', f"{SHOP}: vintage, painted and refinished furniture in Bowling Green, Kentucky",
      'Vintage, painted and refinished furniture, with gifts, florals, home decor and candles, in Bowling Green, Kentucky.',
      home_main(''), intro=True)
write('shop.html', f'Shop: {SHOP}, Bowling Green, Kentucky',
      "Shop vintage, painted and refinished furniture, gifts, florals, home decor and candles from The Carpenter's Daughter in Bowling Green, Kentucky.",
      shop_main(''), cls='shop-page')
for k in KINDS:
    write(k['file'], f'{k["name"]}: {SHOP}', f'{k["line"]} {len(k["items"])} pieces at {SHOP} in Bowling Green, Kentucky.',
          kind_main(k, ''), cls='shop-page')
for p in pieces:
    write(f'piece/{p["slug"]}.html', f'{p["name"]}: {SHOP}', f'{p["desc"]} ${p["price"]} at {SHOP} in Bowling Green, Kentucky.',
          piece_main(p, '../'), cls='shop-page')

# pages from an earlier build that no longer exist
keep = {m.split('/')[-1] for m in made if m.startswith('piece/')}
for f in os.listdir(os.path.join(root, 'piece')):
    if f not in keep:
        os.remove(os.path.join(root, 'piece', f))

# what the cart needs to know about every piece, shared by all pages
data = {'kinds': {k['key']: k['name'] for k in KINDS},
        'pieces': [{key: p[key] for key in ('slug', 'kind', 'name', 'alt', 'w', 'h', 'price')} | ({'one': True} if p.get('one') else {})
                   for p in pieces]}
open(os.path.join(root, 'data.js'), 'w', encoding='utf8', newline='\n').write(
    '/* written by tools/build.py: the pieces, for the cart */\nwindow.TCD = ' + json.dumps(data, ensure_ascii=False) + ';\n')

print(len(made), 'pages:', ', '.join(m for m in made if not m.startswith('piece/')), f'+ {len(keep)} in piece/')
