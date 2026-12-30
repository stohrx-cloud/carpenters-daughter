# The Carpenter's Daughter, /1: the minimal build

A second, separate sample for The Carpenter's Daughter (Julia, Bowling Green, Kentucky), made on 30 December 2026. The sample in the folder above is the soft blush look in the style of the My Back Shed site. This one is the professional build: plain, neutral and less decorative, with the same shop behind it. Plain HTML, CSS and JS, 42 pages, open `index.html`. Not published. Every page carries `noindex`.

## The look

- One ground (#f2f2f0, a neutral stone), one ink (#1a1917), two tone steps (#e6e5e2, #d9d8d4) for photo backgrounds and panels, and one dark band (the mailing list). No brand colour: Julia has not sent one, so nothing was invented.
- One typeface, Hanken Grotesk, from Google Fonts. Square corners, flat buttons, no shadows except on the cart and the toast, which float.
- Home page: the left half reads, the right half is a photograph that stays in place and changes with the part of the page being read (the hero dresser, each category as you point at it, the featured piece). Phones get each photo in place instead.

## Pages

- `index.html`: headline and actions beside the fixed photo; the shop as a list of five categories; "Just finished" (the turquoise console) with its measurements; "New this week"; **Will it fit?**; About with delivery and payment; the address in large rows; the mailing list.
- `shop.html`: five large category pictures that open their pages, then "Getting it home".
- `furniture.html`, `florals.html`, `home-decor.html`, `candles.html`, `gifts.html`: category photo, all pieces, sort by price; furniture also has the width slider.
- `piece/<name>.html` (35): the photo, price, Add to cart, description, measurements, delivery and returns, four more pieces.
- The cart is a drawer on every page, kept in the browser under its own name (`tcd1-cart`), so it does not mix with the blush sample's cart. Checkout only says the sample is not switched on.

## Will it fit?

Every furniture piece has width, depth and height. On the home page a slider sets the wall space you have and the table keeps only the furniture that fits (narrowest first). The furniture page has the same slider over its grid. Without script the full table and grid show.

## Motion

- Opening, once per visit and only when the home page is the first page opened: the photograph opens upward in one move while the words arrive. No cover over the page, so the title can be read straight away. Off for reduced motion.
- Sections arrive in parts as they come into view. Photos ease in slightly when they change. Cards zoom their photo a little on hover.
- Page to page (Chrome, Edge, Safari 18.2+): the pressed photo glides into place on the next page.

## Shared with the first sample

- The photographs are read from `../assets/img`, and the pieces from `../tools/pieces.out.json` and `../tools/scenes.out.json`, so the two samples always show the same pieces at the same prices. Publishing this one means publishing the whole folder, or copying those photos in.
- Everything invented for the first sample is invented here too (prices, sizes, descriptions, address, hours, phone, email, delivery and returns terms). The full list and the photo credits are in `../README.md`. New in this build: "We hold a piece for seven days" and "carried in and placed" (shop page).

## Building and checking

- Edit `tools/build.py` (all page markup lives there), `styles.css` or `app.js`, then `python -P 1/tools/build.py`.
- `node 1/tools/test.mjs` (Chrome) or `node 1/tools/test.mjs webkit`: cart, totals, filter, sorting, piece pages, glide, every link and image, console errors.
- `node 1/tools/shots.mjs`: pictures into `1/shots/` (phone and desktop pages, cart, opening).
