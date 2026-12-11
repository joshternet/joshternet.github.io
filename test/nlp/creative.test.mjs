/**
 * Goal: Creative work extraction from Schema, figures, and indexes.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  collectCreativeWorks,
  creativeContentType,
  creativeItemsFromAlbumList,
  creativeItemsFromExternalWatchLinks,
  creativeItemsFromFigures,
  creativeItemsFromHomepageLinks,
  creativeItemsFromIndexLinks,
  isCreativeIndexPath,
  splitIndexLinkTitleAndTagline,
} from "../../scripts/nlp/creative.mjs";
import { isPortfolioIndexedProjectTitle } from "../../scripts/views/lib.mjs";

const fixtures = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../fixtures/creative",
);

/**
 * @param {string} name
 * @returns {string}
 */
function fixture(name) {
  return fs.readFileSync(path.join(fixtures, name), "utf8");
}

test("creativeContentType maps schema and path hints", () => {
  assert.equal(creativeContentType(["Photograph"]), "photograph");
  assert.equal(creativeContentType(["VisualArtwork"]), "visual_artwork");
  assert.equal(creativeContentType(["MusicAlbum"]), "music_album");
  assert.equal(creativeContentType(["MusicRecording"]), "music_recording");
  assert.equal(creativeContentType(["MusicComposition"]), "sheet_music");
  assert.equal(creativeContentType(["VideoObject"]), "video");
  assert.equal(creativeContentType(["Game"]), "game");
  assert.equal(creativeContentType(["ImageGallery"]), "collection");
  assert.equal(
    creativeContentType(["CreativeWork"], "/portfolio/x"),
    "project",
  );
  assert.equal(creativeContentType([], "/music/track"), "music_recording");
  assert.equal(
    creativeContentType([], "/music/It%20Is%20Truly%20Meet.pdf"),
    "sheet_music",
  );
  assert.equal(creativeContentType([], "/docs/readme.pdf"), "project");
  assert.equal(
    creativeContentType([], "/music-for-losers/"),
    "project",
    "fiction path containing 'music' is not a music recording",
  );
});

test("isCreativeIndexPath recognizes creative roots", () => {
  assert.equal(isCreativeIndexPath("/gallery/"), true);
  assert.equal(isCreativeIndexPath("/games"), true);
  assert.equal(isCreativeIndexPath("/blog/"), false);
});

test("collectCreativeWorks: photography gallery without blog", () => {
  const html = fixture("photography-gallery.html");
  const { items } = collectCreativeWorks(
    [{ url: "https://photo.example/gallery/", html, lang: "en" }],
    { siteOrigin: "https://photo.example", observedAt: "2026-10-31T00:00:00Z" },
  );

  assert.ok(items.some((item) => item.content_type === "collection"));
  assert.ok(items.some((item) => item.title === "Tide pool"));
  assert.ok(
    items.every((item) => String(item.url).startsWith("https://photo.example")),
  );
});

test("collectCreativeWorks: musician album preserves language", () => {
  const html = fixture("musician-album.html");
  const { items } = collectCreativeWorks(
    [{ url: "https://music.example/discography/", html, lang: "fr" }],
    { siteOrigin: "https://music.example", observedAt: "2026-10-31T00:00:00Z" },
  );

  const album = items.find((item) => item.title === "Nuits calmes");
  assert.ok(album);
  assert.equal(album.content_type, "music_album");
  assert.equal(album.language, "fr");
});

test("collectCreativeWorks: games index", () => {
  const html = fixture("games-index.html");
  const { items } = collectCreativeWorks(
    [{ url: "https://games.example/games/", html }],
    { siteOrigin: "https://games.example", observedAt: "2026-10-31T00:00:00Z" },
  );

  assert.ok(items.some((item) => item.content_type === "game"));
  assert.ok(items.some((item) => /River Crossing/.test(String(item.title))));
});

test("collectCreativeWorks: RTL visual artwork", () => {
  const html = fixture("multilingual-rtl.html");
  const { items } = collectCreativeWorks(
    [{ url: "https://rtl.example/art/", html, lang: "ar" }],
    { siteOrigin: "https://rtl.example", observedAt: "2026-10-31T00:00:00Z" },
  );

  const work = items.find((item) => item.content_type === "visual_artwork");
  assert.ok(work);
  assert.equal(work.language, "ar");
  assert.match(String(work.title), /ضوء/);
});

test("collectCreativeWorks: static JS shell yields no fabricated works", () => {
  const html = fixture("js-catalog-static.html");
  const { items } = collectCreativeWorks(
    [{ url: "https://js.example/art/", html }],
    { siteOrigin: "https://js.example", observedAt: "2026-10-31T00:00:00Z" },
  );

  assert.equal(items.length, 0);
});

test("collectCreativeWorks: rendered JS fixture extracts schema work", () => {
  const html = fixture("js-catalog-rendered.html");
  const { items } = collectCreativeWorks(
    [{ url: "https://js.example/art/", html }],
    { siteOrigin: "https://js.example", observedAt: "2026-10-31T00:00:00Z" },
  );

  assert.ok(items.some((item) => item.title === "Rendered piece"));
});

test("creativeItemsFromFigures skips bare image files without work links", () => {
  const html = `<figure><img src="/x.jpg" alt="Bare"><figcaption>Bare</figcaption></figure>`;
  const items = creativeItemsFromFigures(
    html,
    "https://a.example/gallery/",
    "https://a.example",
    "t",
  );
  assert.equal(items.length, 0);
});

test("creativeItemsFromFigures skips image-file hrefs (article media)", () => {
  const html = `<figure>
    <a href="/wp-content/uploads/2023/03/leonc-1024x912.png">
      <img src="/wp-content/uploads/2023/03/leonc-1024x912.png" alt="">
    </a>
    <figcaption>Illustration of Leon Czolgosz</figcaption>
  </figure>`;
  const items = creativeItemsFromFigures(
    html,
    "https://a.example/music-for-losers/",
    "https://a.example",
    "t",
  );
  assert.equal(items.length, 0);
});

test("creativeItemsFromIndexLinks accepts unquoted href album cards", () => {
  const html = `<!doctype html><html><body>
    <div class=album-list>
      <a href=/photos/2026/ class=album-in-list-link>
        <img src=/photos/2026/thumbs/x.jpeg alt="An assortment of photos from 2026">
        <span>2026</span>
      </a>
      <a href=/photos/2025/ class=album-in-list-link><span>2025</span></a>
    </div>
  </body></html>`;
  const items = creativeItemsFromIndexLinks(
    html,
    "https://joshbeard.com/photos/",
    "https://joshbeard.com",
    "2026-11-01T00:00:00.000Z",
  );
  assert.ok(items.length >= 2);
  assert.ok(
    items.some((item) => item.url === "https://joshbeard.com/photos/2026/"),
  );
  assert.ok(items.some((item) => item.content_type === "photograph"));
  const album2026 = items.find(
    (item) => item.url === "https://joshbeard.com/photos/2026/",
  );
  assert.equal(
    album2026.image,
    "https://joshbeard.com/photos/2026/thumbs/x.jpeg",
  );
});

test("creativeItemsFromFigures attaches https image on linked works", () => {
  const html = `<figure>
    <a href="/gallery/tide/"><img src="/img/tide.jpg" alt=""></a>
    <figcaption>Tide pool</figcaption>
  </figure>`;
  const items = creativeItemsFromFigures(
    html,
    "https://photos.example/gallery/",
    "https://photos.example",
    "t",
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://photos.example/gallery/tide/");
  assert.equal(items[0].image, "https://photos.example/img/tide.jpg");
});

test("creativeItemsFromFigures clears title-echo captions", () => {
  const html = `<figure>
    <a href="/books/coding/"><img src="/cover.png" alt=""></a>
    <figcaption><span class="title">Coding All-in-One</span></figcaption>
  </figure>`;
  const items = creativeItemsFromFigures(
    html,
    "https://a.example/books/",
    "https://a.example",
    "t",
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Coding All-in-One");
  assert.equal(items[0].summary, "");
});

test("splitIndexLinkTitleAndTagline extracts staircase taglines", () => {
  assert.deepEqual(
    splitIndexLinkTitleAndTagline("worn Your movements, a stranger's face."),
    {
      title: "worn",
      summary: "Your movements, a stranger's face.",
    },
  );
  assert.deepEqual(splitIndexLinkTitleAndTagline("plain title"), {
    title: "plain title",
    summary: "",
  });
  assert.deepEqual(
    splitIndexLinkTitleAndTagline("It Is Truly Meet - Macedonian"),
    {
      title: "It Is Truly Meet - Macedonian",
      summary: "",
    },
  );
});

test("creativeItemsFromIndexLinks splits taglines and inherits music intro for PDFs", () => {
  const experiments = creativeItemsFromIndexLinks(
    `<html><body>
      <a href="/experiments/worn/index.html">worn Your movements, a stranger's face.</a>
    </body></html>`,
    "https://joshurbandavis.com/experiments/",
    "https://joshurbandavis.com",
    "t",
  );
  assert.equal(experiments.length, 1);
  assert.equal(experiments[0].title, "worn");
  assert.equal(experiments[0].summary, "Your movements, a stranger's face.");

  const music = creativeItemsFromIndexLinks(
    `<html><body>
      <p>These are songs chanted during certain Eastern Orthodox services. I transcribed them with MuseScore.</p>
      <ul>
        <li><a href="/music/It%20Is%20Truly%20Meet%20-%20Macedonian.pdf">It Is Truly Meet - Macedonian</a></li>
      </ul>
    </body></html>`,
    "https://joshua.seigler.net/music/",
    "https://joshua.seigler.net",
    "t",
  );
  assert.equal(music.length, 1);
  assert.equal(music[0].content_type, "sheet_music");
  assert.match(String(music[0].summary), /Eastern Orthodox/i);
});

test("creativeItemsFromIndexLinks ignores non-index pages", () => {
  const items = creativeItemsFromIndexLinks(
    `<a href="/blog/post/">Post</a>`,
    "https://a.example/blog/",
    "https://a.example",
    "t",
  );
  assert.equal(items.length, 0);
});

test("collectCreativeWorks: empty inputs", () => {
  assert.deepEqual(collectCreativeWorks([], { siteOrigin: "" }), {
    items: [],
    subjects: [],
  });
  assert.deepEqual(
    collectCreativeWorks([null, { url: "https://a.example/", html: null }], {
      siteOrigin: "https://a.example",
    }),
    { items: [], subjects: [] },
  );
});

test("creativeItemsFromIndexLinks prefers post-link image and paragraph summary", () => {
  const html = fixture("games-index.html");
  const items = creativeItemsFromIndexLinks(
    html,
    "https://games.example/games/",
    "https://games.example",
    "2026-11-01T00:00:00.000Z",
  );
  const river = items.find(
    (item) => item.url === "https://games.example/games/river/",
  );
  const orchard = items.find(
    (item) => item.url === "https://games.example/games/orchard/",
  );
  assert.ok(river);
  assert.equal(river.image, "https://games.example/images/river.png");
  assert.match(String(river.summary), /quiet puzzle/i);
  assert.ok(orchard);
  assert.equal(orchard.image, "https://games.example/images/orchard.png");
  assert.match(String(orchard.summary), /fruit/i);
});

test("comics index harvests same-origin children", () => {
  const html = fs.readFileSync(
    path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "../fixtures/html/indie-comics-index.html",
    ),
    "utf8",
  );
  const items = creativeItemsFromIndexLinks(
    html,
    "https://comics.example/comics/",
    "https://comics.example",
    "2026-11-01T00:00:00.000Z",
  );
  assert.ok(items.some((item) => item.url.endsWith("/comics/use-it/")));
  assert.ok(items.some((item) => item.url.endsWith("/comics/spite-swimming/")));
  assert.ok(items.every((item) => item.content_type === "comic"));
  assert.equal(isCreativeIndexPath("/comics/"), true);
  assert.equal(isCreativeIndexPath("/cssbattles/"), true);
  assert.equal(isCreativeIndexPath("/study-hall/"), true);
});

test("comics hub harvests same-origin blog comic posts", () => {
  const html = fs.readFileSync(
    path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "../fixtures/html/indie-comics-hub-blog.html",
    ),
    "utf8",
  );
  const items = creativeItemsFromIndexLinks(
    html,
    "https://artlung.example/comics/",
    "https://artlung.example",
    "2026-11-01T00:00:00.000Z",
  );
  const useIt = items.find((item) =>
    String(item.url).endsWith("/blog/2025/03/use-it/"),
  );
  const spite = items.find((item) =>
    String(item.url).endsWith("/blog/2024/11/spite-swimming/"),
  );
  const underPrefix = items.find((item) =>
    String(item.url).endsWith("/comics/under-prefix-strip/"),
  );

  assert.ok(useIt);
  assert.equal(useIt.content_type, "comic");
  assert.equal(useIt.source?.kind, "creative-comics-hub");
  assert.match(String(useIt.summary), /asking first/i);
  assert.ok(spite);
  assert.equal(spite.content_type, "comic");
  assert.ok(underPrefix);
  assert.equal(underPrefix.content_type, "comic");
  assert.equal(
    items.some((item) => String(item.url).includes("other.example")),
    false,
  );
  assert.equal(
    items.some((item) => String(item.url).endsWith("/cover.jpg")),
    false,
  );
  assert.equal(
    items.some((item) => String(item.url).endsWith("/about/")),
    false,
  );
  assert.equal(
    items.some((item) => String(item.url).endsWith("/blog/")),
    false,
  );
});

test("video indexes harvest external YouTube watch links", () => {
  const html = fs.readFileSync(
    path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "../fixtures/html/indie-videos-cssbattles.html",
    ),
    "utf8",
  );
  const items = creativeItemsFromExternalWatchLinks(
    html,
    "https://videos.example/cssbattles/",
    "https://videos.example",
    "2026-11-01T00:00:00.000Z",
  );
  assert.ok(items.length >= 2);
  assert.equal(items[0].content_type, "video");
  assert.equal(items[0].source.kind, "videos-watch-link");
  assert.equal(items[0].actions[0].label, "Watch");
  assert.match(String(items[0].url), /youtube\.com\/watch/);
});

test("collectCreativeWorks strips hash from creative identities", () => {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta property="og:title" content="Kodak UltraMax — Film" />
    <meta property="og:url" content="https://photos.example/film/ultramax" />
    <meta property="og:type" content="website" />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Photograph",
        "name": "Shot on Kodak UltraMax",
        "url": "https://photos.example/film/ultramax#gallery"
      }
    </script>
  </head>
  <body><main><h1>Kodak UltraMax</h1></main></body>
</html>`;
  const { items } = collectCreativeWorks(
    [{ url: "https://photos.example/film/ultramax", html }],
    {
      siteOrigin: "https://photos.example",
      observedAt: "2026-11-05T18:00:00.000Z",
    },
  );

  assert.ok(items.length >= 1);
  assert.equal(
    items.every(
      (item) =>
        !String(item.identity || "").includes("#") &&
        item.identity === "url:https://photos.example/film/ultramax",
    ),
    true,
  );
});

test("photo album list titles become YYYY photos", () => {
  const html = `<!doctype html><html><body><main>
    <a class="album-in-list-link" href="/photos/2026/"><span class="album-in-list-title"><span>An assortment of photos from 2026</span></span><img alt="cover" src="https://a.example/c.jpg"></a>
    <a class="album-in-list-link" href="/photos/2025/"><span class="album-in-list-title"><span>2025</span></span></a>
  </main></body></html>`;
  const items = creativeItemsFromAlbumList(
    html,
    "https://a.example/photos/",
    "https://a.example",
    "2026-11-09T12:00:00.000Z",
  );
  const y2026 = items.find((item) => String(item.url).includes("/2026"));
  const y2025 = items.find((item) => String(item.url).includes("/2025"));
  assert.ok(y2026);
  assert.equal(y2026.title, "2026 photos");
  assert.ok(y2025);
  assert.equal(y2025.title, "2025 photos");
});

test("homepage creative extract skips image-use licensing pages", () => {
  const html = `<!doctype html><html><body>
    <a href="/map">Map</a>
    <p>Explore where every photograph was taken.</p>
    <a href="/image-use">Image Use</a>
    <p>Guidelines for using images.</p>
    <a href="/wizardly-words">Wizardly Words</a>
    <p>Invents new words that sound real.</p>
  </body></html>`;
  const items = creativeItemsFromHomepageLinks(
    html,
    "https://joshua.example/",
    "https://joshua.example",
    "2026-11-09T12:00:00.000Z",
  );
  assert.equal(
    items.some((item) => String(item.url).includes("image-use")),
    false,
  );
  assert.ok(items.some((item) => String(item.url).includes("/map")));
});

test("isCreativeIndexPath recognizes graphics hubs", () => {
  assert.equal(isCreativeIndexPath("/graphics/"), true);
  assert.equal(isCreativeIndexPath("/graphics/poster/"), true);
});

/**
 * Poster-list card shaped like real microformats index pages: a hidden
 * publish `<time>` inside the anchor, a `p-name` span, and a trailing year.
 * @param {{ slug: string, name?: string, day: string, hiddenOnly?: boolean }} card
 * @returns {string}
 */
function posterListCard(card) {
  const time = `<p hidden><time class="dt-published" datetime="2022-10-18T00:00:00.000Z">${card.day} Oct 2022</time></p>`;
  const label = `<p><span class="p-name">${card.name}</span> <span class="pubdate">2022</span></p>`;

  if (card.hiddenOnly) {
    return `<div class="poster-list-item h-entry"><a href="/design/${card.slug}/">${time}</a></div>`;
  }

  return `<div class="poster-list-item h-entry"><a href="/design/${card.slug}/"><figure class="u-photo"><picture><img src="/_astro/${card.slug}.jpg" alt="Poster" width="1600" height="2133"></picture></figure><div>${time}<div class="content-label"><p class="p-category">Film Poster</p></div>${label}</div></a></div>`;
}

/**
 * Wraps index-card markup in a minimal `/design/` index page.
 * @param {string} cards - Markup placed inside `<main>`.
 * @returns {string} Full HTML document.
 */
function posterIndexPage(cards) {
  return `<!doctype html><html><head><title>Design</title></head><body><main>${cards}</main></body></html>`;
}

test("creativeItemsFromIndexLinks uses p-name for microformats cards", () => {
  const html = posterIndexPage(
    [
      posterListCard({
        slug: "top-gun-maverick",
        name: "Top Gun: Maverick",
        day: "18",
      }),
      posterListCard({ slug: "goodfellas", name: "Goodfellas", day: "5" }),
    ].join(""),
  );
  const items = creativeItemsFromIndexLinks(
    html,
    "https://joshua.example/design/",
    "https://joshua.example",
    "2026-11-01T00:00:00.000Z",
  );
  const titles = items.map((item) => item.title);

  assert.deepEqual(titles, ["Top Gun: Maverick", "Goodfellas"]);
  assert.equal(
    titles.some((title) => isPortfolioIndexedProjectTitle(String(title))),
    false,
  );
});

test("creativeItemsFromIndexLinks drops cards whose only text is a hidden time", () => {
  const html = posterIndexPage(
    [
      posterListCard({ slug: "date-only", day: "18", hiddenOnly: true }),
      posterListCard({ slug: "goodfellas", name: "Goodfellas", day: "5" }),
    ].join(""),
  );
  const items = creativeItemsFromIndexLinks(
    html,
    "https://joshua.example/design/",
    "https://joshua.example",
    "2026-11-01T00:00:00.000Z",
  );

  assert.deepEqual(
    items.map((item) => item.url),
    ["https://joshua.example/design/goodfellas/"],
  );
});

test("creativeItemsFromIndexLinks drops hidden and time text without p-name", () => {
  const html = posterIndexPage(
    `<a href="/design/logo-suite/"><span hidden>skip me</span><time datetime="2022-10-18">18 Oct 2022</time> Logo Suite</a>`,
  );
  const items = creativeItemsFromIndexLinks(
    html,
    "https://joshua.example/design/",
    "https://joshua.example",
    "2026-11-01T00:00:00.000Z",
  );

  assert.deepEqual(
    items.map((item) => item.title),
    ["Logo Suite"],
  );
});

test("creativeItemsFromIndexLinks keeps plain anchor text without microformats", () => {
  const html = posterIndexPage(
    `<a href="/design/logo-suite/"><strong>Logo</strong> Suite</a>`,
  );
  const items = creativeItemsFromIndexLinks(
    html,
    "https://joshua.example/design/",
    "https://joshua.example",
    "2026-11-01T00:00:00.000Z",
  );

  assert.deepEqual(
    items.map((item) => item.title),
    ["Logo Suite"],
  );
});

/**
 * Title harvested from a single `/design/x/` index anchor.
 * @param {string} innerHtml - Inner HTML of the anchor.
 * @returns {string | undefined} Harvested title, or undefined when the card is dropped.
 */
function indexCardTitle(innerHtml) {
  const items = creativeItemsFromIndexLinks(
    posterIndexPage(`<a href="/design/x/">${innerHtml}</a>`),
    "https://joshua.example/design/",
    "https://joshua.example",
    "2026-11-01T00:00:00.000Z",
  );

  return items[0]?.title;
}

const INDEX_CARD_TITLE_CASES = [
  // p-name must be a real class token, not a lookalike attribute or token.
  [
    "ignores data-class lookalike",
    `<span data-class="p-name">Decoy</span><span class="p-name">Real</span>`,
    "Real",
  ],
  [
    "ignores u-p-name token",
    `<span class="u-p-name">Decoy</span><span class="p-name">Real</span>`,
    "Real",
  ],
  [
    "ignores p-name-wrapper token",
    `<span class="p-name-wrapper">Decoy</span><span class="p-name">Real</span>`,
    "Real",
  ],
  [
    "treats class tokens as case-sensitive",
    `<span class="P-NAME">Decoy</span><span class="p-name">Real</span>`,
    "Real",
  ],
  // Attribute and tag syntax variants.
  [
    "reads single-quoted class",
    `<span class='p-name'>Real</span> 2022`,
    "Real",
  ],
  [
    "reads p-name among other classes",
    `<span class="x p-name y">Real</span> 2022`,
    "Real",
  ],
  [
    "reads unquoted class",
    `<time>18 Oct</time><span class=p-name>Real</span> 2022`,
    "Real",
  ],
  ["reads uppercase tags", `<SPAN CLASS="p-name">Real</SPAN> 2022`, "Real"],
  [
    "survives quoted > in attributes",
    `<span title="x>y" class="p-name">Real</span> 2022`,
    "Real",
  ],
  // Empty, repeated, nested, or non-title p-name elements.
  [
    "falls back when p-name is empty",
    `<span class="p-name"></span> Logo Suite`,
    "Logo Suite",
  ],
  [
    "skips a whitespace-only p-name",
    `<span class="p-name"> </span><span class="p-name">Real</span>`,
    "Real",
  ],
  [
    "keeps the whole p-name with nested same-tag children",
    `<div class="p-name"><div>Top Gun</div><div>Maverick</div></div>`,
    "Top Gun Maverick",
  ],
  [
    "skips nested author h-card names",
    `<span class="p-author h-card"><span class="p-name">Thamara</span></span><span class="p-name">Real</span>`,
    "Real",
  ],
  [
    "ignores hidden p-name elements",
    `<span class="p-name" hidden>Secret</span><span class="p-name">Real</span>`,
    "Real",
  ],
  [
    "ignores commented-out p-name markup",
    `<!-- <span class="p-name">Commented</span> -->Real Title`,
    "Real Title",
  ],
  // Child markup inside the title.
  [
    "drops time inside p-name",
    `<h3 class="p-name">Title <time>2022</time></h3>`,
    "Title",
  ],
  [
    "keeps a time-only p-name",
    `<span class="p-name"><time>2014</time></span>`,
    "2014",
  ],
  [
    "glues inline markup inside p-name",
    `<span class="p-name">Go<b>od</b>fellas</span>`,
    "Goodfellas",
  ],
  [
    "keeps punctuation spans inside p-name",
    `<span class="p-name">Top Gun<span>:</span> Maverick</span>`,
    "Top Gun: Maverick",
  ],
  [
    "decodes entities once",
    `<span class="p-name">Fish &amp; Chips</span>`,
    "Fish & Chips",
  ],
  [
    "does not double-decode entities",
    `<span class="p-name">&amp;lt;b&amp;gt;</span>`,
    "&lt;b&gt;",
  ],
  // hidden handling without p-name.
  [
    "keeps text when an attribute value mentions hidden",
    `<span title="a hidden gem">Visible Title</span>`,
    "Visible Title",
  ],
  [
    "keeps text when a class token is hidden",
    `<span class="card hidden md">Visible Title</span>`,
    "Visible Title",
  ],
  [
    "keeps aria-hidden text",
    `<span aria-hidden="true">Visible</span>`,
    "Visible",
  ],
  [
    "removes nested hidden children completely",
    `<div hidden><div>a</div>leak</div> Real`,
    "Real",
  ],
  [
    "respects optional end tags after a hidden paragraph",
    `<p hidden>date<p>Title</p>`,
    "Title",
  ],
  ["removes hidden custom elements", `<my-el hidden>skip</my-el> Real`, "Real"],
  [
    "removes hidden elements whose attributes contain >",
    `<span title="a>b" hidden>skip</span> Real`,
    "Real",
  ],
  ["drops style content", `<style>.x{color:red}</style>Real`, "Real"],
  // time handling without p-name.
  [
    "keeps a visible time when nothing else is left",
    `<time datetime="2014">2014</time>`,
    "2014",
  ],
  [
    "drops a visible time when other text exists",
    `<time datetime="2022-10-18">18 Oct 2022</time> Logo Suite`,
    "Logo Suite",
  ],
];

for (const [name, innerHtml, expected] of INDEX_CARD_TITLE_CASES) {
  test(`creativeItemsFromIndexLinks title: ${name}`, () => {
    assert.equal(indexCardTitle(innerHtml), expected);
  });
}

test("homepage creative extract skips legal pages and business nav links", () => {
  const html = `<!doctype html><html><body>
    <a href="/privacy-policy/">Privacy policy</a>
    <a href="/terms-of-service/">Terms</a>
    <a href="/cookie-policy/">Cookies</a>
    <a href="/locations/">Locations</a>
    <a href="/pricing/">Pricing</a>
    <a href="/services/">Services</a>
    <a href="/vendors/">Vendors</a>
    <a href="/wizardly-words">Wizardly Words</a>
    <p>Invents new words that sound real.</p>
  </body></html>`;
  const items = creativeItemsFromHomepageLinks(
    html,
    "https://joshua.example/",
    "https://joshua.example",
    "2026-11-09T12:00:00.000Z",
  );

  assert.deepEqual(
    items.map((item) => item.url),
    ["https://joshua.example/wizardly-words"],
  );
});

test("homepage creative extract skips unhyphenated hire-me nav links", () => {
  const html = `<!doctype html><html><body>
    <a href="/hireme">Hire Me</a>
    <a href="/wizardly-words">Wizardly Words</a>
    <p>Invents new words that sound real.</p>
  </body></html>`;
  const items = creativeItemsFromHomepageLinks(
    html,
    "https://joshua.example/",
    "https://joshua.example",
    "2026-11-09T12:00:00.000Z",
  );

  assert.deepEqual(
    items.map((item) => item.url),
    ["https://joshua.example/wizardly-words"],
  );
});

/**
 * Homepage URLs harvested as creative links.
 * @param {string} body - Markup placed inside `<body>`.
 * @returns {string[]} Harvested item URLs.
 */
function homepageHarvestUrls(body) {
  return creativeItemsFromHomepageLinks(
    `<!doctype html><html><body>${body}</body></html>`,
    "https://joshua.example/",
    "https://joshua.example",
    "2026-11-09T12:00:00.000Z",
  ).map((item) => String(item.url));
}

test("homepage creative extract skips links that only appear in page chrome", () => {
  const urls = homepageHarvestUrls(`
    <header><nav><a href="/digital-garden/">Digital Garden</a></nav></header>
    <aside class="hire-banner"><a href="/hireme">Hire Me</a></aside>
    <div role="navigation"><a href="/seasonal-guide">Seasonal Guide</a></div>
    <div role="contentinfo"><a href="/colophon-notes">Colophon Notes</a></div>
    <main><a href="/wizardly-words">Wizardly Words</a><p>Invents new words that sound real.</p></main>
    <footer><a href="/seasonal/">Seasonal Calendar</a></footer>
  `);

  assert.deepEqual(urls, ["https://joshua.example/wizardly-words"]);
});

test("homepage creative extract keeps a link that is in both nav and content", () => {
  const urls = homepageHarvestUrls(`
    <nav><a href="/wizardly-words">Wizardly Words</a></nav>
    <main><a href="/wizardly-words">Wizardly Words</a><p>Invents new words that sound real.</p></main>
  `);

  assert.deepEqual(urls, ["https://joshua.example/wizardly-words"]);
});

test("homepage creative extract treats header and footer inside an article as content", () => {
  const urls = homepageHarvestUrls(`
    <article>
      <header><a href="/wizardly-words">Wizardly Words</a></header>
      <p>Invents new words that sound real.</p>
      <footer><a href="/pocket-garden">Pocket Garden</a></footer>
    </article>
  `);

  assert.deepEqual(urls, [
    "https://joshua.example/wizardly-words",
    "https://joshua.example/pocket-garden",
  ]);
});

test("homepage creative extract keeps product shelves even inside a footer", () => {
  const urls = homepageHarvestUrls(`
    <footer>
      <h2>Projects</h2>
      <a href="/somaspace">Somaspace</a>
      <p>A calm place to focus.</p>
    </footer>
  `);

  assert.deepEqual(urls, ["https://joshua.example/somaspace"]);
});

test("resources hubs are article libraries, not creative index pages", () => {
  assert.equal(isCreativeIndexPath("/resources/"), false);
  assert.equal(
    isCreativeIndexPath("/resources/how-to-become-a-celebrant"),
    false,
  );

  const items = creativeItemsFromIndexLinks(
    `<!doctype html><html><body><main>
      <a href="/resources/celebrant-cost-sydney">How Much Does a Celebrant Cost in Sydney?</a>
    </main></body></html>`,
    "https://joshua.example/resources/",
    "https://joshua.example",
    "2026-11-09T12:00:00.000Z",
  );

  assert.deepEqual(items, []);
});
