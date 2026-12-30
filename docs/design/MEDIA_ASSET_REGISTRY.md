# Media asset registry

| Asset | Origin | Use |
| --- | --- | --- |
| apps/web/public/images/psx-research.webp | Original image generated for this repository with the built-in imagegen tool, converted to WebP | Sign-in backdrop and optional social preview. Decorative. |
| apps/web/public/videos/psx-hero-1080.mp4, psx-hero-720.mp4 | Supplied by the owner in the update pack of 2026-12-30 | Homepage hero video, desktop and phone sizes. Muted, looping, no sound track needed. |
| apps/web/public/images/psx-hero-poster.webp | Supplied by the owner in the same pack | Still shown before the hero video starts, and instead of it for reduced motion or data saving. |
| apps/web/src/app/icon.svg | Original authored SVG | Favicon and brand symbol. |
| apps/web/public/research/figures (2 SVG files) | Supplied by the owner with the research articles on 2026-12-31, for publication as NS-AFIA Research | Diagrams inside one research article. |
| Research article covers | Drawn in code from each article's category and title, in the site colours. No image files | Cards and article headers under /research. |
| Product preview | Original drawing in showcase.tsx, with made-up company names and no figures | Labelled illustration of the company list, company page, portfolio and memo views. |
| apps/web/src/styles/fonts/inter-latin.woff2 | Inter by The Inter Project Authors, SIL Open Font License 1.1 (licence file beside it) | Text on public and sign-in pages. |

The homepage shows the poster across the full hero, then starts the video by itself. Visitors can pause it, and the poster stays when playback fails. The earlier six-second loop, psx-research-motion.mp4, was removed in update phase 1. The walkthrough video, its poster and captions are not in the repository yet; they arrive in update phase 7.

Image generation brief for psx-research.webp: Wide original editorial artwork for Pakistan equity research. Show an Islamabad landmark silhouette and layered Margalla hills at blue dusk, with thin mint financial traces and an understated upward price line. Keep the left third subdued for readable foreground copy. Use dark teal-black and commercial editorial lighting. Exclude logos, text, interface borders and watermarks.
