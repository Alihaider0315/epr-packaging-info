# EPR Packaging Info — free Shopify app

Show your EPR (extended producer responsibility) registration numbers and
packaging sorting information on every product page: France IDU, Germany
LUCID, WEEE, Spain/Italy/battery EPR, Triman / Info-tri style sorting
instructions as plain text, and packaging materials. **Free and unlimited
products** — no product caps, no paid tier.

## Why this exists

Selling into France, Germany and other EU countries brings EPR duties:
France requires an IDU (identifiant unique) and Triman / Info-tri sorting
information, Germany requires LUCID registration (no minimum-volume
threshold), electronics need WEEE numbers, and packaging rules keep
expanding (PPWR). Checked 2026-12-16: dedicated EPR/Triman display apps
are tiny (0–1 reviews), paid-only ($4.99–$6.99/mo) or free only up to
20 products / 3 passports, and Shopify has no native EPR display feature.
This app does the display job with no caps: unlimited products, free
forever.

## What it does

- **Default details page** — enter your EPR numbers and default sorting
  information once.
- **Apply defaults to products** — writes the defaults onto up to 1,000
  products per run as standard product metafields (namespace `epr`).
  Fill-empty mode by default, so per-product overrides survive; optional
  overwrite mode.
- **Products page** — search products, see Complete / Partial / Missing
  status, and edit per-product overrides including packaging materials.
  Clearing a field removes it from the storefront.
- **Theme app block** — add "EPR Packaging Info" to the product template
  in the theme editor. Renders from the metafields (no server call, so
  it works even if the app server is down), hides empty fields, renders
  nothing when a product has no details, and has merchant styling
  options plus an optional country-aware mode (French shoppers see the
  France IDU, German shoppers the LUCID number, others see all).
- **Home coverage stats** — complete / partial / missing counts.

Scopes are minimal: `read_products` (list/search products and their EPR
status) and `write_products` (save EPR metafields). No order or customer
data is touched. GDPR compliance webhooks (`customers/data_request`,
`customers/redact`, `shop/redact`) are wired; the app stores only the
merchant's own default details, erased on `shop/redact`.

## Honest caveat

This app **displays** the numbers and sorting text you enter. It does
**not** register you with any authority or eco-organism, does not file
anything, and is **not legal advice**. You must hold real registrations
for the countries and categories you sell, provide sorting information
in the right language(s), and check the official Triman logo usage
rules yourself — this app deliberately shows plain text, not the logo.

## Setup

1. Install the app and open **Default details**; fill in your EPR
   numbers and default sorting information; save.
2. Click **Apply defaults to products**.
3. Open **Products** and fix anything partial/missing; add packaging
   materials per product where needed.
4. In the theme editor, add the **EPR Packaging Info** block to the
   product template and style it.

## Development

Remix + Polaris + Prisma (Postgres), Shopify API 2026-04. See HOSTING.md.

---

## Built by Ali Haider

Senior Full Stack Developer & WordPress expert from Karachi — founder of [Digitrix](https://digitrix.net) and [ToolsVato](https://toolsvato.com). 48+ live projects (24 WordPress/Shopify + 24 JavaScript/MERN), 7 free Shopify apps.

Hire me / see the full portfolio: [alihaiderdev.netlify.app](https://alihaiderdev.netlify.app/?utm_source=github&utm_medium=referral)
