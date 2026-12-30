# The Carpenter's Daughter: sample site

A sample website for The Carpenter's Daughter, a shop in Bowling Green, Kentucky that sells vintage, painted and refinished furniture, gifts, florals, home decor and candles. Made by STOHRX. Plain HTML, CSS and JS, no libraries. Every page carries `noindex`.

## Versions

- The top folder is the main version: 42 pages (home, shop, five category pages, one page for each of the 35 pieces). Open `index.html`.
- `1/`, `2/` and `3/` are alternate versions of the site. Each lives entirely in its own folder, with its own notes, and may read the shared photographs in `assets/img/` and the shop pages, cart and piece list of the main version.
- The main version's build (`tools/build.py`) writes only the pages in the top folder and in `piece/`. It never touches `1/`, `2/` or `3/`.

## Sample content

This is a sample, not the shop's live website. The shop's name, what it sells and its town are real. Everything below is sample content, written so the pages read as a finished shop, and has to be replaced with the shop's real details before anything goes live.

- **Every photograph** (39: one for each of the 35 pieces, three category pictures and one beside About). They are free stock photos from Pexels, chosen to look like the kinds of things the shop sells. None shows the shop or its work. The list is below.
- **Every piece**: its name, price, size and description. The names and descriptions describe the stand-in photos. Furniture is marked "one of a kind" (one per cart); small things can be bought in any number up to 20.
- **How many pieces** there are of each kind (15, 4, 8, 4, 4), the "New this week" row and the "Just finished" piece on the home page (the turquoise console).
- **The line under each category** (for example "Soy wax candles in glass jars, in a few sizes, some with a wooden wick") and the "from $…" figures, which come from the made-up prices.
- **On each piece's page**: "See it first: on the floor at 123 Main Street" and "One-of-a-kind pieces are final sale" for furniture, "Returns within 14 days" for small things.
- **The mailing list**: "First look at new pieces. One short email when new furniture is finished. Nothing else."
- **The address**: 123 Main Street, Bowling Green, KY 42101. A placeholder street address; only the town is real.
- **Opening hours**: Tuesday to Friday 10 to 5, Saturday 10 to 4, closed Sunday and Monday.
- **Phone** (270) 555-0142 (a 555 number, so it cannot ring anyone), **email** hello@thecarpentersdaughterky.com and **Instagram** @thecarpentersdaughterky. They are plain text, not links. The email address and the Instagram name are placeholders.
- **Terms**: free pickup, furniture delivery $45 within 30 miles, small things shipped for $8 across the US, cards / Apple Pay / cash, returns within 14 days on small things, "Julia writes back within a day or two".
- **The About text.** Two plain paragraphs about what the shop does. No founding year, family story or reason for the name was invented.
- **The look.** Blush, linen and warm ink with Playfair Display and Jost are a proposal, not the shop's own branding.

## What is not connected

- **Checkout.** The cart adds up a subtotal, then Checkout says "This is a sample shop, so checkout is not switched on yet." No card form is shown. Tax and delivery are not calculated.
- **The note form.** It checks the name and email, then says the sample is not connected to an inbox. Nothing is sent.
- **The mailing-list box.** It checks the email, then says the sample is not connected to a mailing list. Nothing is saved.

## How it works

- **Opening.** The first time the home page is opened in a browser tab, the shop's name rises word by word on a plain blush cover. Two small picture cards arrive beside it (under it on tablets and phones) and roll through a few of the shop's pieces, one upward and one downward, ending on the two photographs of the first screen. Then the cover lifts and the cards and the name open out to their places on the page (about 3.5 seconds in all). It plays once per tab session. It is skipped for people who ask their device for less motion, without script, and when a link points part-way down the page. Scrolling, tapping or typing during it finishes it at once. If the pictures are slow to arrive, the name plays alone and the photographs arrive with the page. Which pieces roll past is set by `REEL` in `tools/build.py`.
- **Home page** (`index.html`). The name between two photographs, a picture tile for each category, one featured piece ("Just finished"), a "New this week" row, About with a photo, Visit and the note form.
- **Shop page** (`shop.html`). Five large category pictures, one after another, each with a line about the category, how many pieces it holds, a button and three of its pieces. There is no selector: pressing a picture (or the button) opens that category's page.
- **Category pages** (`furniture.html`, `gifts.html`, `florals.html`, `home-decor.html`, `candles.html`). The category's name and picture, all its pieces, sorting by Featured or price, and the other four categories at the foot.
- **Piece pages** (`piece/<name>.html`, 35 of them). The photo, name, price, Add to cart, description, size, delivery and returns, then four more pieces. Furniture can be added once ("In your cart"); small things offer "Add another".
- **From page to page.** In Chrome, Edge and Safari 18.2 or later, the picture that was pressed glides into its place on the next page. It works in Chrome when the pages are opened straight from the folder too. Older browsers and people who ask for less motion get a plain page load.
- **Cart.** The plus on a photo adds the piece; pressing it again opens the cart. The cart slides in from the right with quantities, Remove and a subtotal; each row links to its piece. It is kept in the browser (local storage), so it follows the visitor across every page and survives a reload.
- **Without script** every page still shows everything and every picture still opens its page; the cart buttons, sorting and mailing-list box are hidden because they could not work.

## Files

- Every page is written by `python -P tools/build.py` from `tools/page.html` (the home page), the shared parts (`tools/head.html`, `tools/part-top.html`, `tools/part-end.html`), `tools/pieces.out.json` and `tools/scenes.out.json`. The category lines, which pieces sit beside each category picture, the featured piece and the "New this week" row are set at the top of `tools/build.py`. Edit those, not the pages. The build also writes `data.js` (the pieces, for the cart).
- `tools/pieces.json` lists the pieces with their prices, sizes and descriptions; `tools/scenes.json` lists the four photos that are not pieces. `python -P tools/img.py` resizes the original photos (kept outside the repo, in `research/raw`) into `assets/img`.
- `styles.css`, `app.js`.
- Each grid is four cards wide (two on phones). One wide card is allowed per grid; the piece counts are chosen so every row is full on every page and in every sort order. `tools/check.mjs` fails if a grid has a hole.
- Checks (need the Playwright in the npx cache): `node tools/check.mjs chrome`, `node tools/check.mjs webkit`, `node tools/smooth.mjs chrome|webkit` (scrolling), `node tools/opening.mjs chrome|webkit` (frame times during the opening; add `shots` for pictures). `node tools/shots.mjs` and `node tools/acts.mjs` take pictures into `shots/`. They start their own small local web server (`tools/serve.mjs`) and stop it when they finish.
- The card shadow keeps its thin contact layer tucked under the card (negative spread). A full-size contact shadow made WebKit slow to scroll while anything was animating.

## Stand-in photographs

All from Pexels, free to use under the Pexels licence. Replace every one with the shop's own. The same list, with full links, is in `docs/photo-credits.json`.

| Piece | Kind | Price shown | Photographer | Source |
| --- | --- | --- | --- | --- |
| Pink writing desk and chair | Furniture | $420 | Max Vakhtbovych | https://www.pexels.com/photo/8135292/ |
| Turquoise console | Furniture | $485 | Dung Nguyễn | https://www.pexels.com/photo/17872448/ |
| White pedestal table | Furniture | $165 | Anastasiya Vragova | https://www.pexels.com/photo/7176281/ |
| Sage green nightstand | Furniture | $195 | Наталья Маркина | https://www.pexels.com/photo/9914680/ |
| White and gold cabinet | Furniture | $640 | Max Vakhtbovych | https://www.pexels.com/photo/8135247/ |
| French armchair | Furniture | $325 | Leeloo The First | https://www.pexels.com/photo/4545144/ |
| Cream nightstand | Furniture | $175 | Olga Petrova | https://www.pexels.com/photo/11344035/ |
| Whitewashed chest | Furniture | $395 | Alexander Grigorian | https://www.pexels.com/photo/17960262/ |
| Painted bench | Furniture | $360 | Dawid Kochman | https://www.pexels.com/photo/31921195/ |
| Carved white dresser | Furniture | $545 | Polina ⠀ | https://www.pexels.com/photo/5644688/ |
| Mustard armchair | Furniture | $380 | Maria Kray | https://www.pexels.com/photo/18524941/ |
| White kitchen hutch | Furniture | $520 | Rachel Claire | https://www.pexels.com/photo/8112354/ |
| Round side table | Furniture | $85 | Thirdman | https://www.pexels.com/photo/7218824/ |
| Cream cupboard | Furniture | $290 | Gilberto Olimpio | https://www.pexels.com/photo/8171932/ |
| Cream dresser | Furniture | $460 | Một Chút Mơ Tiệm ảnh | https://www.pexels.com/photo/37334296/ |
| Ribbon gift box | Gifts | $14 | Kristina Umaeva | https://www.pexels.com/photo/7410461/ |
| Winter print gift wrap | Gifts | $12 | Leeloo The First | https://www.pexels.com/photo/5802138/ |
| Wax-sealed kraft box | Gifts | $16 | Raymond Petrik | https://www.pexels.com/photo/35042085/ |
| Gift wrapping for two | Gifts | $10 | Laura Chouette | https://www.pexels.com/photo/29873585/ |
| Peony bunch | Florals | $38 | Dagmara Dombrovska | https://www.pexels.com/photo/8958715/ |
| Blue arrangement | Florals | $54 | Sóc Năng Động | https://www.pexels.com/photo/35168511/ |
| Bud vases, set of five | Florals | $32 | cottonbro studio | https://www.pexels.com/photo/4272611/ |
| Dried flower bunch | Florals | $24 | Natalia S | https://www.pexels.com/photo/16096049/ |
| Leaf wreath | Florals | $46 | Agnese Lunecka | https://www.pexels.com/photo/10311051/ |
| Dried red bouquet | Florals | $34 | Evandro Paula Alves | https://www.pexels.com/photo/30685002/ |
| Peonies in a milk can | Florals | $58 | cottonbro studio | https://www.pexels.com/photo/4499854/ |
| Garden posy | Florals | $48 | Alina Skazka | https://www.pexels.com/photo/14754054/ |
| Stoneware vases, set of three | Home decor | $64 | kaboompics | https://www.pexels.com/photo/6805522/ |
| White urns, pair | Home decor | $72 | Wolf  Art | https://www.pexels.com/photo/19193216/ |
| Ribbed white vase | Home decor | $36 | kaboompics | https://www.pexels.com/photo/4207780/ |
| Small ceramic vase | Home decor | $26 | Ionela Mat | https://www.pexels.com/photo/26634882/ |
| Jar candle with twine | Candles | $16 | ALOK DAS | https://www.pexels.com/photo/28750459/ |
| Small jar candle | Candles | $12 | Vlada Karpovich | https://www.pexels.com/photo/6755741/ |
| Wood-wick candle | Candles | $22 | Vlada Karpovich | https://www.pexels.com/photo/6755758/ |
| Candle with wooden tray | Candles | $34 | Vlada Karpovich | https://www.pexels.com/photo/6755742/ |

Photos that are not pieces:

| Used for | Photographer | Source |
| --- | --- | --- |
| Furniture category picture (white dressing table) | Kseniia Lopyreva | https://www.pexels.com/photo/4959835/ |
| Home decor category picture (ring vase) | kaboompics | https://www.pexels.com/photo/6952333/ |
| Candles category picture (wood-wick candle) | Hanna Pad | https://www.pexels.com/photo/8533393/ |
| About the shop (paint brushes) | Ivan S | https://www.pexels.com/photo/6816396/ |
