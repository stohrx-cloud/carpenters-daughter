"""Writes index.html from tools/page.html and tools/pieces.out.json (made by img.py).
Run: python -P tools/build.py
"""
import json, os, html

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..')
pieces = json.load(open(os.path.join(here, 'pieces.out.json'), encoding='utf8'))
by = {p['slug']: p for p in pieces}

KINDS = [
    ('furniture', 'Furniture', 'Vintage, painted and refinished.'),
    ('gifts', 'Gifts', ''),
    ('florals', 'Florals', ''),
    ('decor', 'Home decor', ''),
    ('candles', 'Candles', ''),
]
LIFT = {'furniture': 'turquoise-console'}

WALL = {
    'c1': ['sage-nightstand', 'dried-grasses', 'small-jar-candles', 'white-urns'],
    'c2': ['red-bouquet', 'stoneware-vases', 'mustard-armchair', 'kraft-box'],
    'top': ['cream-cupboard'],
    'm1': ['white-gold-cabinet', 'bud-vases'],
    'm2': ['carved-dresser', 'ribbon-boxes'],
    'm3': ['two-tone-vases', 'dried-bunches'],
    'c5': ['turquoise-console', 'twine-candles', 'leaf-wreath', 'painted-bench'],
    'c6': ['whitewashed-chest', 'print-wrapped', 'ribbed-vase', 'blue-white-arrangement'],
}
STRIP = ['distressed-cabinet', 'wrapped-pair', 'textured-vases', 'wood-wick-candles', 'cream-dresser',
         'small-vases', 'white-hutch', 'candle-on-tray', 'round-side-table', 'carved-cupboard',
         'print-wrapped', 'sage-nightstand', 'leaf-wreath', 'stoneware-vases', 'mustard-armchair']


def e(s):
    return html.escape(s, quote=True)


def img(p, sizes, eager=False, cls=''):
    s = p['slug']
    srcset = ', '.join(f'assets/img/{s}-{w}.webp {w}w' for w in (480, 960, 1600))
    load = 'eager' if eager else 'lazy'
    c = f' class="{cls}"' if cls else ''
    return (f'<img{c} src="assets/img/{s}-480.webp" srcset="{srcset}" sizes="{sizes}" '
            f'width="{p["w"]}" height="{p["h"]}" alt="{e(p["alt"])}" loading="{load}" decoding="async">')


def wall_frame(slug, i, col, eager, top=False):
    p = by[slug]
    sizes = '(max-width: 1099px) 50vw, 42vw' if top else '(max-width: 699px) 50vw, (max-width: 1099px) 25vw, 14vw'
    cls = 'frame frame-top' if top else 'frame'
    return (f'        <a class="{cls} k-{p["kind"]}" href="#p-{slug}" data-open="{slug}" data-rise style="--i:{i}">'
            f'{img(p, sizes, eager)}<span class="strip">{e(p["name"])}</span></a>')


def piece(p, n, lift=False):
    r = round(p['w'] / p['h'], 4)
    sizes = '(max-width: 699px) 100vw, 520px' if lift else f'{round(300 * r)}px'
    cls = 'piece lift' if lift else 'piece'
    return (f'      <figure class="{cls} k-{p["kind"]}" id="p-{p["slug"]}" style="--r:{r};--n:{n}">'
            f'<a class="piece-photo" href="assets/img/{p["slug"]}-1600.webp" data-open="{p["slug"]}">{img(p, sizes)}</a>'
            f'<figcaption><span class="piece-name">{e(p["name"])}</span>'
            f'<span class="piece-price tbc">Price to come</span>'
            f'<button class="add" type="button" data-add="{p["slug"]}" aria-pressed="false" '
            f'aria-label="Add {e(p["name"])} to your list"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">'
            f'<path class="add-plus" d="M8 2v12M2 8h12"/><path class="add-tick" d="M2.5 8.5 6.5 12.5 13.5 4"/></svg></button>'
            f'</figcaption></figure>')


def runs():
    out = []
    for key, label, note in KINDS:
        items = [p for p in pieces if p['kind'] == key]
        lift = LIFT.get(key)
        rest = [p for p in items if p['slug'] != lift]
        note_html = f'<p class="small run-note">{e(note)}</p>' if note else ''
        out.append(f'  <div class="run k-{key}" id="{key}" data-run>')
        out.append(f'    <div class="run-tile"><h3 class="run-name">{e(label)}</h3>'
                   f'<div>{note_html}<p class="small">{len(items)} sample pieces</p></div></div>')
        out.append('    <div class="run-frames">')
        n = 0
        if lift:
            out.append(piece(by[lift], n, True)); n += 1
        out.append('      <div class="run-row">')
        for p in rest:
            out.append(piece(p, n)); n += 1
        out.append('      </div>')
        out.append('    </div>')
        out.append('  </div>')
    return '\n'.join(out)


def strip():
    return '\n'.join(
        f'    <img src="assets/img/{s}-480.webp" width="{by[s]["w"]}" height="{by[s]["h"]}" alt="{e(by[s]["alt"])}" loading="lazy" decoding="async">'
        for s in STRIP)


page = open(os.path.join(here, 'page.html'), encoding='utf8').read()
order = ['c1', 'c2', 'top', 'm1', 'm2', 'm3', 'c5', 'c6']
for ci, key in enumerate(order):
    frames = '\n'.join(wall_frame(s, ci, key, eager=(k < 2), top=(key == 'top')) for k, s in enumerate(WALL[key]))
    page = page.replace(f'<!--WALL:{key}-->', frames)
page = page.replace('<!--RUNS-->', runs())
page = page.replace('<!--STRIP-->', strip())
data = [{'slug': p['slug'], 'kind': p['kind'], 'name': p['name'], 'alt': p['alt'], 'w': p['w'], 'h': p['h']} for p in pieces]
labels = {k: l for k, l, _ in KINDS}
page = page.replace('<!--JSON-->', json.dumps({'kinds': labels, 'pieces': data, 'strip': STRIP}, ensure_ascii=False).replace('</', '<\\/'))
open(os.path.join(root, 'index.html'), 'w', encoding='utf8', newline='\n').write(page)
print('index.html', len(page), 'bytes;', len(pieces), 'pieces')
