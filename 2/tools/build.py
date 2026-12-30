"""Writes 2/index.html from 2/tools/page.html.
The template marks every picture as {{img slug | sizes}} (add "| eager" for the first screen);
the photo's size and alt text come from the shop's own lists in ../tools/, so they stay in step with the shop pages.
Run from anywhere: python -P 2/tools/build.py
"""
import json, os, re, html

here = os.path.dirname(os.path.abspath(__file__))
site = os.path.normpath(os.path.join(here, '..', '..'))
lists = [json.load(open(os.path.join(site, 'tools', n), encoding='utf8')) for n in ('pieces.out.json', 'scenes.out.json')]
by = {p['slug']: p for group in lists for p in group}


def img(m):
    parts = [s.strip() for s in m.group(1).split('|')]
    slug, sizes = parts[0], parts[1]
    eager = 'eager' in parts[2:]
    p = by[slug]
    srcset = ', '.join(f'../assets/img/{slug}-{w}.webp {w}w' for w in (480, 960, 1600))
    extra = ' fetchpriority="high"' if eager else ''
    return (f'<img src="../assets/img/{slug}-960.webp" srcset="{srcset}" sizes="{sizes}" '
            f'width="{p["w"]}" height="{p["h"]}" alt="{html.escape(p["alt"], quote=True)}" '
            f'loading="{"eager" if eager else "lazy"}" decoding="async"{extra}>')


def field(m):
    """{{p slug.name}}, {{p slug.price}} (as $485), {{p slug.size}}, {{p slug.desc}}"""
    p, f = by[m.group(1)], m.group(2)
    if f == 'price':
        return f'${p["price"]:,}'
    return html.escape(str(p[f]), quote=True)


src = open(os.path.join(here, 'page.html'), encoding='utf8').read()
out = re.sub(r'\{\{img ([^}]+)\}\}', img, src)
out = re.sub(r'\{\{p ([a-z-]+)\.(\w+)\}\}', field, out)
left = re.findall(r'\{\{[^}]*\}\}', out)
assert not left, left
assert '<!--' not in out, 'no HTML comments in the page'
open(os.path.join(here, '..', 'index.html'), 'w', encoding='utf8', newline='\n').write(out)
print('wrote 2/index.html,', len(out), 'characters,', out.count('<img'), 'pictures')
