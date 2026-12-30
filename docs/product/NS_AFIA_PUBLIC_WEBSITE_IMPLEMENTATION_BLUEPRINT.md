# NS-AFIA public website: implementation blueprint

**Status:** proposal of 27 December 2026, kept as a design reference. Parts are built since then: status and next steps are only in the [build plan](../BUILD_PLAN.md). Two things changed on 31 December 2026: the owner confirms his PSX licence covers automatic collection and public display, so section 7 no longer blocks PSX prices on public pages; and prices are read once per trading day and never called "Live".
**Date:** 27 December 2026. Prices and terms were checked on this date and will change.

**How sure we are about each fact:**

| Label | Meaning |
| --- | --- |
| (official) | Read on the provider's own page, mostly through a tool that summarises pages. Re-read the page before paying or signing. |
| (secondary) | From a search result or third party |
| (unconfirmed) | We could not verify it |
| (estimate) | Our own calculation or judgement |

Prices are in US dollars, before tax, unless shown otherwise. Statements about the current site come from reading the code, not from running it.

**Contents:** [1 Recommendation](#1-executive-recommendation) · [2 Review](#2-review-of-the-current-website) · [3 Sitemap](#3-final-public-sitemap) · [4 Design and components](#4-design-and-component-architecture) · [5 Video](#5-video-sourcing-and-production-plan) · [6 Visual assets](#6-visual-asset-plan) · [7 PSX data](#7-psx-market-data) · [8 Chatbot](#8-public-chatbot) · [9 Tools](#9-tools-and-service-inventory) · [10 Infrastructure](#10-infrastructure-requirements) · [11 Costs](#11-three-cost-scenarios) · [12 Roadmap](#12-implementation-roadmap) · [13 Risks](#13-risks-licensing-and-security) · [14 Decisions](#14-decisions-needed-from-the-owner) · [15 Sources](#15-sources)

---

## 1. Executive recommendation

Keep the existing site and improve it. The routing, visual identity, contact form and account screens are a good base, so a rebuild would waste working code.

1. **Fix five blockers first** (section 2.1). The most serious are API keys on GitHub, an AI memo feature that cannot work, and an unsupported version of Next.js.
2. **Do not show PSX numbers yet.** PSX requires a licence to display its data commercially, even when delayed. Ask PSX, Capital Stake and Mettis Global for quotes now, because the wait is outside our control.
3. **Build the chatbot before the market section.** It does not depend on a licence. Make it a small module in the existing NestJS API, with no agent framework.
4. **Replace the hero with real footage.** Free Faisal Mosque clips exist on Pexels. The current image is AI-generated.
5. **Record the walkthrough last**, from the real app. AI reports, the Knowledge Assistant and subscriptions cannot be shown today because they are broken or not built.
6. **Plan payments around Safepay**, after written confirmation that it accepts this kind of product. The usual international options are not available to us (section 9.5).

**Expected cost before market data, tax and legal advice:** about $28 a month for a minimum launch, or about $180 a month for a professional one. Section 11 has the full breakdown.

---

## 2. Review of the current website

### 2.1 Blockers to clear first

| # | Problem | Evidence | Fix |
| --- | --- | --- | --- |
| B1 | Real Gemini and NewsAPI keys are in a tracked file and already on GitHub | `.env.example` | Replace both keys at the providers, then blank the file. Editing the file alone does not remove them from Git history. |
| B2 | AI memos cannot be generated. Google shut down `gemini-1.5-flash` on 29 September 2025 (official). On any error the app returns an invented memo, with a footer that credits Gemini. | `apps/api/src/modules/market/intelligence.service.ts:123`, `:280` | Move to a supported model, and show an honest "unavailable" message on failure. |
| B3 | Next.js 14.2.35 is unsupported (official). Version 15 gets security fixes only until 31 January 2027. | `apps/web/node_modules/next` | Upgrade to 16 before the redesign, so new work is not done twice. |
| B4 | Stored prices can be read without signing in | `/stocks/kmi-30`, `/stocks/all/paginated`, `/stocks/:symbol` in `stocks.controller.ts` | Require sign-in until display rights are settled. Ask PSX whether signed-in display needs a licence too. |
| B5 | The admin "index sync" downloads files from the PSX data portal by program. PSX's portal terms restrict robots, copying and redistribution. | `data-engine.service.ts:93-154` | Stop using it until PSX gives written permission. |

One more launch dependency: sign-up, email codes and the contact form need `AUTH_V2_ENABLED` and a database migration that project records say has not been applied to the existing database.

### 2.2 What already works

- 19 public pages, most of them driven by one content file, plus six account-entry pages.
- A contact form that saves inquiries, with consent, a spam trap and rate limiting.
- Accessibility basics: skip link, focus outlines, reduced-motion CSS and a user-started hero video.
- Page titles, canonical links, sitemap and robots rules, which switch on when `NEXT_PUBLIC_SITE_URL` is set.
- Honest labels: planned features are marked planned, and no market numbers are invented.

### 2.3 Gaps

| Area | Finding | Action |
| --- | --- | --- |
| Hero | The still is AI-generated. The video is a 6-second, 1152×768 loop made from it. | Use real, licensed footage |
| Market strip | Four boxes all say "No verified live feed", directly under the hero | Replace with a trust strip until data is licensed |
| Product proof | The homepage preview uses hand-drawn chart lines, not the app | Replace with real screenshots |
| Pricing | Table headings read "Capability 1, 2, 3". Annual price is simply 12 times monthly. | Build a proper comparison table |
| Navigation | "Portfolio" sends visitors to a sign-in page, and there is no portfolio feature | Replace with "Demo" |
| Terminal FAQ | Claims 60-second live sync and trained ML models. Neither exists. | Correct before any recording |
| Dashboard | A 7.2 "Strong" score and the risk radar are fixed numbers. The DCF result is the same for every stock. | Remove, or label clearly, before recording |
| Fonts | Inter is named in the CSS but never loaded | Load it with `next/font` |
| Errors | Public pages share an error screen titled "Terminal Connection Lost". There is no custom 404. | Add public versions |
| Search | No structured data | Add Organization and Breadcrumb markup |
| Legal | Privacy, terms and risk pages are marked as drafts | Professional review |
| Tests | There are no web tests | Add browser tests for the main journeys |

### 2.4 Your 15 proposed sections, simplified

| Proposed | Recommendation |
| --- | --- |
| 1 Hero | Keep, with real footage |
| 2 Live overview, 3 Top stocks, 10 Supported markets | Merge into one "Market today" section, hidden until licensed |
| 4 Introduction, 5 Features | Merge on the homepage. Full detail stays on `/features`. |
| 6 Screenshots, 8 Walkthrough | Merge into "See it working". Full video lives on `/demo`. |
| 7 Overview video | Keep, directly after the introduction |
| 9 Technology | Short diagram on the homepage. Separate "today" from "planned". |
| 11 Education | Move to `/learn`, with three links on the homepage. It also feeds the chatbot. |
| 12 FAQ | Show five on the homepage and the rest on `/faq` |
| 13 Chatbot | Floating button on public pages |
| 14 Pricing | Short teaser on the homepage |
| 15 Contact, docs, legal | Keep in the footer and on their own pages |

**Missing from the plan:** a "how we handle data" page, a methodology page for Shariah screening, a status label for every feature, visitor consent choices, and a process for correcting published content.

---

## 3. Final public sitemap

| URL | Status | Purpose |
| --- | --- | --- |
| `/` | Redesign | Homepage |
| `/product`, `/features` | Improve | Overview, then the full list with Available / Preview / Planned labels |
| `/technology` | Improve | How it works today, and the neuro-symbolic direction |
| `/solutions` and its 4 audience pages | Keep | Investors, analysts, institutions, researchers |
| `/markets` | Improve later | Licensed market overview. Coverage explanation until then. |
| `/demo` | Improve | Walkthrough video, chapters, screenshots |
| `/pricing` | Improve | Plans and comparison |
| `/learn`, `/learn/[slug]` | **New** | Education articles |
| `/methodology/shariah-screening` | **New** | Formulas, thresholds, missing-data rules |
| `/data-sources` | **New** | Sources, delays and limitations |
| `/resources`, `/faq`, `/about`, `/contact` | Keep | Support and company |
| `/privacy`, `/terms`, `/risk-disclosure` | Legal review | Final wording |

**Navigation:** Product · Solutions · Markets · Technology · Learn · Pricing · Demo, then Sign in and Get started.

### Public or subscriber-only

| Public | Signed-in or paid |
| --- | --- |
| Product, pricing and learning content | Company research and price history |
| Licensed market summary | Full stock lists, subject to licence |
| Screening method explained | Screening results per company |
| Chatbot for product and general concepts | Company analysis, valuations and AI memos |

### Homepage order

1. **Hero:** headline, two buttons, real footage.
2. **Trust strip:** "Research, not trading", "Sources shown", "Missing evidence is never a pass". The market section replaces it once licensed.
3. **What NS-AFIA is:** three short points and the overview video.
4. **See it working:** real screenshots with tabs, and a link to the walkthrough.
5. **Capabilities:** six cards with status labels.
6. **How it works:** evidence → rules → explanation, with planned parts marked.
7. **Shariah screening:** the clearest working differentiator today.
8. **Learn:** three articles.
9. **Pricing teaser**, then **FAQ**, then a final call to action.

---

## 4. Design and component architecture

### 4.1 Visual system

Keep the dark green and mint identity in `apps/web/src/styles/public-site.css`.

- Keep the existing `--site-*` colour tokens. Add spacing, type-size and shadow tokens rather than repeating raw values.
- Split the compressed `public-site.css` into one file per area as each area is redesigned.
- Load Inter through `next/font`. The headline's very tight letter spacing should be rechecked with the real font.
- Never use colour alone for gains and losses. Add a sign and an arrow.
- Use motion only for the hero and small transitions. CSS and the installed `framer-motion` are enough.

### 4.2 Components

All paths are under `apps/web/src/components/public-site/`.

| Component | Action |
| --- | --- |
| `chrome.tsx`, `brand.tsx`, `contact.tsx` | Keep. Update navigation. |
| `video-background.tsx` | Extend: several formats, mobile version, delayed autoplay |
| `showcase.tsx` | Replace drawn charts with real screenshots |
| `pricing.tsx` | Rebuild the comparison table |
| `content.ts` | Split into one file per page group as content grows |
| `status-label.tsx` | New: Available / Preview / Planned |
| `video-player.tsx` | New: poster, captions, chapters, transcript link |
| `market-overview.tsx` | New: hidden behind a setting until licensed |
| `faq-list.tsx` | New: shared by the homepage and `/faq` |
| `assistant/` | New: chatbot button, panel and messages |

### 4.3 Getting data

| Content | Method |
| --- | --- |
| Marketing pages | Static, built ahead of time |
| Market overview | Server-rendered from our API, then cached briefly |
| Chatbot | Loaded only when the visitor opens it |
| Contact | Existing form and endpoint |

The root layout asks the API for the visitor's session on every page, including marketing pages. Move that provider to the areas that need it, so public pages work without waiting for the API.

### 4.4 New API endpoints

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `GET /public/market/overview` | Anonymous, off until licensed | Index, movers, most active, source and time |
| `POST /public/assistant/messages` | Anonymous, limited | Ask the chatbot |
| `POST /public/assistant/feedback` | Anonymous, limited | Helpful / not helpful |
| `POST /public/inquiries` | Exists | Contact form |

### 4.5 Quality targets

| Area | Target |
| --- | --- |
| Speed | Google "good" Core Web Vitals at the 75th percentile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 |
| Accessibility | WCAG 2.2 AA, checked by keyboard, screen reader and an automated scan |
| Mobile | Tested at 360, 390, 768, 1024 and 1440 px, with no sideways scrolling |
| Search | Unique title and description, sharing image per page, sitemap, structured data |
| Resilience | Public pages still load when the API is down |

---

## 5. Video sourcing and production plan

### 5.1 Hero video

**Recommendation:** start with a free Pexels clip. Buy a Storyblocks or Adobe Stock clip only if the free ones do not grade well to our palette.

| Source | Price | Licence points | Verdict |
| --- | --- | --- | --- |
| [Pexels](https://www.pexels.com/license/) | Free | Commercial use, no credit needed. No resale unaltered, no trademark use. Releases not addressed on the page. (official) | **First choice** |
| [Pixabay](https://pixabay.com/service/license-summary/) | Free | Commercial use, no credit needed. Releases not guaranteed. (official) | Good second source |
| [Mixkit](https://mixkit.co/terms/) | Free | Some clips are non-commercial (secondary). Check each clip. | Little Pakistan footage |
| [Coverr](https://coverr.co/license) | Free, or $5–$89/month | No resale. Some clips fall under other terms. (official) | No useful Pakistan footage found |
| [Envato](https://elements.envato.com/llm-info) | From $16.50/month billed yearly, $39 monthly (official) | Registered per project. Completed work stays covered. (partly secondary) | Good value for many assets |
| [Storyblocks](https://www.storyblocks.com/pricing) | Small Business $480/year (official) | The cheaper Individual licence covers one person only (official) | **Best Pakistan range. Buy Small Business.** |
| [Adobe Stock](https://stock.adobe.com/plans) | $29.99/month for up to 1 video, $89.99 for up to 6 (official) | "Editorial" clips cannot be used for promotion without consent (official) | Best for one or two clips |
| [Artgrid](https://artgrid.io/pricing) | From $24.92/month (official) | Published work stays licensed (secondary) | Pakistan range unconfirmed |
| [Pond5](https://photutorial.com/pond5-vs-shutterstock/) | About $59–$149 per clip (secondary) | Terms vary by clip (unconfirmed) | One-off clips |

**Clips to shortlist** (pages were opened, footage quality still needs a human look):

| Clip | Details | Use |
| --- | --- | --- |
| [Pexels: drone, Faisal Mosque](https://www.pexels.com/video/drone-footage-of-faisal-mosque-7455619/) | 1920×1080, 52 s | Desktop hero |
| [Pexels: aerial, Faisal Mosque](https://www.pexels.com/video/aerial-view-of-faisal-mosque-in-islamabad-32583800/) | 2160×3840 vertical, 43 s | Mobile hero |
| [Pixabay: mosque and traffic](https://pixabay.com/videos/faisal-mosque-islamabad-pakistan-45527/) | 1920×1080, 19 s | Backup |
| [Storyblocks: mosque at sunset](https://www.storyblocks.com/video/stock/majestic-faisal-mosque-a-famous-architectural-landmark-of-islamabad-viewed-from-above-at-sunset-354953617) | 4K, 17 s | Paid upgrade. Confirm it is not editorial-only. |
| [Storyblocks: Karachi downtown](https://www.storyblocks.com/video/stock/aerail-view-on-downtown-of-karachi-sindh-pakistan-high-modern-skyscrappers-and-street-traffic-in-center-of-karachi-348926830) | 4K, 23 s | Overview video |

**What to avoid**

- **Trading-screen footage** that shows readable prices or another company's product.
- **AI-generated landmarks** presented as real places. Use AI only for abstract visuals.
- **Our own drone shoot**, for now. News reports describe flight bans during 2026, and we could not confirm the current rules. Use a licensed operator with written permission if this is ever needed.
- **Identifiable worshippers.** We found no clear rule on commercial use of the mosque's image, so use respectful exterior shots and take local advice.

**Record for every asset:** source link, creator, licence copy, download date and where it is used. Add this to `docs/design/MEDIA_ASSET_REGISTRY.md`.

### 5.2 Hero video on the web

| Item | Recommendation (estimate unless linked) |
| --- | --- |
| Length and size | 10–20 s loop, 1920×1080, 24–30 fps, no audio |
| Formats | AV1 first, H.264 MP4 as fallback ([MDN](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Video_codecs)) |
| File size | 2–4 MB on desktop, under 1.5 MB on mobile |
| Poster | WebP or AVIF, loaded first, so the page never waits for video |
| Loading | Start after the page is usable and the hero is visible ([web.dev](https://web.dev/learn/performance/video-performance)) |
| Reduced motion or data saver | Poster only, with the play button still available |
| Pause | Always visible. Required for auto-playing motion longer than 5 s ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)). |

Starting commands, not yet tested on our clip. Adjust `-crf` to reach the size target.

```bash
ffmpeg -i in.mp4 -t 15 -an -vf "scale=1920:-2,fps=25" -c:v libsvtav1 -crf 35 -preset 6 -pix_fmt yuv420p -movflags +faststart hero-av1.mp4
ffmpeg -i in.mp4 -t 15 -an -vf "scale=1920:-2,fps=25" -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart hero-h264.mp4
```

### 5.3 Product overview video (60–90 seconds)

This is a promotional film. Label future features "Planned" on screen as well as in the narration.

| Time | Message | Picture |
| --- | --- | --- |
| 0–10 s | PSX research is scattered and hard to verify | Karachi and Islamabad footage |
| 10–20 s | NS-AFIA brings research and evidence together | Logo, then the real app |
| 20–45 s | What it does today: explore companies, screen for Shariah criteria, see missing evidence | Real screen recordings |
| 45–60 s | Why it is different: rules you can inspect, and gaps it admits | Simple animated diagram |
| 60–75 s | Where it is going: neuro-symbolic research | Diagram marked "Planned" |
| 75–90 s | Research, not advice. Create an account. | Logo and web address |

**Workflow**

1. Write the script and check every claim against the app.
2. Draw a storyboard with one frame per sentence.
3. Record a rough voice track and time the pictures to it.
4. Record the screens and build the motion graphics.
5. Edit, then add the final voice, music and captions.
6. Get a factual review and a legal review.
7. Export, and publish with a transcript.

### 5.4 Application walkthrough (4–8 minutes)

Record a person using the real app with test accounts. Split it into chapters so one changed screen does not mean re-recording everything.

| Chapter | Can we record it today? | Needed first |
| --- | --- | --- |
| Registration and login | After setup | Enable account features, apply the migration, configure email |
| Onboarding | After setup | Fix: email-code sign-in sends finished users back to onboarding |
| Dashboard | Partly | Remove or label the fixed score, radar and DCF |
| Market exploration | Partly | Real prices in a public video need PSX's permission |
| Stock research | Partly | Same permission |
| Shariah screening | Yes, with sourced data | Show company names on result cards, which are missing now |
| AI reports | **No** | Fix the model and remove invented memos |
| Knowledge Assistant | **No** | Not built |
| Subscription features | **No** | Not built |

If the licence is delayed, record with clearly fictional companies and an on-screen "Demonstration data" label.

**Recording checklist:** record at 1440p or 4K so zooms stay sharp, use a clean browser profile, hide personal details, enlarge the cursor, zoom to the area being discussed, and say aloud what is happening on screen.

### 5.5 Production tools

| Job | Recommended | Alternatives |
| --- | --- | --- |
| Editing | [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve): free, or $295 once for Studio (official) | Premiere Pro, about $22.99/month (secondary) |
| Motion graphics | Resolve's built-in tools, or [Remotion](https://www.remotion.dev/docs/license/pricing.md): free for companies of up to 3 people (official) | After Effects, US price unconfirmed |
| Screen recording | [OBS](https://obsproject.com/): free (official) | [FocuSee](https://focusee.ai/pricing.htm) adds automatic zoom, $49.99/year (official). [Camtasia](https://www.techsmith.com/store/camtasia) Essentials, $179.88/year (official). |
| Social versions | [Adobe Express](https://www.adobe.com/express/pricing), $9.99/month (official) | Resolve |
| Voice | [ElevenLabs](https://elevenlabs.io/pricing) Starter, $6/month with commercial use (official). The free plan is non-commercial. | Human voice, about $300 for 1–2 minutes (secondary) |
| Music | [Pixabay](https://pixabay.com/service/terms/): free (official) | Epidemic Sound Pro, about $16.99/month (secondary) |
| Captions | Automatic draft, then corrected by hand | [Descript](https://www.descript.com/pricing), from $16/month billed yearly (official) |

**Not recommended**

- **CapCut:** its [terms](https://www.capcut.com/clause/terms-of-service) take a broad, permanent licence over uploaded content, and many built-in assets are not for commercial use (official).
- **Screen Studio:** macOS only (official).
- **YouTube Audio Library** for our own website: Google's page does not clearly allow it.
- **AI presenters, generated app screens or testimonials.** They would mislead visitors.

### 5.6 Hosting and export

Worked example: 10 minutes stored and 5,000 minutes watched per month, at 5 Mbps.

| Host | Monthly cost | Notes |
| --- | --- | --- |
| [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) | $0, inside the free allowance (official) | We prepare each file size ourselves |
| [Mux](https://www.mux.com/pricing) | About $0.03 or less (official) | Adapts to slow connections, automatic captions. **Recommended.** |
| [Bunny Stream](https://bunny.net/pricing/stream/) | About $1 (official "from" rates) | Asia rate may be higher |
| [Vimeo Creator](https://vimeo.com/blog/post/update-on-vimeo-plans) | $9 (official) | Simple dashboard |
| [Cloudflare Stream](https://developers.cloudflare.com/stream/pricing/) | $10 (official) | Predictable pricing |
| YouTube | No hosting fee (general knowledge) | Good for reach. Adds YouTube branding and tracking to our pages. |

**Export:** 1080p H.264 MP4, about 8 Mbps for the master, AAC audio, loudness around −14 LUFS, WebVTT captions and a transcript. [Captions are required](https://www.w3.org/WAI/media/av/planning/) at WCAG level A, and audio description at AA. Narration that describes the screen reduces the need for a separate described version.

---

## 6. Visual asset plan

| Asset | Free | Paid | AI | Recommendation |
| --- | --- | --- | --- | --- |
| Screenshots | Capture from the app with Playwright | — | Never | Automate, so they can be refreshed after UI changes |
| Product frames | Our own CSS browser frame | Mockup packs | — | CSS frame |
| Icons | [Lucide](https://lucide.dev/license), already installed | — | — | Keep Lucide only |
| Illustrations | [unDraw](https://undraw.co/license), free commercial use (official) | Commissioned set | Abstract only | Use sparingly |
| Textures | [ambientCG](https://docs.ambientcg.com/license/), public domain (official) | Envato | Firefly | CSS gradients first |
| Architecture diagrams | Mermaid, Excalidraw or draw.io for drafts | [Figma](https://www.figma.com/pricing/), $16/month per full seat (official) | — | Final version as accessible SVG |
| Charts | Installed `recharts` and `lightweight-charts` | — | Never | Real or clearly labelled data only |
| Logo | Existing SVG mark | Designer refinement | Avoid | Export a small brand kit. Search trademarks before launch. |

Apple device frames are limited to App Store marketing, so do not use them. The existing AI-generated hero image can remain as an abstract backdrop only if its caption says it is an illustration.

---

## 7. PSX market data

### 7.1 What the rules say

- PSX's [data portal](https://dps.psx.com.pk/) says "any dissemination, transmission, sale, and commercial use of Market Data feed (on a live or delayed basis)" is prohibited without a PSX licence (official).
- The portal's terms also restrict copying, robots and redistribution. The [main site terms](https://psx.com.pk/psx/terms-of-use) prohibit public display without written permission (official).
- **Conclusion:** scraping is not an option, and neither is copying numbers from another website. Unofficial packages such as `psx-data-reader` do not come with any rights to the data.

Open these pages in a browser and save a dated copy before relying on the exact wording.

### 7.2 Providers

| Provider | Data | Published price | Public display | Verdict |
| --- | --- | --- | --- | --- |
| [PSX direct](https://www.psx.com.pk/psx/product-and-services/data-services-vending) | Real-time, end-of-day, historical, announcements (official) | None found | By licence. Contact `marketdatarequest@psx.com.pk`. | **Ask first** |
| [Capital Stake](https://www.capitalstake.com/data-solutions) | Real-time, delayed, end-of-day. API and CSV. (official) | None found | PSX lists it as able to redistribute (official) | **Ask for a quote** |
| [Mettis Global](https://mettisglobal.news/MGAPIs) | Real-time. API. (official) | None found | PSX lists it as able to redistribute (official) | **Ask for a quote** |
| [Deutsche Börse](https://www.mds.deutsche-boerse.com/mds-en/real-time-data/Pakistan-Stock-Exchange-PSX--2882600) | Real-time, delayed | Delayed distribution: €663/month market + €178/month indices (official) | Yes, for international customers | Useful price reference. We may not be eligible or required to use it. |
| [Twelve Data](https://twelvedata.com/exchanges/xkar) | End-of-day shares (official) | Not checked | Needs an extra redistribution add-on (official) | Possible, with PSX consent |
| [EODHD](https://eodhd.com/exchange/KAR) | 597 PSX tickers (official) | $19.99 personal plan (secondary) | Personal plans may not display data (official) | Only with written terms |
| [TradingView widgets](https://www.tradingview.com/widget-docs/markets/asia-pacific/) | PSX is not in the widget market list (official) | — | — | Do not plan on it |
| Investing.com | Shows KSE-100 (secondary) | — | Needs written permission (secondary) | Not usable |
| Marketstack, Financial Modeling Prep, Trading Economics | PSX coverage unconfirmed | Varies | Unconfirmed | Not a first choice |
| LSEG, Bloomberg, ICE, FactSet | Coverage and price unconfirmed | — | — | Too heavy for this stage |

Authentication and history depth must come from each vendor. The public pages did not state them clearly.

### 7.3 Recommended approach

1. **First choice:** a delayed feed from Capital Stake or Mettis Global, with PSX's written approval for anonymous website display.
2. **Fallback:** licensed end-of-day data, labelled with its date. This also needs permission.
3. **Until then:** show no PSX figures. `/markets` explains coverage and says market data is awaiting licensing.

**Email to PSX and the vendors:**

- Which licence covers anonymous display on a commercial website, for delayed and end-of-day data?
- What are the fees, minimum term, reporting and audit duties?
- Are movers, most-active lists and charts covered as derived data?
- May the data be stored, shown as history, shown to signed-in users, used in AI features, and shown in marketing videos?
- How may we use the names PSX, KSE-100 and KMI-30, and what credit is required?
- For vendors: can you show written proof that you may sublicense this use?

### 7.4 Backend design

```
Licensed provider → scheduled fetch → validation → PostgreSQL snapshot → cached API → website
                                          └─ rejected: keep last good data, raise an alert
```

| Step | Design |
| --- | --- |
| Fetch | One adapter per provider in a new `public-market` API module. `@nestjs/schedule` is already installed. Run only during market hours, at the interval the licence allows. |
| Validate | Known symbols, positive prices, volume not negative, no future times, no duplicates, sensible change against the previous close |
| Store | A snapshot table with value, currency, source, provider time, received time and delay |
| Movers | Change % = (last − previous close) ÷ previous close × 100. Leave out shares with a missing or zero previous close, no trades today, or an unadjusted corporate action. Agree a minimum volume. |
| Cache | Short in-memory cache, or Redis with several servers. The existing cache module is not used by anything today, and its Redis setup needs testing. |
| Display | Always show source, time and delay. States: open, closed, stale, unavailable. |
| Failure | Show the last good data with its time. After an agreed limit, show "unavailable". Never fill gaps with sample data. |

---

## 8. Public chatbot

### 8.1 Recommendation

Build a small module in the existing NestJS API. Use one AI provider behind a simple interface, PostgreSQL with pgvector for search, and no agent framework.

| Option | Assessment |
| --- | --- |
| **Our own module** | **Recommended.** Full control over refusals, sources and shared knowledge. |
| Vercel AI SDK | Optional helper (Apache-2.0). Not needed for one endpoint. |
| LangChain, LlamaIndex | Free, but more complexity than this needs |
| [Chatbase](https://www.chatbase.com/pricing) | From $32/month billed yearly (official). Fast to start, less control, separate knowledge base. |
| [Intercom Fin](https://fin.ai/pricing) | $0.99 per outcome (official). Aimed at support teams. |

### 8.2 Model choice

| Model | Price per 1M tokens, input / output (official) | 1,000 answers | 10,000 | 50,000 |
| --- | --- | --- | --- | --- |
| OpenAI `gpt-6-luna` | $0.10 / $0.50 | $0.43 | $4.25 | $21.25 |
| Anthropic `claude-haiku-5-5` | $0.10 / $0.50 | $0.43 | $4.25 | $21.25 |
| Google `gemini-3.1-flash-lite` | $0.25 / $1.50 | $1.15 | $11.50 | $57.50 |

Monthly estimates assume 2,500 input and 350 output tokens per answer. Hidden "thinking" tokens cost extra, so set reasoning low and measure. All three providers list Pakistan as supported (official).

**Recommendation:** start with `gpt-6-luna`, because the same account also provides cheap embeddings. Test `claude-haiku-5-5` on the same questions and keep the better one. Price will not decide it.

**Avoid Gemini for this chatbot** until its [terms](https://aistudio.google.com/docs/terms) are reviewed. They describe professional rather than consumer use, exclude apps likely to be used by under-18s, and allow free-tier content to be reviewed by people (official).

### 8.3 How an answer is produced

1. Check the bot test, rate limits and message length.
2. Detect requests for personal advice or buy/sell calls. Return a fixed, polite refusal.
3. Search the approved knowledge by meaning and by keyword, then combine the results.
4. If the evidence is weak, say "I don't have a reliable answer" and offer the contact page.
5. Ask the model for an answer with the IDs of the passages it used.
6. Reject the answer if it cites passages that were not supplied.
7. Show the answer with links to its sources.

Check the whole answer before showing it. Word-by-word display would expose unchecked text.

### 8.4 Design details

| Topic | Decision |
| --- | --- |
| Knowledge | Approved product pages, pricing, FAQ, `/learn` articles and the screening methodology. Each entry has an owner, review date and version. |
| Sharing with the app | One knowledge store, with each entry marked `public` or `member`. The server applies the filter, never the prompt. |
| Embeddings | OpenAI `text-embedding-3-small`, $0.02 per 1M tokens (official). Embedding a small knowledge base costs well under a dollar. Test Urdu before promising it. |
| Search | pgvector exact search plus PostgreSQL text search. A few hundred passages need no vector index and no reranker. |
| Database change | Docker currently uses `postgres:16-alpine`, which does not include pgvector. Prisma 5 needs raw SQL for vector columns. |
| History | Last few turns only, under a random session ID. Delete after 30 days (proposed). |
| Caching | Cache answers to common first questions. Clear when knowledge changes. |
| Limits (starting values) | 500 characters per question, 10 per minute per address, 20 per day per session, and a daily spending cap with an off switch |
| Bot protection | [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/plans/), free (official), checked on the server |
| Security | No tools, no account data, no secrets in the prompt. Output shown as plain, cleaned text. Follow the [OWASP LLM Top 10](https://raw.githubusercontent.com/GenAI-Security-Project/GenAI-LLM-Top10/main/README.md). |
| Privacy | Tell visitors that chats are stored and ask them not to enter personal details |

Many mobile users can share one internet address, so do not rely on address limits alone. The API must also be set up to read the real visitor address behind a proxy, which it does not do today.

### 8.5 When it must not answer

There is no universal confidence score. Build a test set of 200–300 questions covering normal, off-topic, near-miss, advice-seeking and attack questions. Tune the cut-off on one part and measure on the rest. Repeat whenever the model or knowledge changes.

It must decline personal advice, price predictions, live prices, company-specific ratings and anything without a source. It should point to the subscription for analysis features only once those features exist.

---

## 9. Tools and service inventory

**Have** = in the repository · **Set up** = needs configuration · **Buy** · **Build**

### 9.1 Frontend

| Item | Status |
| --- | --- |
| Next.js, React, Tailwind | Have. Upgrade to Next.js 16, which also affects React, linting, middleware and page parameters. |
| Animation, icons, charts | Have |
| Video player | Build around the native player, or add Mux's open-source player |
| Browser and accessibility tests | Build, with Playwright and axe |
| Unused packages (such as `zustand`, `zod`, `react-hook-form`) | Remove or adopt. Your approval needed. |

### 9.2 Backend and AI

| Item | Status |
| --- | --- |
| NestJS API, accounts, contact endpoint | Have. Set up for production. |
| Rate limiting | Partly have. Today it covers only some account and contact routes. |
| Market data module | Build, after licensing |
| Chatbot and knowledge modules | Build |
| pgvector | Set up |
| AI and embedding account | Buy, pay as you go |
| Reranking | Not needed at launch |
| Subscriptions and access limits | Build. A tier field exists, but nothing enforces paid access. |

### 9.3 Media

| Item | Status |
| --- | --- |
| Hero footage | Free, or buy |
| Video hosting | Set up Mux or R2 |
| Image hosting | Have, through Next.js |
| Compression | Have. FFmpeg is installed on this computer. |
| Recording and editing | OBS and DaVinci Resolve, free |

### 9.4 Operations

| Item | Recommendation | Status |
| --- | --- | --- |
| Website hosting | Vercel Pro. The free plan is [non-commercial only](https://vercel.com/legal/terms) (official). | Buy |
| API hosting | Render, Singapore | Buy |
| Database | Supabase Pro or Neon, Singapore | Buy |
| Redis | Upstash | Postpone until there is more than one API server |
| DNS, SSL, firewall | Cloudflare Free | Set up |
| Email | Resend | Set up. Code support exists. |
| Analytics | Cloudflare Web Analytics (free), or Plausible from $9 | Set up |
| Error tracking | Sentry | Set up |
| Uptime | UptimeRobot. The free plan allows commercial use (official). | Set up |

### 9.5 Payments

| Option | Finding |
| --- | --- |
| **[Safepay](https://getsafepay.pk/pricing)** | Recurring payments. Local cards 2.9% + Rs 30, wallets 1.5%, Raast 1% (official). Get written confirmation that it accepts financial research software. |
| Stripe | Pakistan is [not listed](https://stripe.com/global) (official) |
| Paddle | [Prohibits](https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle) investment advice and regulated financial products (official) |
| Lemon Squeezy | Closed to new users and [shutting down on 31 March 2027](https://www.lemonsqueezy.com/pricing) (official) |
| JazzCash, Easypaisa, PayFast | Recurring support and fees unconfirmed |

---

## 10. Infrastructure requirements

```
Visitor → Cloudflare (DNS, SSL, firewall) ─┬─ www → Vercel (Next.js)
                                           └─ api → Render (NestJS) → PostgreSQL + pgvector
                                                                    → AI provider, email, market data
Videos → Mux or R2
```

- **Addresses:** use `www` and `api` under the same domain, so sign-in cookies work. The current redirect for signed-out visitors runs only when both hostnames match, so it needs changing.
- **Region:** put the API and database together in Singapore. Compare with Mumbai from a real Pakistani connection before committing.
- **Environments:** separate local, staging and production databases and keys.
- **Backups:** daily, with a tested restore before launch.
- **Database changes:** a reviewed release step. The Docker setup does not run them today.
- **Secrets:** kept in the hosting provider, never in the repository. Add automatic secret scanning.
- **Monitoring:** website, API, data freshness, chatbot spending and failed emails.

---

## 11. Three cost scenarios

These are planning estimates built from the prices above.

### 11.1 Monthly

| Item | Minimum | Professional | Premium |
| --- | --- | --- | --- |
| Website (Vercel) | $20 | $20 | $60 |
| API (Render) | $7 | $25 | $195 |
| Database | $0 (Neon Free) | $25 (Supabase Pro) | $125 |
| Redis (Upstash) | $0 | $10 | $20 |
| Cloudflare and storage | $0 | $25 | $251.67 |
| Analytics | $0 | $9 | $19 |
| Errors and uptime | $0 | $39 | $130 |
| Email (Resend) | $0 | $20 | $90 |
| Domain, averaged (secondary) | $0.93 | $0.93 | $0.93 |
| Chatbot | $0.43 (1,000 answers) | $4.25 (10,000) | $21.25 (50,000) |
| **Total** | **$28.36** | **$178.18** | **$912.85** |
| Licensed market data | Not included | Quote needed | Quote needed |

- **Minimum:** the free database keeps only 6 hours of history, so schedule our own backups.
- **Market data:** the only published figure we found is €841 a month, for international customers. The local price may be very different.
- **.pk or .com.pk domain:** Rs 2,100 a year, billed for two years (official).

### 11.2 One-time and yearly

| Item | Minimum | Professional | Premium |
| --- | --- | --- | --- |
| Footage | $0 (Pexels) | $480 (Storyblocks, 1 year) | $609.99 (Storyblocks and one month of Adobe Stock unlimited) |
| Recording tool | $0 (OBS) | $49.99 (FocuSee, 1 year) | $179.88 (Camtasia, 1 year) |
| Voice | $6 (ElevenLabs, 1 month) | $44 (ElevenLabs, 2 months) | $300–$950 (human, secondary) |
| Overview video | Made ourselves | $1,000–$5,000 (freelancer, secondary) | $5,000–$15,000 (studio, secondary) |
| **Total** | **$6** | **$1,573.99–$5,573.99** | **$6,089.87–$16,739.87** |

**Not included:** legal review, taxes, currency charges, payment fees and staff time. Outsourced video prices come mostly from international vendors, so get local quotes.

### 11.3 What can wait

Until after launch: Redis, paid Cloudflare, paid error tracking, premium footage, the studio video, a reranker, Urdu support and payments (while pricing stays "early access").

---

## 12. Implementation roadmap

I changed your order in two places. A preparation stage comes first, and the chatbot moves ahead of market data because it does not need a licence.

**About effort:** "Build time" is an estimate of Claude Code's own working time, including checks. It leaves out your reviews, recording and editing by people, and waiting for outside companies. We have no basis for estimating those yet.

| Stage | Depends on | Complexity | Build time |
| --- | --- | --- | --- |
| 0 Preparation | Your approval | Medium | 45–90 min |
| 1 Audit and visual system | 0 | Low | 20–40 min |
| 2 Assets and video planning | Can run alongside 1 | Low | 15–30 min |
| 3 Homepage and pages | 1, hero clip from 2 | Medium | 60–90 min |
| 4 Chatbot | 0, approved content | High | 90–150 min |
| 5 Showcase and videos | 0, 3, account setup | Medium | 30–60 min, plus production |
| 6 PSX market data | **Signed licence** | High | 60–120 min |
| 7 Pricing, SEO, analytics | 3 | Medium | 30–60 min |
| 8 Testing and launch | All launch items | High | 60–120 min |

### Stage 0: Preparation
- **Tasks:** replace the exposed keys, fix or switch off AI memos, upgrade Next.js, protect the stored-price endpoints, pause index sync, email PSX and the vendors, contact Safepay and a lawyer.
- **Deliverables:** a safe, supported base, and licence requests sent.
- **Services:** GitHub, Google AI Studio, NewsAPI.
- **Accept when:** old keys no longer work, no invented memo can appear, builds and existing tests pass, and anonymous requests for prices are refused.

### Stage 1: Audit and visual system
- **Tasks:** capture the current pages at five widths, agree the tokens and type, load Inter, create status labels, fix the 404 and error pages.
- **Deliverables:** updated design system and base components.
- **Services:** none.
- **Accept when:** dark and light themes pass contrast checks and existing pages still work.

### Stage 2: Assets and video planning
- **Tasks:** choose and license the hero clip, write both scripts, draw storyboards, list screenshots, start the asset register.
- **Deliverables:** compressed hero files, approved scripts, licence records.
- **Services:** Pexels, or Storyblocks or Adobe Stock.
- **Accept when:** every asset has a saved licence, and every claim in the scripts has been checked against the app.

### Stage 3: Homepage and pages
- **Tasks:** build the homepage order in section 3, update navigation, add `/learn`, `/methodology/shariah-screening` and `/data-sources`.
- **Deliverables:** finished responsive pages.
- **Services:** none.
- **Accept when:** no planned feature looks available, pages work with the API off, and the speed and accessibility targets pass in testing.

### Stage 4: Chatbot
- **Tasks:** write the knowledge entries, add pgvector, build search, answers, limits and the chat panel, create the test set.
- **Deliverables:** working chatbot, test report, off switch.
- **Services:** AI provider, Turnstile, a pgvector database.
- **Accept when:** it meets the error limits you agree, refuses all advice questions in the test set, never shows member content, and stops at the spending cap.

### Stage 5: Showcase and videos
- **Tasks:** fix the screens listed in 5.4, record, edit, caption, publish, replace the drawn previews.
- **Deliverables:** overview video, chaptered walkthrough, transcripts, screenshots.
- **Services:** Mux or R2, ElevenLabs or a voice artist.
- **Accept when:** everything shown exists in the app, captions are corrected by hand, and any demonstration data is labelled.

### Stage 6: PSX market data
- **Tasks:** build the provider adapter, validation, storage, endpoint and market section.
- **Deliverables:** homepage and `/markets` data, alerts, attribution.
- **Services:** licensed provider.
- **Accept when:** written permission is on file, sample values match the provider, and tests cover closed, stale, failed and missing data.

### Stage 7: Pricing, SEO and analytics
- **Tasks:** build the plan comparison, final copy, structured data, sharing images, analytics and sign-up measurement.
- **Deliverables:** launch-ready content and a simple conversion report.
- **Services:** analytics, Google Search Console.
- **Accept when:** each plan lists only features that exist or are marked planned, and analytics matches the privacy notice.

### Stage 8: Testing and launch
- **Tasks:** browser, accessibility, speed, security and backup-restore tests, staging, then production.
- **Deliverables:** live site, monitoring, rollback steps.
- **Services:** hosting, domain, email, monitoring.
- **Accept when:** sign-up, email and contact work in production, a restore has been tested, legal pages are approved and alerts reach you.

**The site can launch without Stage 6.** If the licence takes longer, the market section stays hidden.

---

## 13. Risks, licensing and security

| Risk | Level | Response |
| --- | --- | --- |
| Showing PSX data without a licence | High | No figures until written permission |
| SECP rules on advisers and research analysts | High | Get legal advice before publishing ratings, valuations or recommendations. SECP pages could not be opened directly, so our reading is secondary. |
| Exposed API keys | High | Replace now |
| Marketing features that do not exist | High | Status labels and script checks |
| Shariah claims based on the wrong standard | High | The source for the current 33%, 5% and 25% limits is not documented. Have a qualified adviser confirm the standard before advertising it. |
| Chatbot gives advice or wrong information | High | Approved sources, refusals, testing, off switch |
| Payment provider refuses the product | Medium | Written confirmation before building billing |
| Footage licence problems | Medium | Keep proof. Avoid editorial-only clips. |
| Chatbot abuse or high bills | Medium | Limits, Turnstile, spending cap |
| Personal data in chats and inquiries | Medium | Short retention, clear notice, restricted access. The status of Pakistan's data protection law needs legal confirmation. |
| Slow pages on mobile data | Medium | Poster first, small mobile video, speed limits in testing |

---

## 14. Decisions needed from the owner

| # | Question | Recommendation |
| --- | --- | --- |
| 1 | Approve Stage 0? | Yes, before any design work |
| 2 | May we contact PSX, Capital Stake and Mettis Global, and who signs? | Yes, now |
| 3 | Launch without market data if the licence is late? | Yes |
| 4 | Which budget? | Minimum for launch, moving to Professional as visitors grow |
| 5 | Free or paid hero footage? | Pexels first |
| 6 | Make the overview video ourselves or hire someone? | Make version one ourselves |
| 7 | Voice: human or AI? English, Urdu or both? | English first, with captions |
| 8 | Which AI provider for the chatbot? | OpenAI, tested against Anthropic |
| 9 | How long should chats be kept? | 30 days |
| 10 | Are Rs 1,999 and Rs 5,999 the real prices, and which finished features does each include? | Keep "early access" until paid features exist |
| 11 | Which Shariah standard do we follow, and who approves it? | Name both publicly |
| 12 | Who reviews the legal pages and SECP position? | A Pakistani securities lawyer |
| 13 | What is the domain, and which company name appears legally? | Register the .com and .com.pk |
| 14 | Who writes and approves `/learn` and chatbot content? | One named owner |

---

## 15. Sources

All checked on 27 December 2026. Labels in the text show which claims came from official pages.

**Footage and design:** [Pexels licence](https://www.pexels.com/license/) · [Pixabay licence](https://pixabay.com/service/license-summary/) · [Pixabay terms](https://pixabay.com/service/terms/) · [Mixkit terms](https://mixkit.co/terms/) · [Mixkit restricted clips (secondary)](https://licenseorg.com/guide/video/mixkit) · [Coverr licence](https://coverr.co/license) · [Coverr pricing](https://coverr.co/pricing) · [Envato](https://elements.envato.com/llm-info) · [Envato licence help](https://help.elements.envato.com/hc/en-us/articles/360000628966-Envato-Elements-License) · [Storyblocks pricing](https://www.storyblocks.com/pricing) · [Storyblocks Individual licence](https://www.storyblocks.com/license/individual-license) · [Adobe Stock plans](https://stock.adobe.com/plans) · [Adobe Stock terms](https://stock.adobe.com/license-terms) · [Artgrid](https://artgrid.io/pricing) · [Pond5 prices (secondary)](https://photutorial.com/pond5-vs-shutterstock/) · [Lucide](https://lucide.dev/license) · [unDraw](https://undraw.co/license) · [ambientCG](https://docs.ambientcg.com/license/) · [Figma](https://www.figma.com/pricing/) · [Apple marketing rules](https://developer.apple.com/app-store/marketing/guidelines/)

**Drone reports (secondary):** [Dawn, February 2026](https://www.dawn.com/news/1976350) · [Dawn, Punjab](https://www.dawn.com/news/2047752) · [DroneXL](https://dronexl.co/2026/12/12/pakistan-drone-bill-section-188a-prison-unauthorized-flights/)

**Production:** [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve) · [Premiere Pro](https://adobe.com/products/premiere/plans) · [Adobe Express](https://www.adobe.com/express/pricing) · [Remotion](https://www.remotion.dev/docs/license/pricing.md) · [CapCut terms](https://www.capcut.com/clause/terms-of-service) · [CapCut materials licence](https://www.capcut.com/clause/material-license-agreement?lang=en) · [OBS](https://obsproject.com/) · [FocuSee](https://focusee.ai/pricing.htm) · [Camtasia](https://www.techsmith.com/store/camtasia) · [Screen Studio](https://screen.studio) · [Descript](https://www.descript.com/pricing) · [ElevenLabs pricing](https://elevenlabs.io/pricing) · [ElevenLabs terms](https://elevenlabs.io/terms-of-use) · [Voice rates (secondary)](https://www.tamararyanvo.com/explainers) · [Voice rates, corporate (secondary)](https://www.voicecrafters.com/?p=140657) · [YouTube Audio Library](https://support.google.com/youtube/answer/3376882?hl=en) · [Epidemic Sound](https://www.epidemicsound.com/our-plans/pro-plan/) · [Freelance video prices (secondary)](https://www.yumyumvideos.com/blog/how-much-does-an-explainer-video-cost/) · [Studio video prices (secondary)](https://shootsta.com/explainer-video-pricing)

**Video hosting and standards:** [Mux](https://www.mux.com/pricing) · [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) · [Cloudflare Stream](https://developers.cloudflare.com/stream/pricing/) · [Bunny](https://bunny.net/pricing/stream/) · [Vimeo](https://vimeo.com/blog/post/update-on-vimeo-plans) · [YouTube encoding](https://support.google.com/youtube/answer/1722171) · [web.dev video](https://web.dev/learn/performance/video-performance) · [MDN codecs](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Video_codecs) · [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) · [W3C media planning](https://www.w3.org/WAI/media/av/planning/)

**Market data:** [PSX data portal](https://dps.psx.com.pk/) · [PSX data vending](https://www.psx.com.pk/psx/product-and-services/data-services-vending) · [PSX terms](https://psx.com.pk/psx/terms-of-use) · [Capital Stake](https://www.capitalstake.com/data-solutions) · [Mettis Global](https://mettisglobal.news/MGAPIs) · [Deutsche Börse PSX](https://www.mds.deutsche-boerse.com/mds-en/real-time-data/Pakistan-Stock-Exchange-PSX--2882600) · [Deutsche Börse price list 16.1](https://www.mds.deutsche-boerse.com/resource/blob/5353328/480628e5e12c9126a6a67030377d2a6e/data/MDDA_Price_List_16_1.pdf) · [Twelve Data coverage](https://twelvedata.com/exchanges/xkar) · [Twelve Data terms](https://twelvedata.com/terms) · [EODHD coverage](https://eodhd.com/exchange/KAR) · [EODHD terms](https://eodhd.com/financial-apis/terms-conditions) · [TradingView widgets](https://www.tradingview.com/widget-docs/markets/asia-pacific/) · [Investing.com](https://uk.investing.com/indices/karachi-100) · [Marketstack](https://marketstack.com/pricing) · [Trading Economics terms](https://tradingeconomics.com/terms.aspx) · [psx-data-reader](https://github.com/MuhammadAmir5670/psx-data-reader)

**AI:** [OpenAI pricing](https://developers.openai.com/api/docs/pricing) · [OpenAI countries](https://developers.openai.com/api/docs/supported-countries) · [OpenAI embeddings](https://developers.openai.com/api/docs/guides/embeddings) · [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) · [Anthropic countries](https://www.anthropic.com/supported-countries) · [Gemini pricing](https://aistudio.google.com/docs/pricing) · [Gemini changelog, 1.5 shutdown](https://ai.google.dev/gemini-api/docs/changelog) · [Gemini regions](https://aistudio.google.com/docs/available-regions) · [Gemini terms](https://aistudio.google.com/docs/terms) · [pgvector](https://github.com/pgvector/pgvector) · [Prisma unsupported types](https://www.prisma.io/docs/orm/prisma-schema/data-model/unsupported-database-features) · [OWASP LLM Top 10](https://raw.githubusercontent.com/GenAI-Security-Project/GenAI-LLM-Top10/main/README.md) · [Turnstile](https://developers.cloudflare.com/turnstile/plans/) · [Chatbase](https://www.chatbase.com/pricing) · [Intercom Fin](https://fin.ai/pricing)

**Hosting and operations:** [Next.js support policy](https://nextjs.org/support-policy) · [Vercel pricing](https://vercel.com/pricing) · [Vercel terms](https://vercel.com/legal/terms) · [Render](https://render.com/pricing) · [Railway](https://railway.com/pricing) · [Neon](https://neon.com/pricing) · [Supabase](https://supabase.com/pricing) · [Upstash](https://upstash.com/pricing/redis) · [Cloudflare plans](https://www.cloudflare.com/plans/network-cdn/) · [PKNIC](https://pknic.net.pk/) · [.com cost (secondary)](https://www.openprovider.com/blog/com-price-increase-domain-resellers) · [Plausible](https://plausible.io/) · [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/) · [Sentry](https://sentry.io/pricing/) · [UptimeRobot](https://uptimerobot.com/pricing/) · [Resend](https://resend.com/pricing)

**Payments and regulation:** [Safepay](https://getsafepay.pk/pricing) · [Stripe countries](https://stripe.com/global) · [Paddle restrictions](https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle) · [Lemon Squeezy](https://www.lemonsqueezy.com/pricing) · [SECP advisers (page blocked, secondary)](https://www.secp.gov.pk/licensing/capital-markets/securities-advisors-and-futures-advisor/) · [SECP regulations (page blocked, secondary)](https://www.secp.gov.pk/laws/regulations/) · [Data Governance Policy, June 2026 (secondary)](https://moitt.gov.pk/SiteImage/Policies/Data%20Governance%20Policy%20June%202026.pdf)
