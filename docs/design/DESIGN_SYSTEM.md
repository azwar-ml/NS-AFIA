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
| `public-site.css` | Tokens, buttons, labels, forms, inner pages, pricing, 404 and error |
| `site-chrome.css` | Header and footer |
| `home.css` | Homepage sections and the product preview |
| `account.css` | Sign-in pages |

Components include brand, header and footer, hero media, preview, screening example, status label, question list, pricing, contact, password field, code field, account view and wizard. Plan names and prices come from `plans.ts`.

Unknown addresses use `app/not-found.tsx`. A crash on a public or sign-in page shows `page-problem.tsx`; the signed-in app keeps its own screen and its earlier palette.

## Rules

- The hero stays dark in both themes, to match its graded image.
- Status and results always have words, never colour alone.
- Previews say "Illustration, not real data" and use names such as "Example company A".
- The menu button replaces the navigation below 960px. Theme choice is remembered in the browser and applied before the page appears.
- No paid plan, portfolio balance or market number is presented as live or verified.
