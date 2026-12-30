# The Carpenter's Daughter, version 2

A second front page for the sample: one calm scroll in chapters. Each chapter is a flat colour taken from the paint on the pieces themselves (blush, sage, duck egg, cream, mustard), with the same blush ground, italic Playfair Display and Jost as the first version.

It opens into the existing shop: the Shop button, the category pictures and every piece link go to `../shop.html`, the category pages and `../piece/…`, and the cart is the same one (`../app.js`, `../data.js`, the `tcd-cart` key), so a piece added here is in the cart on every shop page. The shop pages' own logo still leads to the first version's front page.

## The chapters

1. **First screen**: a sheet of finished pieces and paint colours, the name under it, one line on what the shop sells, Shop the pieces.
2. **From tired to finished** (sage): how a piece comes back, set as a staircase, with two workshop photos.
3. **Just finished** (linen): the one thing to play with. Choose a piece by name and its photo comes forward in an arched frame, the disc behind it takes the piece's paint colour, and the price, size and Add to cart follow. Without script each name is a plain link to the piece's page.
4. **In the shop** (rose): the five categories as large photographs with a coloured tag under each; each opens its own page.
5. **About the shop** (linen): who, where, a photo, and Kentucky with Bowling Green marked.
6. **See new pieces first** (duck egg): a strip of pieces drifting past, and the mailing-list sign-up.
7. **Visit the shop** (ink): the name, address, phone, email, Instagram, hours, delivery and returns.

Motion is kept to: the name rising on arrival while the colour sheet fills in, each chapter's parts arriving once, the picker's crossfade, the drifting strip, and hover and press on every control. All of it stops for reduced motion, and nothing is hidden without script.

## Invented, as in the first version

Everything listed in `../README.md` (prices, sizes, descriptions, address, hours, phone, email, Instagram, delivery and returns), plus here: "35 pieces this week" and the category "from" prices (both read off the sample's own lists), the lines "Old furniture comes in tired…", "Every piece of furniture is the only one", "New pieces come out of the workshop every week, and fresh flowers are made up in the shop", and the sign-up wording.

## Pictures

The same Pexels stand-in photographs as the first version, read from `../assets/img/` (credits in `../README.md` and `../docs/photo-credits.json`). The Kentucky outline is drawn from the public-domain US Census state boundary (via the PublicaMundi `us-states.json` file), simplified to 75 points.

## Working on it

- Edit `tools/page.html`, `site.css` and `page.js`; run `python -P 2/tools/build.py` to write `index.html` (it fills in each picture's sizes and alt text, and each piece's price, size and description, from `../tools/*.out.json`).
- Look at it: `node 2/tools/serve-site.mjs` prints a local address.
- Check it: `node 2/tools/check.mjs chrome` and `node 2/tools/check.mjs webkit` (picker, cart, category link, no script, reduced motion; pictures in `2/shots/`).
