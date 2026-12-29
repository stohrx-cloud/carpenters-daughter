"""Resizes the raw photos in research/raw into assets/img and writes tools/pieces.out.json.
Run: python -P tools/img.py
"""
import json, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '..')
pieces = json.load(open(os.path.join(here, 'pieces.json'), encoding='utf8'))
# the two photos either side of the name on the first screen (not pieces in the shop)
HERO = [
    {'id': 7176281, 'slug': 'hero-left', 'alt': 'A small white pedestal table with a pink vase of roses on top and a floral footstool beside it'},
    {'id': 11344035, 'slug': 'hero-right', 'alt': "A cream nightstand with a lamp and a jar of baby's breath on top"},
]
def make(p):
    im = Image.open(os.path.join(root, 'research', 'raw', f"{p.get('src', p['id'])}.jpg")).convert('RGB')
    if 'crop' in p:
        w, h = im.size; a, b, c, d = p['crop']; im = im.crop((int(a*w), int(b*h), int(c*w), int(d*h)))
    w, h = im.size
    for tw in (480, 960, 1600):
        tw2 = min(tw, w); r = im.resize((tw2, round(h * tw2 / w)), Image.LANCZOS)
        r.save(os.path.join(root, 'assets', 'img', f"{p['slug']}-{tw}.webp"), 'WEBP', quality=80, method=6)
    q = {k: v for k, v in p.items() if k not in ('crop', 'src')}; q['w'] = w; q['h'] = h
    print(p['slug'], w, h)
    return q
out = [make(p) for p in pieces]
hero = [make(p) for p in HERO]
json.dump(out, open(os.path.join(here, 'pieces.out.json'), 'w', encoding='utf8'), indent=1, ensure_ascii=False)
json.dump(hero, open(os.path.join(here, 'hero.out.json'), 'w', encoding='utf8'), indent=1, ensure_ascii=False)
