# Open Home Foundation store theme

Need-to-knows for anyone (person or AI agent) changing this theme or the store data it reads. Read this before
editing. It covers the quirks that aren't obvious from the code; the code comments at the top of each `ohf-*` file
explain how that file works.

The live store is https://store.openhomefoundation.org. This repository is public: don't commit secrets, admin
links, customer data or internal plans to it.

## How changes reach the store

- The theme is Shopify's Dawn, restyled ("redesign 2026"). New work lives in files named `ohf-*` (sections,
  snippets, assets). Dawn files are still used in places (product cards, cart drawer, facets).
- The **`redesign-2026` branch is the live theme.** It is connected to the store through Shopify's GitHub
  integration, so **merging a PR into `redesign-2026` changes the live store within a minute or two.** Work on a
  feature branch and open a PR into `redesign-2026`.
- Test on a temporary dev theme first (`shopify theme dev`), never on the live theme. A dev theme can be previewed
  on the real domain with `?preview_theme_id=<id>`, which is the only way to test market switching (the local
  `127.0.0.1` proxy doesn't keep the chosen country).
- Edits made in the theme editor are committed back to the branch by `shopify[bot]` ("Update from Shopify for
  theme …"). Pull before branching so you don't overwrite them.
- Files outside Shopify's theme folders (`tools/`, this file, `README.md`) are ignored by the sync.

### The GitHub sync sometimes skips files

Shopify's sync has silently skipped files on merge several times: template/settings JSON, `layout/theme.liquid`,
and plain assets. It's most likely when two PRs are merged a minute or so apart (the later one may not sync at all).

- Merge PRs one at a time, a few minutes apart.
- After each merge, pull the changed files from the live theme into a scratch folder
  (`shopify theme pull --theme <live theme id> --only <file> …`) and diff them against the branch.
- If a file didn't sync, pushing it with `shopify theme push --only … --nodelete --allow-live` fixes it, but
  Shopify then commits its whole copy back to GitHub. Push every file the merge changed, then check the bot commit
  didn't revert anything. Only push to the live theme with the store owner's go-ahead.
- Keep the layout free of dependencies on brand-new files where you can: if `theme.liquid` syncs but a new snippet
  it renders doesn't, every page shows a "Could not find snippet" error. (That's why the product-pair 404 script
  is inline in `layout/theme.liquid`.)

## Markets, catalogs and stock

| Market | Countries | Catalog |
|---|---|---|
| EU market | EU countries, UK, Switzerland, Norway, Liechtenstein | EU market |
| NO market | Norway | EU market (shared) |
| US market (handle `united-states`) | US, Canada, Australia, New Zealand | US market |

- **A product exists in a market only if it's in that market's catalog.** Outside it, its page is a 404 and it's
  missing from collections, search and rails. `products_count` on a collection is per market.
- Shopify picks the market from the visitor's location on the same domain (there are no `/en-us` subfolders), or
  from the region switcher.
- **Stock is counted per market:** the US market only counts the US warehouse's stock, the EU market the EU
  warehouse's. A product in both catalogs with stock in only one warehouse shows as **Sold out** in the other
  market, at the same address. This is how the No Cloud Calendar 2027 and the Foundations collection are shown
  (sold out) in the US.
- US prices are converted automatically from the base price unless the US price list has a fixed price for that
  product.

### Stock locations

| Location | Role |
|---|---|
| OGO PLN | EU warehouse (a fulfilment-app location, so it may not appear in every location list) |
| Warehance - Nitro Logistics | US warehouse |
| CZ-PLN | Not used for stock (0 everywhere); only the General shipping profile ships from it |

### Shipping profiles

Settings › Shipping and delivery. A product can only be bought where its shipping profile has a rate for the
buyer's country, whatever its catalog says.

| Profile | Ships to | Use for |
|---|---|---|
| **Europe** | EU countries, UK, Switzerland, Liechtenstein, Norway | Products sold from the EU warehouse |
| **US** | US, Canada, Australia, New Zealand (ships from the US warehouse) | Products sold from the US warehouse |
| **General** (Shopify's default) | Every zone, but its only rate is a deliberately unusable blocker | Nothing: a product left here can't be bought anywhere |

Rates and carriers change; check the admin for current ones.

### Products created by the warehouse systems

New products arriving from the warehouse (WMS) integration have landed in the **General** shipping profile and in
**no market catalog**, so they're invisible and unbuyable until someone fixes both (see below).

## How to: put a product on sale in a market

Admin labels move as Shopify updates its admin; the steps stay the same.

1. **Product status: Active.** Draft products don't show anywhere, previews included.
2. **Sales channel: Online Store.** Product page › Publishing.
3. **Market catalog:** add it to the market's catalog: the product page's Publishing / Markets card (Manage), or
   Settings › Markets › the market › its catalog's products. EU market covers the NO market too (shared catalog).
4. **Shipping profile:** move it out of General into **Europe** or **US** (Settings › Shipping and delivery › the
   profile › Add products).
5. **Stock** at that market's warehouse location, with "Continue selling when out of stock" off (as on every product
   here).
6. **Price:** check it in the market's currency. Fixed prices go in the market's price list; otherwise it's converted.
7. **Collections:** add it to the right collections (and the New collection if it's part of the current drop).
8. If it has a twin in the other market (`…-eu` / `…-us`), add a **Product pair** entry (see below).
9. Check it as a visitor in that market (switch region in the header) before announcing it.

### Show a product in a market where it isn't sold (as Sold out)

Do steps 1–3 for that market as well, and keep its stock at 0 in that market's warehouse. Leave the shipping
profile as it is. The page then works at the same address in both markets, showing Sold out where there's no
stock. Home page rails show sold-out products when a market has nothing else in stock to show.

### Take a product out of a market

Remove it from that market's catalog. Its page then 404s there (unless it has a Product pair entry, which sends
visitors to the twin), and it disappears from that market's collections, search and rails.

### Doing it with Claude

An agent can do all of the above through the Admin API with `shopify store execute` (see Admin API below), e.g.
`publishablePublish` with the market catalog's publication id (find it with `catalogs { nodes { title
publication { id } } }`), and `metaobjectCreate` for a Product pair entry. It needs its own sign-in with the right
permissions, and the store owner's go-ahead before anything that changes the live store.

## EU/US product pairs

Older products are **two separate products**, one per market, with different addresses: `…-eu` and `…-us` (a few
pairs have different names, e.g. `off-white-home-assistant-hoodie-eu` ↔ `off-white-home-assistant-logo-hoodie-us`).
Newer products (Foundations, the calendar) are one product in both catalogs.

Without help, a visitor switching region on a paired product lands on the home page, and a link to the other
market's version is a 404. Two pieces handle this, both reading the same admin list:

- **The list:** Content › Metaobjects › **Product pair** (`product_pair`): `name`, `eu_handle`, `us_handle` (plain
  text handles). Storefront access must stay on, or both pieces silently stop working (the store falls back to the
  behaviour above, nothing breaks).
- **Region switcher** (`snippets/ohf-region-list.liquid`): on a paired product page, each country's button returns
  to the pair's product for that country's side. The US market (`united-states`) is the US side; every other market
  is the EU side. Renaming that market's handle, or adding a market with its own catalog, needs a code change there.
- **404 page** (inline at the top of `<head>` in `layout/theme.liquid`): when a paired product address 404s, the
  visitor is sent to the other product, keeping `?query` and `#hash`, before anything is drawn. On a 404 Shopify
  gives Liquid the path `/404`, not the requested address, so the match runs in the browser against the printed
  list. A loop guard (sessionStorage) stops if neither product exists in the market.

Keeping it working:

- Add an entry for every new EU/US pair. Check that both handles exist; typos fail silently (the visitor gets a 404).
- If a product's handle changes, update its entry.
- Products sold in only one market (e.g. some EU-only tees) have no entry and still 404 in the other market.
- Two sticker packs (`sticker-pack-001`, `sticker-pack-us`) are **different products**, not a pair.
- **URL redirects** (Online Store › Navigation › URL redirects) fire only when the address 404s, so they're
  market-conditional too, but Shopify allows them in **one direction only** (a redirect can't target an address
  that is itself redirected). Prefer the Product pair list; one test redirect exists for the Black Open Homes
  T-Shirt (`-eu` → `-us`).
- **SEO:** Google crawls mostly from the US, so it sees the US versions. Canonical tags across pairs don't help
  (they'd point at pages Google gets as 404s). The real fix would be merging each pair into one product.

## Worn photos

Content › Metaobjects › **Worn photo** (`worn_photo`): photos of people wearing the merch.

- **Source = Photoshoot** entries show on the product pages of the products they list (gallery, after the product
  photos, with captions). **Source = Community** entries show only in the home page's community strip.
- **Spots** (JSON) places the product pins on a photo: `[{"x": 42, "y": 61, "products": ["<EU product id>",
  "<US product id>"], "colour": "Blue"}]`. A spot lists the same item in each market; each visitor sees the one
  their market sells. `colour` (optional) picks that colour's image and variant, matched as part of the option name
  ("Blue" also finds "Light Blue").
- Each product's photoshoot worn photo is also attached as its **second product photo** (the same file, not a
  copy). The gallery skips product media that is also a worn photo, so it shows once, with its caption.
- **Draft** Worn photo entries are held back on purpose (e.g. pending consent): don't attach or show them.
- "Show second image on hover" is switched off everywhere by choice.

## Collections and the New collection

- Theme settings › OHF product cards › **New collection** names the current drop (handle `new-collection`,
  currently titled "Foundations"). Products in it get a NEW label, and the header/footer link and Shop pill point
  to it.
- **Hide it below this many products** (`ohf_new_min`): in a market with fewer of its products than this, the New collection link,
  pill and NEW labels are hidden.
- The home page rails (`sections/ohf-product-rail.liquid`) fall back to another collection (e.g. Winter warmers)
  when the main one has fewer products than the rail's threshold in the visitor's market. A rail skips sold-out
  products only while it has something in stock to show; if everything is sold out in a market, it shows them all.
- Products tagged **`hide-from-shop-all`** are left out of All products (`/collections/all`) only.
- One collection template for every collection: the pills at the top are blocks in `ohf-collection`.

## Product data the theme reads

| Field | Effect |
|---|---|
| `custom.coming_soon` (true/false) | COMING SOON label on cards |
| `custom.limited_edition` | LIMITED EDITION label on cards |
| `custom.size_guide_image` | Size guide image on the product page (else the image at the end of the description) |
| `custom.intro_heading` (collection) | Small heading in the collection page's intro band |
| `cost_breakdown.<key>` / `cost_breakdown.hide` | Per-product overrides for "Where your money goes" |
| `reviews.rating`, `reviews.rating_count` | Star ratings |

## Hidden and draft content

- **Draft products, unpublished collections and hidden pages can't render in any theme, previews included.** To
  test something before launch, publish it but leave it unlinked, with `seo.hidden` = 1.
- Only the `seo.hidden` metafield hides a page or collection from the sitemap and search engines.
  (`custom.hide_from_search` exists but does nothing.)

## Testing

- Check every visual or interaction change in a real browser before opening a PR (headless Chrome with
  puppeteer works well against a dev theme preview).
- Test both markets: switch region by submitting the theme's localization form with `country_code` (e.g. `DE` and
  `US`).
- The live domain blocks plain `curl`, and too many automated page loads trigger a Cloudflare-style bot check
  (HTTP 429, "Your connection needs to be verified") for a while. Keep automated runs small; it only affects your
  own IP address.
- Things only a real visitor can test: a first visit from a US connection (market chosen by location), and Safari
  on iPhone.

## Admin API

- `shopify store execute` works for reads and, with `--allow-mutations`, writes. Get the store owner's go-ahead
  before any change that's visible on the storefront.
- Each permission (scope) has to be granted when signing in with `shopify store auth --scopes …`. Redirects need
  `write_online_store_navigation`; metaobjects need `write_metaobject_definitions` and `write_metaobjects`.
- Market catalog membership: `publication(id) { includedProducts }`; `resourcePublicationsV2` doesn't list market
  catalogs.

## Email notifications

`tools/emails/` holds the OHF-branded Shopify notification emails. They're built locally and pasted into Settings ›
Notifications; they are never deployed from git. See `tools/emails/README.md`.
