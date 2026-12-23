# tinkercademy.com

Astro site rebuilt from the former `tinkercademy.com` Framer site.

Programme content is now Astro-first:

1. Author each programme as Markdown under `src/content/programmes/`.
2. Resolve audience/domain/platform labels from the structured JSON taxonomies under `src/data/pages/`.
3. Render every route with Astro components and layouts.

The crawl and Framer import scripts remain in the repo as legacy migration infrastructure for other structured data and audit snapshots. They are no longer the source of truth for programme authoring.

### Markdown programme pages

Each published programme also builds to `/programmes/<slug>/index.md`, generated from the same Astro content and taxonomy labels as its HTML page. The export includes the course summary, dates, fit question, full article body, and enquiry links; embedded HTML is converted to Markdown, including tables, and links use absolute URLs. Archived programmes are excluded from both formats.

Programme HTML advertises this alternative with `rel="alternate" type="text/markdown"`, and `/llms.txt` links directly to the Markdown versions. The HTML page remains canonical. Cloudflare's `public/_headers` supplies the Markdown content type and canonical link on static responses, since build-time endpoint headers are not retained in static files. No separately authored copy or extra generation command is needed.

## Commands

- `pnpm install` installs dependencies.
- `pnpm run dev` starts the Astro dev server.
- `pnpm run build` builds the site.
- `pnpm run check` runs `astro check`.
- `pnpm test` runs the source-level tests; `pnpm run test:seo` checks a production build (`SITE_URL=https://tinkercademy.com pnpm run build` first).
- `pnpm run check:performance` opens that build in Chromium. Run `pnpm exec playwright-core install --only-shell chromium` once, or set `CHROME` to an installed Chrome executable.
- `pnpm run check:banner-overlap` fails when banner art covers hero text or buttons on any built page, across about 240 phone, foldable, tablet and desktop viewports in portrait and landscape. Pass paths such as `/courses-all/` to check only those pages.
- `pnpm run import:live` crawled the retired Framer site. It now fails closed because `tinkercademy.com` serves this Astro build; edit `src/data/pages/*.json` directly.
- `pnpm run import:framer` refreshes legacy Framer-backed structured data from `.env.local` or `.env`.

## Current design source of truth

Build and render the Astro site before drawing conclusions about its current design. The captures under `docs/screenshots/live/` and audits under `prompt-exports/` document the retired pre-rebuild Framer site; they are migration references, not current visual baselines.

The active font declarations live in `src/layouts/ContentLayout.astro`: IBM Plex Serif for headings, Rubik for body and UI, Fragment Mono for code accents, and a Lora subset used only for ampersands.

## Performance checks and field data

`scripts/check-performance.mjs` checks eight routes at 390 × 844 and 1366 × 768, both at 2× pixel density. It intercepts requests and counts the built files Chromium requests before scrolling, including HTML and scripts **before HTTP compression**. These totals differ from network transfer sizes. CI fails on a page over its budget, fonts totalling over 90 KB, a requested image above 200 KB or a partner logo above 125 KB, including lazy logos. Check which resources grew before changing a budget. Lab timings vary too much to gate CI.

On `tinkercademy.com`, `web-vitals` queues `web_vital_lcp`, `web_vital_inp` and `web_vital_cls` for the existing GA4 tag. The event parameters are `metric_value` (milliseconds for LCP and INP, unitless for CLS), `metric_rating`, `metric_id` and `page_location` without the query or fragment. `metric_id` is a random ID that `web-vitals` creates for each metric on each page view; it is not stored or reused across pages. No element text or interaction targets are sent by this code. The existing tag still controls its own collection. INP requires an interaction; switch tabs or leave the page to flush metrics.

After deployment, confirm the events in GA4 Realtime. For reports, register `metric_rating` as an event-scoped custom dimension and `metric_value` as a custom metric if needed. Split by event name, page path and device category. CLS and INP can send several events for one page view, so in a raw export keep only the latest event for each `metric_id`, then take the 75th percentile. Do not add values or average different metrics. Do not register `metric_id` as a custom dimension: it has too many distinct values for standard reports. Good thresholds: LCP ≤ 2,500 ms, INP ≤ 200 ms, CLS ≤ 0.1.

The upright Rubik files come from [Rubik 2.300](https://github.com/google/fonts/tree/main/ofl/rubik) (`Rubik[wght].ttf`, SHA-256 `1b3a7437ba2af80e465e773ed60c5036d1ba6ace492d89046dbcf18fb31e4e88`). For each `unicode-range` in `ContentLayout.astro`, run `pyftsubset 'Rubik[wght].ttf' --unicodes='<range>' --flavor=woff2 --output-file=<matching filename>` with FontTools 4.69.1 and Brotli. Add `--layout-features+=tnum` only for the Latin subset so digits line up in price tables and counters. Preserve both subsets and the OFL licence.

## Deployment

Pushes to `main` upload a Cloudflare Worker version but do not serve it. Production traffic moves when a `v*` tag is pushed; see [docs/deployment.md](./docs/deployment.md).

## Claude Code skills

A few Claude Code skills ship with this repo under `.claude/skills/`. Invoke them in Claude Code the way you invoke any other skill (the model will pick them up from the listing):

- **`deploy`** — Ship production by tagging the commit that should go live (`v*`). Triggers: "deploy", "ship it", "promote", "rollback".
- **`new-programme`** — End-to-end authoring of a new `src/content/programmes/<slug>.md` page: quizzes you for every field, handles taxonomy enum lookups, adds missing platforms to `src/data/pages/platforms.json`, and generates a hero image via [mmx](https://www.npmjs.com/package/mmx-cli). Triggers: "new programme", "add a course", "draft a programme".
- **`writing-style-review`** — Audit copy against the Tinkercademy house voice, or evolve the style guide. Triggers: "does this sound like Tinkercademy?", "review the copy".

The `new-programme` skill depends on the [`mmx`](https://www.npmjs.com/package/mmx-cli) CLI for hero-image generation (`npm install -g mmx-cli`). The MiniMax API key is in our 1Password vault — search for "MiniMax / mmx API key" and drop it in with `mmx auth` on first use.

## Data model

Legacy CRM-like mirror files live under `src/data/crm/`:

- `programmes.yml`
- `tutorials.yml`
- `audiences.yml`
- `topics.yml`
- `platforms.yml`
- `domains.yml`
- `articles.yml`
- `external-logos.yml`
- `contacts.yml`
- `locations.yml`
- `social-links.yml`
- `cta-destinations.yml`
- `forms.yml`
- `site-settings.yml`

Static page payloads and asset inventories live under `src/data/pages/`.

The imported home page payload now carries explicit landing-page fields such as hero copy, focus areas, flagship cards, and featured course ordering so the Astro front end does not have to infer those from raw Framer blocks at render time.
Static route payloads also retain extracted `blocks`, explicit `course_cards`, and normalised `sections` arrays for tutorial/detail routes so bespoke pages and course listings can render without parsing CTA labels at runtime.

## Content authoring

See [docs/cms-ready-content.md](./docs/cms-ready-content.md) for the current CMS-readiness audit and the add/edit workflow for programmes, tutorials, articles, logos, and team members.

Short version:

- Programmes live in `src/content/programmes/*.md` and are the canonical source for programme pages, programme listings, and the programme search index.
- `src/data/pages/*.json` remains the runtime source for taxonomies and other structured page data.
- `src/data/crm/*.yml` is a generated mirror for easier inspection, not a runtime source.
- Some entities are still Framer-backed (`tutorials`, `articles`, `external-logos`, `domains`, `platforms`).
- Static page payloads, navigation, contact data, and site settings still come from the crawl/import pipeline.
- Team members for `/about-us` are still repo-managed in `src/data/team.yaml`.

### Adding or editing a programme

For a guided end-to-end walkthrough (fields, taxonomy checks, hero image, commit scoping) use the **`new-programme`** Claude Code skill described above. The manual recipe below is the underlying shape for anyone editing by hand.

1. Create or update a Markdown file at `src/content/programmes/<slug>.md`.
2. Use this frontmatter shape:

```yaml
---
title: Example Programme
subtitle: Short supporting strapline
duration: 2 days
heroImage: /images/remote/example-programme.webp
audienceIds:
  - public
domainIds:
  - ai
platformIds:
  - chatgpt
cardBlurb: One-sentence listing summary.
weight: 100
homeFeaturedRank: 1
signUpLabel: Sign up now
signUpUrl: https://example.com/signup
seoTitle: Example Programme — Tinkercademy
seoDescription: Short search description.
---
```

3. Write the long-form body in Markdown. The current convention is:

```md
## Course overview

...

## Lesson outcomes

...

## Details

...
```

4. Run `pnpm run check` and `pnpm run build`.

Programme taxonomy pills and badges link into the listing filters using `/courses-all?audience=<id>&domain=<id>&platform=<id>`. Those query params are also honoured on `/courses-schools` and `/courses-professionals`.

## Notes

- `scripts/_artifacts/` is generated and ignored.
- `pnpm run import:framer` is optional and uses `FRAMER_API_KEY` plus `FRAMER_PROJECT_URL` from `.env.local` or `.env`.
- The Framer export step writes a raw snapshot to `scripts/_artifacts/framer-api/export.json` for inspection.
- Page rendering is Astro-native. The old mirror, document-renderer, and `src/generated/route-documents.js` payload are no longer part of the runtime or build path.
- `src/lib/site-media.js` maps the current live homepage brand, partner, badge, and compact course imagery used for the higher-fidelity front-page rebuild.
- `/professionals`, `/schools`, and `/individuals` are dedicated Astro routes; they are intentionally excluded from the generic `[slug].astro` renderer.
- Tutorial and static routes render from structured data through Astro components.
- Visual checks should use a local build for the proposed code and the production site only when production comparison is intentional.
