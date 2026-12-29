"""Writes index.html from tools/page.html, tools/pieces.out.json and tools/hero.out.json (both made by img.py).
Run: python -P tools/build.py
"""
import json, os, html

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..')
pieces = json.load(open(os.path.join(here, 'pieces.out.json'), encoding='utf8'))
hero = json.load(open(os.path.join(here, 'hero.out.json'), encoding='utf8'))
by = {p['slug']: p for p in pieces}

# key, name, note under the title, photo on its tile, layout of its grid
KINDS = [
    ('furniture', 'Furniture', 'Vintage, painted and refinished.', 'cream-cupboard', ''),
    ('gifts', 'Gifts', '', 'ribbon-boxes', ''),
    ('florals', 'Florals', '', 'peonies', 'flip'),
    ('decor', 'Home decor', '', 'small-vases', ''),
    ('candles', 'Candles', '', 'twine-candles', ''),
]
# one large photo per grid, and one wide one: the counts are chosen so every row is full
BIG = {'turquoise-console', 'peonies'}
WIDE = {'pink-desk'}


def e(s):
    return html.escape(s, quote=True)


def img(p, sizes, eager=False):
    s = p['slug']
    srcset = ', '.join(f'assets/img/{s}-{w}.webp {w}w' for w in (480, 960, 1600))
    load = 'eager' if eager else 'lazy'
    pos = f' style="object-position:{p["pos"]}"' if p.get('pos') else ''
    return (f'<img src="assets/img/{s}-480.webp" srcset="{srcset}" sizes="{sizes}" '
            f'width="{p["w"]}" height="{p["h"]}" alt="{e(p["alt"])}" loading="{load}" decoding="async"{pos}>')


def vw(n, p, box):
    """A photo wider than its box is cropped to fit, so it needs more pixels than the box is wide."""
    return f'{round(n * max(1, (p["w"] / p["h"]) / box))}vw'


def tile(key, label, slug, n):
    count = sum(1 for p in pieces if p['kind'] == key)
    p = by[slug]
    sizes = f'(max-width: 699px) {"100vw" if n == 0 else vw(50, p, 1)}, {vw(20, p, 1)}'
    return (f'    <a class="tile card" href="#{key}" style="--n:{n}">'
            f'<span class="tile-photo">{img(p, sizes)}</span>'
            f'<span class="tile-name">{e(label)}</span>'
            f'<span class="tile-count">{count} sample pieces</span></a>')


def piece(p, n):
    s = p['slug']
    if s in BIG:
        cls, sizes = 'piece card big', '(max-width: 699px) 100vw, 50vw'
    elif s in WIDE:
        cls, sizes = 'piece card wide', '(max-width: 699px) 100vw, 50vw'
    else:
        cls, sizes = 'piece card', f'(max-width: 699px) {vw(50, p, 0.8)}, {vw(25, p, 0.8)}'
    return (f'    <figure class="{cls}" id="p-{s}" style="--n:{n}">'
            f'<div class="piece-top"><a class="piece-photo" href="assets/img/{s}-1600.webp" data-open="{s}">{img(p, sizes)}</a>'
            f'<button class="add" type="button" data-add="{s}" aria-pressed="false" '
            f'aria-label="Add {e(p["name"])} to your list"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">'
            f'<path class="add-plus" d="M8 2v12M2 8h12"/><path class="add-tick" d="M2.5 8.5 6.5 12.5 13.5 4"/></svg></button></div>'
            f'<figcaption><span class="piece-name">{e(p["name"])}</span>'
            f'<span class="piece-price tbc">Price to come</span></figcaption></figure>')


def kinds():
    out = []
    for key, label, note, _, layout in KINDS:
        items = [p for p in pieces if p['kind'] == key]
        cls = 'band kind' + (' kind-' + layout if layout else '')
        out.append(f'<section class="{cls}" id="{key}" data-seq>')
        out.append(f'  <h2 class="title"><span>{e(label)}</span></h2>')
        if note:
            out.append(f'  <p class="kind-note">{e(note)}</p>')
        out.append('  <div class="grid">')
        for n, p in enumerate(items):
            out.append(piece(p, n))
        out.append('  </div>')
        out.append('</section>\n')
    return '\n'.join(out)


page = open(os.path.join(here, 'page.html'), encoding='utf8').read()
for i, h in enumerate(hero):
    page = page.replace(f'<!--HERO:{i}-->', img(h, '(max-width: 1099px) 50vw, 31vw', eager=True))
page = page.replace('<!--TILES-->', '\n'.join(tile(k, l, s, n) for n, (k, l, _, s, _) in enumerate(KINDS)))
page = page.replace('<!--KINDS-->', kinds())
data = [{'slug': p['slug'], 'kind': p['kind'], 'name': p['name'], 'alt': p['alt'], 'w': p['w'], 'h': p['h']} for p in pieces]
labels = {k[0]: k[1] for k in KINDS}
page = page.replace('<!--JSON-->', json.dumps({'kinds': labels, 'pieces': data}, ensure_ascii=False).replace('</', '<\\/'))
open(os.path.join(root, 'index.html'), 'w', encoding='utf8', newline='\n').write(page)
print('index.html', len(page), 'bytes;', len(pieces), 'pieces')
