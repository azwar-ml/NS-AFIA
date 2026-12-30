# NS-AFIA design system

NS-AFIA combines a diagonal market-line symbol and a compact wordmark. The original symbol appears in the navbar, authentication shell, footer and favicon. It uses a mint field with dark linework for contrast in dark and light layouts.

| Token | Role |
| --- | --- |
| #081412 | Dark surface and hero blend |
| #0e201b | Cards and market strip |
| #f3f7ec | Primary heading and text |
| #a3b4aa | Secondary copy on dark surfaces |
| #8ef0aa | Intelligence and positive accent |
| #19754b | Accent on light backgrounds |
| #ffaaa4 | Critical or invalid state on dark forms |

## Type, spacing and shape

Tokens live at the top of `apps/web/src/styles/public-site.css`. Use them instead of raw values.

| Token | Use |
| --- | --- |
| `--type-display`, `--type-h1`, `--type-h2`, `--type-h3` | Homepage headline, page title, section title, card title |
| `--type-lead`, `--type-body`, `--type-small`, `--type-label` | Introductions, body, supporting text, labels (12px, the minimum) |
| `--track-display`, `--track-heading`, `--track-label` | Letter spacing. Headlines never go tighter than -0.035em |
| `--space-1` to `--space-8`, `--space-section` | Spacing on a 4px grid, and the gap between page sections |
| `--radius-control`, `--radius-panel`, `--shadow-panel` | Buttons and fields, cards and panels, the product preview |

Inter is stored in `styles/fonts` and loaded by `components/public-site/font.ts` for public and sign-in pages only. It covers Latin text; Urdu will need its own font.

## Status labels

`status-label.tsx` is the only way to mark a feature. **Available**: works today. **Preview**: works, with sample or incomplete data. **Planned**: not built yet.

## Styles and components

| File | Holds |
| --- | --- |
| `public-site.css` | Tokens, buttons, labels, forms, inner pages, section motion, 404 and error |
| `site-chrome.css` | Header and footer |
| `home.css` | Hero, section frame, and the sections shared by the homepage and `/product` |
| `top-stocks.css`, `walkthrough.css`, `pricing.css`, `faq.css`, `assistant.css` | One homepage section each. Pricing and questions are also used by `/pricing` and `/faq` |
| `hero-video.css` | Hero video framing and the see-through header over the hero. Imported last |
| `account.css` | Account pages and forms |
| `components/auth/auth.css`, `components/research/*.css`, `components/app/app.css` | Sign-in pages, research pages and the signed-in app shell. Built on 2026-12-31, waiting for the owner's review |

Homepage order: hero, top 15 stocks, latest research, walkthrough video, what works today, pricing, questions, research assistant, footer. The principles, product preview, three steps and Shariah screening example are on `/product`.

| Component | Notes |
| --- | --- |
| `video-background.tsx` | Hero video. Starts by itself, muted and looping; one small pause button; still image for reduced motion or data saving |
| `top-stocks.tsx` | The 15 largest KSE-100 companies by index weight, from the result the server saved (`lib/market`). Each company links to its PSX page. Under the table: the source, the date and time it was read, and "Updated once every trading day". With no checked result it shows the names and "Prices are not available right now". No chart, because there is no price history yet |
| `walkthrough-video.tsx` | 16:9 player that loads the video on click. Hidden while `NEXT_PUBLIC_WALKTHROUGH_VIDEO_URL` is empty (`site-config.ts`) |
| `pricing.tsx`, `plans.ts` | Billing switch, plan cards, feature comparison. One highlighted plan, set by `highlight` in `plans.ts` |
| `faq-list.tsx`, `faq-structured-data.tsx` | One answer open at a time; arrow keys, Home and End move between questions. Search-engine data is on `/faq` only |
| `assistant-preview.tsx` | Four example questions with answers written by hand. No link, no input: the assistant is not built |
| `reveal.tsx` | Fades a `data-reveal` section in once. Does nothing without JavaScript or with reduced motion |

Others: brand, header and footer, preview, screening example, status label, contact, password field, code field, account view and wizard.

Unknown addresses use `app/not-found.tsx`. A crash on a public or sign-in page shows `page-problem.tsx`; the signed-in app keeps its own screen and its earlier palette.

## Rules

- The hero stays dark in both themes, to match its graded image.
- The header is dark in both themes: see-through over the homepage hero, dark and blurred after scrolling, dark on inner pages.
- Status and results always have words, never colour alone.
- NS-AFIA covers the whole PSX. Shariah screening is one service among others, and the brand uses no religious wording.
- Previews say "Illustration, not real data" and use names such as "Example company A". The stock table shows real PSX numbers with their source and date. Real and invented numbers never share a table.
- Never write "Live". PSX is read once per trading day, and the page says so.
- Links to PSX open in a new tab and use words only, never the PSX logo.
- The menu button replaces the navigation below 960px. Theme choice is remembered in the browser and applied before the page appears.
- No paid plan or portfolio balance is presented as real, and no market number appears without its source and date.
- Motion is one short fade and rise per section, once.
