"""Writes index.html and shop.html from the templates in tools/ and tools/pieces.out.json (made by img.py).
Run: python -P tools/build.py
"""
import json, os, html

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..')
pieces = json.load(open(os.path.join(here, 'pieces.out.json'), encoding='utf8'))
by = {p['slug']: p for p in pieces}


def read(name):
    return open(os.path.join(here, name), encoding='utf8').read()


# key, name, photo on its tile
KINDS = [
    ('furniture', 'Furniture', 'cream-cupboard'),
    ('gifts', 'Gifts', 'ribbon-boxes'),
    ('florals', 'Florals', 'milk-can-peonies'),
    ('decor', 'Home decor', 'small-vases'),
    ('candles', 'Candles', 'twine-candles'),
]
# Every grid is four cards wide (two on phones). A large card takes four places and a wide one two,
# so the number of pieces in a grid has to fill whole rows: tools/check.mjs fails if a grid has a hole.
SHOP_WIDE = {'pink-desk'}
FEATURED = ['turquoise-console', 'pink-desk', 'sage-nightstand', 'white-gold-cabinet',
            'peonies', 'twine-candles', 'ribbon-boxes', 'small-vases']
FEATURED_BIG = {'turquoise-console'}
FEATURED_WIDE = {'pink-desk'}


def e(s):
    return html.escape(s, quote=True)


def vw(n, p, box):
    """A photo wider than its box is cropped to fit, so it needs more pixels than the box is wide."""
    return f'{round(n * max(1, (p["w"] / p["h"]) / box))}vw'


def img(p, sizes, eager=False):
    s = p['slug']
    srcset = ', '.join(f'assets/img/{s}-{w}.webp {w}w' for w in (480, 960, 1600))
    load = 'eager' if eager else 'lazy'
    return (f'<img src="assets/img/{s}-480.webp" srcset="{srcset}" sizes="{sizes}" '
            f'width="{p["w"]}" height="{p["h"]}" alt="{e(p["alt"])}" loading="{load}" decoding="async">')


def tile(key, label, slug, n):
    count = sum(1 for p in pieces if p['kind'] == key)
    p = by[slug]
    sizes = f'(max-width: 699px) {"100vw" if n == 0 else vw(50, p, 1)}, {vw(20, p, 1)}'
    return (f'    <a class="tile card" href="shop.html#{key}" style="--n:{n}">'
            f'<span class="tile-photo">{img(p, sizes)}</span>'
            f'<span class="tile-name">{e(label)}</span>'
            f'<span class="tile-count">{count} pieces</span></a>')


def piece(p, n, big=False, wide=False):
    s = p['slug']
    if big:
        cls, sizes = 'piece card big', '(max-width: 699px) 100vw, 50vw'
    elif wide:
        cls, sizes = 'piece card wide', '(max-width: 699px) 100vw, 50vw'
    else:
        cls, sizes = 'piece card', f'(max-width: 699px) {vw(50, p, 0.8)}, {vw(25, p, 0.8)}'
    return (f'    <figure class="{cls}" id="p-{s}" data-price="{p["price"]}" data-n="{n}" style="--n:{n}">'
            f'<div class="piece-top"><a class="piece-photo" href="assets/img/{s}-1600.webp" data-open="{s}">{img(p, sizes)}</a>'
            f'<button class="add" type="button" data-add="{s}" aria-pressed="false" '
            f'aria-label="Add {e(p["name"])} to your cart"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">'
            f'<path class="add-plus" d="M8 2v12M2 8h12"/><path class="add-tick" d="M2.5 8.5 6.5 12.5 13.5 4"/></svg></button></div>'
            f'<figcaption><span class="piece-name">{e(p["name"])}</span>'
            f'<span class="piece-price">${p["price"]}</span></figcaption></figure>')


def kinds():
    out = []
    for key, label, _ in KINDS:
        items = [p for p in pieces if p['kind'] == key]
        out.append(f'<section class="band kind" id="{key}" data-kind="{key}" data-seq>')
        out.append(f'  <h2 class="title"><span>{e(label)}</span></h2>')
        out.append('  <div class="grid">')
        for n, p in enumerate(items):
            out.append(piece(p, n, wide=p['slug'] in SHOP_WIDE))
        out.append('  </div>')
        out.append('</section>\n')
    return '\n'.join(out)


def cats():
    out = [f'      <a href="#all" data-cat="" aria-current="true">All <span>{len(pieces)}</span></a>']
    for key, label, _ in KINDS:
        count = sum(1 for p in pieces if p['kind'] == key)
        out.append(f'      <a href="#{key}" data-cat="{key}">{e(label)} <span>{count}</span></a>')
    return '\n'.join(out)


data = [{k: p[k] for k in ('slug', 'kind', 'name', 'alt', 'w', 'h', 'price', 'size', 'desc')} | ({'one': True} if p.get('one') else {})
        for p in pieces]
blob = json.dumps({'kinds': {k[0]: k[1] for k in KINDS}, 'pieces': data}, ensure_ascii=False).replace('</', '<\\/')


def write(name, template, home, fill):
    page = read(template)
    page = page.replace('<!--HEAD-->', read('head.html').strip())
    page = page.replace('<!--TOP-->', read('part-top.html').strip().replace('@@', home))
    page = page.replace('<!--END-->', read('part-end.html').strip().replace('@@', home))
    for key, value in fill.items():
        page = page.replace(f'<!--{key}-->', value)
    page = page.replace('<!--JSON-->', blob)
    assert '<!--' not in page.replace('<!--[', ''), [l for l in page.split('\n') if '<!--' in l][:3]
    open(os.path.join(root, name), 'w', encoding='utf8', newline='\n').write(page)
    print(name, len(page), 'bytes')


write('index.html', 'page.html', '', {
    'HERO:pedestal-table': img(by['pedestal-table'], '(max-width: 1099px) 50vw, 31vw', eager=True),
    'HERO:cream-nightstand': img(by['cream-nightstand'], '(max-width: 1099px) 50vw, 31vw', eager=True),
    'TILES': '\n'.join(tile(k, l, s, n) for n, (k, l, s) in enumerate(KINDS)),
    'FEATURED': '\n'.join(piece(by[s], n, big=s in FEATURED_BIG, wide=s in FEATURED_WIDE) for n, s in enumerate(FEATURED)),
})
write('shop.html', 'shop.html', 'index.html', {'CATS': cats(), 'KINDS': kinds()})
print(len(pieces), 'pieces')
