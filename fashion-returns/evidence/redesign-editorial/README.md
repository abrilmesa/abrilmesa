# Redesign · "The Analytics Edit" (editorial theme)

**Date:** 16 Dec 2026 · **Branch:** `redesign/editorial` · **Live:** https://abrilmesa-fashion-returns.vercel.app

## Goal

Make the dashboard look more polished and professional **without losing anything** built in Sessions 1–6. That includes every view, number, filter, chart, AI Explain, the "Ask your data" chat, AI suggestions, email/Trello/GitHub actions, `/agents/` and `/quality/`.

## Research → decision

| Option | Source | Verdict |
|---|---|---|
| A · Clean SaaS | [Basecoat](https://github.com/hunvreus/basecoat) (shadcn/ui in plain HTML, MIT) | Clean, but generic |
| **B · Fashion editorial** | Magazine-style type system (Instrument Serif + Inter, both OFL) | **Chosen.** It fits a fashion brand and keeps the data readable. |
| C · Pro dashboard | [Tabler](https://github.com/tabler/tabler) (MIT, ~40k★) | Dense, admin-panel look |

The mockups are in `design/redesign-options/`.

Importing a full framework (Tabler/Basecoat) would have meant rewriting `app.js`, which renders all views and SVG charts. Instead, the redesign is a **reskin**: the HTML structure, class names, IDs and JavaScript logic are unchanged, so every feature keeps working.

## What changed

- **Typography:** Instrument Serif (display: titles, KPI values) and Inter (UI). Both are self-hosted in `fonts/` with their OFL licences, because the CSP only allows `font-src 'self'`. No third-party requests were added.
- **Colour tokens:**

  | Token | Value |
  |---|---|
  | ink | `#1f1a17` |
  | paper | `#f6f1ea` |
  | surface | `#fffdf9` |
  | accent (sienna) | `#9c4a24` |
  | accent-dark | `#7a3414` |
  | rule | `#e4dbcf` |
  | focus | `#b5602f` |

  These replace the old plum palette everywhere: CSS, inline SVG colours in `app.js`, `/agents/`, `/quality/` and `404.html`.
- **Layout:**
  - An ink sidebar with ruled, numbered navigation. On mobile it becomes a top bar with horizontally scrolling tabs.
  - 52px serif KPI values, uppercase eyebrow labels and ruled filters.
  - Findings and what-if sections sit under top rules, like magazine sections.
- **Data colours:** the reason palette was re-picked and **validated** (`palette-validation.txt`, all checks PASS):

  | Reason | Colour |
  |---|---|
  | Fit | `#9c4a24` |
  | Quality | `#b8860b` |
  | Preference | `#2b6cb0` |
  | Expectations | `#5a8a1f` |
  | Unknown | `#9a948d` (neutral grey) |

  The heatmap now uses one sienna hue that gets lighter or darker with the rate (sequential).
- **Shared sub-page theme:** `theme-pages.css` styles `/agents/` and `/quality/`.

## Verification

| Check | Result |
|---|---|
| E2E (`evidence/block04-ex04/e2e-test.mjs`), local | **19/19 PASS**: routes, back/reset, reconciliation, empty/error/retry, keyboard and focus ring, no horizontal scroll at 390px |
| E2E against production after merge | see `e2e-production.txt` |
| Unit tests (`tests/*.local.mjs`) | ai-layer, ai-suggest, edge-cases, issue1 13/13, trello-uncertain: all PASS; offsetting-change is still rejected |
| Key numbers unchanged | 22.88% (1,660 / 7,256), Trousers XL 46.67% (21 / 45) |
| Console | no CSP or font errors. Locally only, `/api` returns 501 because the static server has no API routes. |
| Accessibility | visible 3px focus ring; text inks meet contrast; reason identity is never colour-only (labels + legend) |

## Screenshots

- `before/`: the previous design (production, 1440px)
- `after/`: the editorial theme (1440px)
- `mobile/`: the editorial theme at 390px

No keys, phrases, webhook URLs or personal data appear in any screenshot. All data is synthetic.

## Follow-up · favicon and share preview (PR #16)

| Item | Files / tags |
|---|---|
| Favicon | `FR.` monogram in ink and sienna: `favicon.ico` (16/32/48), `favicon-32.png`, `apple-touch-icon.png` |
| Share card | `og-image.png`, 1200×630 (copy: `share-preview.png`) |
| Tags | `description`, Open Graph and Twitter card tags on `/`, `/agents/` and `/quality/` |

All four files return 200 in production. The end-to-end test passes 19/19 in production after the deploy.
