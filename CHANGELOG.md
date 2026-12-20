# Changelog

Notable changes for Joshternet visitors, publishers, and operators. Internal
engineering notes stay in git history; this file is for people reading the repo.

## Unreleased

### Changed

- **Wrangler 4.175.0:** All Workers packages now pin Wrangler `^4.175.0`
  (was `^4.132.0`).
- **Josh Withers site family expanded:** `joshwithers.photos` joins his Network
  card now, and the rest of his first-party domains from joshwithers.au
  (including pending sites like Undersheet) are listed so they combine
  automatically when each adds a joshfile and is discovered.
- **Pending site-family destinations allowed:** Family config may list
  destinations that are not network participants yet; sync skips them until
  they join instead of failing validation.
- **Joshternet button GIFs:** The membership embed now shows the official
  animated faces from `/assets/buttons/` instead of inline SVG. The hub footer
  uses the local undeclared GIF for Joshternet’s own face. The embed script
  revalidates so member sites pick up face changes without waiting a day.
  Privacy notes that the visitor’s browser loads that GIF from joshternet.org.

### Fixed

- **Cloudflare injected scripts get a CSP nonce:** Hub HTML now gets a per-request nonce on the CSP header so Cloudflare can run its injected script without unsafe-inline.
- **Primary nav right edge:** Wide header links now line up with the section
  submenu on the shared right gutter.
- **Cloudflare injected scripts get a CSP nonce:** Hub HTML now gets a
  per-request nonce on the CSP header so Cloudflare can run its injected
  script without `'unsafe-inline'`.
- **Cloudflare Web Analytics unblocked:** Hub CSP again allows
  `static.cloudflareinsights.com` and `cloudflareinsights.com`, and privacy
  documents Cloudflare Web Analytics alongside Umami.
- **IndexNow no longer fetches production sitemap:** The IndexNow workflow
  builds `_site/sitemap.xml` from the deployed commit and submits from that
  file, so CI is not blocked when the edge returns HTTP 403 on
  `/sitemap.xml`. Production is still used to verify the IndexNow key.
- **Development CSP allows loopback button GIFs:** Local preview `img-src`
  includes both `http://127.0.0.1:4000` and `http://localhost:4000` so the
  membership embed can load hub artwork when the page host and `SITE_ORIGIN`
  disagree on loopback naming.
- **Reading logs stay out of What's New:** Posts under `/reading/` (book club
  sittings and similar) no longer appear in the activity feed.
- **Notebook hubs are not Showcase projects:** Personal blog indexes like
  `/notebook/` stay out of Showcase the same way `/blog/` and `/notes/` do.
- **Slashpages, wiki, and blog-host posts are not projects:** `/slashpages/`
  and `/wiki/` stay out of Showcase, and root permalinks on `blog.*` hosts
  are treated as posts rather than named studio products.
- **Substack icon links to the publication:** A Network card's Substack icon
  now opens the Substack page instead of its RSS feed.
- **Button images folder allowed:** The site test no longer fails when
  `assets/buttons` exists. It still blocks the retired button PNG files.
- **No screenshot attempts for PDFs:** Work screenshots skip `.pdf` links such
  as sheet music. Headless Chromium downloads PDFs instead of rendering them,
  so every attempt failed and the same items stayed pending on every sync.

- **Unreadable robots.txt no longer allows a crawl:** `nlp:sync` read a
  robots.txt it could not fetch (timeout, 401, 403, 429, 5xx) as an empty file,
  which allows every path, so a site the network sync had backed off from was
  still crawled. The crawl now defers that origin and keeps its previous data,
  like the network sync does. A missing robots.txt (404 or 410) still allows.
  The network sync also no longer reports an unreadable robots.txt as
  “robots.txt disallows”: it says the file could not be read and why.

- **Hub excluded from crawling:** `network:sync` no longer visits
  joshternet.org: no homepage visit, screenshot, feed probe, or blogroll
  fetch, so the “blogroll fetch failed … joshternet.opml” error is gone. The
  hub's existing entry and screen capture are kept as published, and its
  capture age no longer makes the preflight report a sync as due.

- **Legal pages and business nav in Showcase:** Homepage links such as
  `/privacy-policy/`, `/terms-of-service/`, `/locations/`, `/pricing/`,
  `/services/`, and `/vendors/` are site chrome, so the homepage harvest no
  longer stores them as projects and Showcase no longer lists ones already
  stored. Nav labels match with or without hyphens and underscores, so
  `/hireme`, `/hire-me`, and `/hire_me` are all chrome. The homepage harvest
  also skips links that appear only in page chrome (navigation, banner,
  footer, and aside landmarks, and page-level headers and footers), such as a
  “Digital Garden” menu entry or a footer “Seasonal Calendar” link; product
  shelves and links that also appear in page content are unaffected. Rows
  stored from earlier homepage harvests must be seen again on the next
  successful crawl or they leave the content cache, so stale navigation rows
  clear on the next sync. `/digital-garden/` and `/garden/` are note
  collections, not projects. `/resources/` is an article library, not a
  creative section: it is no longer a creative-index path, so its articles
  (for example “How to Become a Marriage Celebrant in Australia”) stay out of
  Showcase, and a bare `/resources/` link is site chrome. Homepage links whose only poster is an image that other pages on the
  same site also use (the site-wide social card, as on “Content” and
  “Wallpapers”) are generic section pages and no longer appear in Showcase. Pages linked as `posts.html`, `logs.html`, or `hire-me.html` now match
  site-chrome names like their folder-style versions, and `/logs/`, `/log/`,
  `/journal/`, and `/designs/` are index pages, not projects.
- **Index-card titles:** Creative index harvest reads the work name from the
  card's microformats `p-name` (the first non-empty one that is not a nested
  author `h-card`) and ignores hidden elements, comments, and `<time>` dates,
  parsed with Cheerio so nested markup, unquoted attributes, and optional end
  tags behave like a browser. Poster cards such as
  `/design/top-gun-maverick/` publish “Top Gun: Maverick” rather than
  “18 Oct 2022 Film Poster Top Gun: Maverick 2022”, which had failed
  `nlp:validate` as portfolio-numbered chrome. Year-only cards keep their year.
- **Homepage Welcome:** The home Welcome / New arrivals strip always shows the
  three newest promoted members by first participation, however long ago they
  joined, instead of only the last 14 days. Members with a missing, invalid, or
  future join date are skipped; identical join instants resolve by origin
  (A to Z), and ordering compares the join instant, not the timezone text.
  Copy now says “newest” instead of “recent”.
- **Design works in Showcase:** Poster and artwork pages under `/design/<work>/`
  file under Art whatever their harvested content type; the Design kind stays
  for works whose categories say design. Art cards need an https poster, so a
  `/design/` work without one is not listed. Portfolio-sourced `/design/` rows
  keep the same dating window as other archives.
- **Fluid home and discovery shells:** Home prose uses the full shell at every
  width (reading measure only on brand intro copy). Brand artwork sits beside
  the title from 48rem up with balanced columns, so tablet widths no longer
  leave a dead right gutter. Discovery pages keep full-bleed grids and, from
  75rem up, skip motif title clearance (motif fades like home) so Join,
  Connections, Showcase, Network, and related hubs stay fluid mobile→desktop.
- **Homepage Showcase strip:** Restore the horizontal fixed-width creative
  card strip on the homepage after #109 accidentally switched it to the
  `/showcase/` multi-column grid. Meet/Welcome network cards stay max three
  across.
- **Fetch-cache prune test:** Round-trip coverage pins `cachedAt` on every
  fixture entry so prune assertions do not depend on wall-clock “now.”
- **Network card display titles:** Curated overrides publish Joshua Galinato
  (`galina.to`), Josh Marinacci (`josh.earth`), Josh Leeb (`joshleeb.com`),
  Josh Levinger (`levinger.net`), and Josh Hall (`peira.dev`) instead of host or
  slogan titles, and keep those names on later `network:sync` runs.
- **Path-scoped crawl roots:** Curated `_data/network_crawl_roots.json` points
  network capture, feed probes, identity pages, and NLP crawl at a participant
  path (starting with `levinger.net` → `/josh/`) while the registry origin stays
  apex-only. www ↔ apex aliases are resolved; add more roots via JSON only.
- **Site-family member counts:** Explore `participant_count` and featured
  neighborhood membership count promoted primaries only, so multi-site people
  (for example Josh Withers) count once instead of once per destination. Every
  `nlp:sync` / `views:build` recomputes those tallies; `nlp:validate` fails if
  Explore or `site_views` drift from the promoted Network set.
- **Site-family view projection:** Topic and site views remap secondary origins
  through `promoteNetworkOrigin` (including null signal rows) so family
  primaries keep destination edges and neighborhood membership after sync.
- **Seeking hub dedupe:** Seeking no longer extracts requests from
  joshternet.org’s own `/seeking/` page, which aggregates member listings and
  had duplicated those requests in the Seeking view.
- **Multi-site content attribution:** Aggregate feeds no longer publish another
  participant origin’s URLs under the wrong `site_origin` (for example
  joshwithers.au owning joshwithers.blog / marriedbyjosh.com posts), which had
  tripped `cross-origin-content` during `nlp:sync`. YouTube Atom harvest still
  accepts `youtu.be` entries alongside `youtube.com`.
- **Showcase validate / music indexes:** `nlp:validate` allows Showcase music
  recordings and albums at bare `/sounds`/`/music` paths (same exception as
  Showcase selection), so sync no longer fails on entries like
  `https://joshtronic.com/sounds/`.
- **Connection link hygiene:** Scraped connection targets drop `utm_*` and
  common click-id query params (for example referral tags on friends links) so
  Connections stores clean destination URLs.
- **Network updates:** Scheduled registry refreshes no longer stall when
  installing Chromium for browser checks; the job downloads the browser without
  relying on flaky Ubuntu package mirrors.
- **Network views after sync:** Wander, Connections, and related pages keep
  reading the published network datasets correctly after an encoded crawl
  publish.
- **Network / Topics cross-links:** Network footnote links to Friends; Topics
  footnote links to the Explore content-handbook chapter again.

### Added

- **Network site families:** Curated `_data/network_site_families.json` groups
  multi-site people under one promoted primary (starting with Josh Withers:
  `joshwithers.au` with blog and wedding destinations). Projection re-runs on
  every `network:sync`; secondaries stay crawl participants but are omitted from
  Network, Friends, Welcome, Meet, Wander, Connections nodes, Search site hits,
  and OPML, and appear as “Also in the Network” links on the primary card.
- **JoshBot verified crawler identity:** `/joshbot/` explains that JoshBot is a
  Cloudflare Verified Bot, signs requests with Web Bot Auth, publishes a public
  signing-key directory, and lists identity details in the Cloudflare Radar
  Bots Directory. Privacy and robots handbook pages point to the same
  disclosure.
- **Privacy: Cloudflare hub delivery:** `/privacy/` states that public
  joshternet.org traffic is delivered through Cloudflare before GitHub Pages,
  that Workers share that provider relationship, and that Cloudflare Web
  Analytics is not used on the hub.
- **Friends of the Joshternet:** `/friends/` celebrates Network participants who
  declared they are not Joshes, listed from the same Network data as `/network/`
  with a Friends entry in Network secondary nav.
- **Observation platform:** Crawl-derived datasets now share one lifecycle:
  discover → fetch through a central broker → durable source and observation
  stores → extract/reconcile/project → validate a candidate generation → commit
  only after a successful push. Ownership rules, registry fail-closed checks, and
  generation provenance are documented in `docs/data-pipeline.md` and
  `docs/operations.md`.
- **Uses explorer:** Anonymous network `/uses/` comparisons from publisher Uses
  pages—coverage counts, comparable tool slots, accrued history, and handbook
  methodology under `/implement/content/uses/`.
- **Seeking (preview):** Optional `/seeking` discovery for explicit wanted
  listings, with handbook chapter and Network nav. Live production excerpts stay
  behind an explicit publish path.
- **Directories, events, and talks:** Speaking archives and related indexes feed
  Happening (`/events/`), Past (development), iCalendar for upcoming events, and
  Showcase Talks & Presentations.
- **Showcase and What's New:** Creative work, writing, podcasts/live streams, and
  related cards across homepage, `/showcase/`, and `/activity/`, with posters,
  fair-per-origin limits, and Atom/OPML keep-up links.
- **Connections graph:** Peer links and shared-topic overlays on `/connections/`
  and a homepage preview; hub membership is not treated as a peer edge.
- **Local classifier:** When rules leave a Uses claim unsorted, an accepted
  proposal from the locked local model can publish a slot during local sync and
  CI (weights stay out of git).
- **Platform and join guides:** Undeclared-first `/.well-known/josh` recipes for
  major static and CMS hosts, plus Join, Validate, Nominate, JoshBot, Specs,
  Community, and Governance editorial rewrites.
- **Footer stamps:** Network updated and Site built times in the footer and
  matching meta / JSON-LD fields.

### Changed

- **Seeking unpublished:** Hub `/seeking/` is unpublished and removed from Network nav while duplicate aggregation is sorted out.

- **Topics footnote:** Pitch and discovery disclaimer sit under the topic list as
  a muted page footnote instead of mid-intro body copy.
- **Visitor copy:** Homepage, Network, Wander, Search, Topics, Showcase, What's
  New, Connections, Events, Join, Implement, and related pages use a warmer
  discovery voice without changing protocol or data contracts.
- **Uses presentation:** Comparable slots are kind-banded mosaic cards with
  anonymous counts and shares. Review-only Unsorted / Setup / Stated lists appear
  in development only. Choice names link to project or manufacturer sites when
  known; store URLs are omitted.
- **Crawl publish set:** Published datasets use compact short keys for Liquid and
  progressive scripts. Local crawls stay gitignored; hourly network sync force-adds
  the publish set onto `main`.
- **Local sync scope:** `npm run update:local` crawls the Joshternet registry
  only (non-registry intake paths removed).
- **Happening Past:** Past events list (and Past counting toward Network nav)
  renders only in development; production shows Upcoming and iCal.
- **What's New:** Writing stays on What's New; podcasts and videos stay on
  Showcase where appropriate. Subscribe footnote sits under the cards.
- **Activity and Showcase layout:** Shared card rhythm, poster framing, and
  responsive columns; music/sounds harvests emit per-listen and per-project cards
  instead of blank index shells.
- **Connections UI:** Clearer inbound/outbound rows, graph labels, line key, and
  tally; overlapping domain labels no longer collide.
- **Example fiction domain:** Publisher-facing docs and helpers use
  `joshua.example` (and allowed second origins) consistently.

### Fixed

- **Cold `npm run build` Uses classifier:** `scripts/build.sh` runs
  `node scripts/uses/prepare-model.mjs` before `nlp:sync` so a missing
  `.tmp/models` cache on first run downloads the locked model instead of
  exiting with `nlp uses failed: uses model cache is missing`. After a
  pinned-revision Hub download, prepare promotes
  `modelId/<revision>/…` files into the flat lock paths Transformers.js
  uses for `localModelPath`. Site quality restores the same Actions
  `.tmp/models` cache key as network-sync.
- **Prettier Liquid scope:** `liquid-html` applies only to `_includes/**/*.html`
  and `_layouts/**/*.html`. Other HTML uses Prettier’s built-in `html` parser.
  Harvest fixtures under `test/fixtures/**/*.html` stay ignored—Shopify’s
  `liquid-html` never converges on captured pages with inline `</script>` in JS.
- **Uses aggregate coverage stability:** Replace optional-chaining / compound
  `||` guards in `scripts/uses/aggregate.mjs` with explicit checks so Node’s
  experimental branch coverage stays at 100% across full-suite runs. Drop
  unreachable `slotUnits.get(...) || fallback` denominators and redundant
  `choiceName || displayName` short circuits that flaked at ~99.36% branches
  under parallel coverage merges.
- **Showcase accuracy:** Utility/licensing segments stay out of creative
  harvest; graphics hubs, music indexes, year photo albums, and speaking-archive
  presentations classify and link more reliably. Empty or chrome titles no longer
  become cards; cross-posted twins collapse.
- **Past events hygiene:** Appearance titles drop min-read and year-crumb chrome;
  successful gathers prune stale speaking-archive zombies; empty titles stay off
  listings.
- **Uses classification:** Hardware, OS, editors, printers, finance, hosting, and
  related slots rank more accurately; umbrella lines peel into named products;
  section headings are not treated as products; false positives (games, plugins,
  sentence leftovers, site paths) stay out of rankings.
- **Uses history and validation:** Period close preserves crawl overlays;
  replayed state matches event history; catalog edits reclassify without fake
  adoption; anonymous choice links work again.
- **Crawl encoding contract:** On-disk crawl JSON uses short keys; Liquid and
  page scripts read those keys; missing network data no longer breaks Jekyll
  serve.
- **Topics hub:** Obsolete local snapshot collisions no longer blank `/topics/`.
- **Security and fetch:** Shared public-URL checks, redirect hop limits, body
  ceilings, and poster fetch deadlines harden crawler fetches against private
  targets and hung downloads.
- **Seeking and Uses after short-circuit:** Slash pages are still fetched when
  deep crawl is skipped so explorers do not stay empty.
- **Cards and media:** Summaries no longer glue labels into URLs; posters respect
  robots and size limits; CSP-safe Uses coverage bars; content-discovery stage
  padding no longer collapses against the accent edge.
- **Observation quality:** Platform modules meet the same 100% coverage gate as
  the other library scripts (CLI entrypoints excluded). Generated coverage
  artifacts and sync manifests stay gitignored.

### Removed

- **GitHub star CTA:** Header and Menu star control, client star-count
  refresh, scheduled `github-stars` Action, and `_data/github.json` are gone.
- Non-registry local intake scripts and caches (`uses.tech` merge,
  `update:local:nonjoshternet`, preview-only network fixture cards).
- Welcome postcard / participant-introductions scaffolding.
- Duplicate `/implement/uses/` path (methodology lives under Content handbook).
- Plain HTML platform recipe.
- Retired Cloudflare Web Analytics origins from generated CSP/HTML.
