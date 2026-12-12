/**
 * Goal: Showcase projection helpers and view wiring.
 * Expanded kind labels stay under Showcase; Happening is separate.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  activityTimestamp,
  activityWithinDays,
  buildEventIcs,
  buildHappeningItems,
  buildMadeItems,
  buildPastEventItems,
  buildShowcaseHomeItems,
  buildShowcaseItems,
  HOME_SHOWCASE_LIMIT,
  buildViewDocuments,
  channelItemsFromNetwork,
  compareShowcaseRecency,
  compactContentItem,
  isShowcasePortfolioProject,
  isVisitorFacingContentItem,
  creativePathKind,
  isEducationGatheringItem,
  isPastEducationShowcaseEvent,
  dirForLanguage,
  fairTopicArticles,
  isBareCreativeIndexUrl,
  isBlogHostedUrl,
  isBlogShapedProjectTitle,
  isClientCaseStudyUrl,
  isCreativeUtilityPath,
  isCreativeSeriesHubUrl,
  isMusicIndexWorkItem,
  photoAlbumDisplayTitle,
  isIndividualPhotoOrArtWorkUrl,
  isExactSlugProductTitle,
  isExternalShelfProject,
  isMadeContentItem,
  isMemberSiteHomeItem,
  isNamedRootCreativeProduct,
  isNamedRootProjectUrl,
  isPhotoAggregatorUrl,
  isPhotoOrArtCollectionUrl,
  isPortfolioIndexedProjectTitle,
  isPortfolioSourcedItem,
  isShowcaseContentItem,
  isSiteHomeUrl,
  expandSlugTitleFromSummary,
  projectTitleMatchingSlug,
  relationLabel,
  showcaseCardTitle,
  showcaseItemHasSubstance,
  showcaseItemsForActivity,
  showcaseKind,
  showcaseKindForItem,
  showcaseKindLabel,
  stripHtmlToText,
  isStaticMediaFileUrl,
  isYoutubeWatchUrl,
  shouldOmitYoutubeChannelCard,
  youtubeWatchOriginsInWindow,
  resolveActivityWindowDays,
  publisherDisplayTitle,
  dedupeCrosspostedContentItems,
  isReadingLogUrl,
  isWritingActivityItem,
  fairPerOriginLimit,
  contentTitleDedupeKey,
  BOOKS_WINDOW_DAYS,
  PROJECTS_WINDOW_DAYS,
  ACTIVITY_WINDOW_DAYS,
  ACTIVITY_WINDOW_DAYS_DEV,
  ACTIVITY_WINDOW_DAYS_LIVE,
  ACTIVITY_MAX_PER_ORIGIN,
  SHOWCASE_MAX_PER_ORIGIN_PER_KIND,
  isExperimentChildUrl,
  isOutsideCreativeDatingWindow,
  uniqueActivityItemsByUrl,
} from "../../scripts/views/lib.mjs";
import { isShowcaseChromePath } from "../../scripts/network/slash-pages.mjs";

test("isExperimentChildUrl detects experiment leaves only", () => {
  assert.equal(
    isExperimentChildUrl("https://a.example/experiments/corkboard/"),
    true,
  );
  assert.equal(isExperimentChildUrl("https://a.example/experiment/toy/"), true);
  assert.equal(isExperimentChildUrl("https://a.example/experiments/"), false);
  assert.equal(isExperimentChildUrl("https://a.example/games/x/"), false);
  assert.equal(isExperimentChildUrl(null), false);
  assert.equal(isExperimentChildUrl("not a url"), false);
});

test("isOutsideCreativeDatingWindow rejects non-objects and undated archives", () => {
  const now = new Date("2026-11-04T12:00:00.000Z");
  assert.equal(isOutsideCreativeDatingWindow(null), false);
  assert.equal(isOutsideCreativeDatingWindow(undefined), false);
  assert.equal(isOutsideCreativeDatingWindow("nope"), false);
  assert.equal(isOutsideCreativeDatingWindow(42), false);
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/projects/old/",
        content_type: "project",
        source_kind: "portfolio",
      },
      new Date("invalid"),
    ),
    true,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/projects/old/",
        content_type: "project",
        source_kind: "portfolio",
      },
      /** @type {Date} */ (/** @type {unknown} */ ("not-a-date")),
    ),
    true,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/projects/fresh/",
        content_type: "project",
        source_kind: "portfolio",
        published_at: "2026-06-01T00:00:00.000Z",
      },
      now,
    ),
    false,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/experiments/fresh/",
        content_type: "project",
        published_at: "2026-06-01T00:00:00.000Z",
      },
      now,
    ),
    false,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/books/novel/",
        content_type: "project",
        published_at: "2026-06-01T00:00:00.000Z",
      },
      now,
    ),
    false,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/books/undated/",
        content_type: "project",
        published_at: "   ",
      },
      now,
    ),
    true,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/books/ancient/",
        content_type: "project",
        published_at: "2022-01-01T00:00:00.000Z",
      },
      now,
    ),
    true,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/misc/release/",
        content_type: "project",
        categories: ["a book"],
      },
      now,
    ),
    true,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/projects/ancient/",
        content_type: "project",
        source_kind: "portfolio",
        published_at: "2022-01-01T00:00:00.000Z",
      },
      now,
    ),
    true,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/experiments/ancient/",
        content_type: "project",
        published_at: "2022-01-01T00:00:00.000Z",
      },
      now,
    ),
    true,
  );
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        url: "https://a.example/games/arcade/",
        content_type: "game",
      },
      now,
    ),
    false,
  );
  assert.equal(
    isOutsideCreativeDatingWindow({
      url: "://bad",
      content_type: "project",
    }),
    false,
  );
});

test("showcaseKind maps content types to Showcase labels", () => {
  assert.equal(showcaseKind("photograph"), "photography");
  assert.equal(showcaseKind("visual_artwork"), "art");
  assert.equal(showcaseKind("music_album"), "music");
  assert.equal(showcaseKind("music_recording"), "music");
  assert.equal(showcaseKind("podcast_episode"), "podcasts");
  assert.equal(showcaseKind("sheet_music"), "sheet music");
  assert.equal(showcaseKind("video"), "video");
  assert.equal(showcaseKind("comic"), "comics");
  assert.equal(showcaseKind("game"), "games");
  assert.equal(showcaseKind("project"), "project");
  assert.equal(showcaseKind("collection"), "project");
  assert.equal(showcaseKind("article"), "other");
  assert.equal(showcaseKind(""), "other");
  assert.equal(showcaseKind(null), "other");
  assert.equal(showcaseKind("project", /** @type {any} */ ("nope")), "project");
  assert.equal(showcaseKind("project", [null, "", "a book"]), "books");
  assert.equal(relationLabel("credit"), "credits");
});

test("showcaseKind uses categories to refine project/game kind", () => {
  assert.equal(showcaseKind("game", ["Mobile app"]), "apps");
  assert.equal(showcaseKind("game", ["software library"]), "software");
  assert.equal(showcaseKind("project", ["a book"]), "books");
  assert.equal(showcaseKind("project", ["guide for beginners"]), "guides");
  assert.equal(showcaseKind("project", ["graphic design"]), "design");
  assert.equal(showcaseKind("project", ["iOS app"]), "apps");
  assert.equal(showcaseKind("project", ["software tool"]), "software");
  assert.equal(showcaseKind("collection", ["design system"]), "design");
});

test("dirForLanguage returns rtl for RTL language tags", () => {
  assert.equal(dirForLanguage("ar"), "rtl");
  assert.equal(dirForLanguage("he"), "rtl");
  assert.equal(dirForLanguage("fa"), "rtl");
  assert.equal(dirForLanguage("ar-SA"), "rtl");
  assert.equal(dirForLanguage("en"), "");
  assert.equal(dirForLanguage("fr"), "");
  assert.equal(dirForLanguage(""), "");
});

test("isShowcaseContentItem filters hub and non-creative", () => {
  assert.equal(isShowcaseContentItem(null), false);
  assert.equal(
    isShowcaseContentItem({
      content_type: "project",
      url: "https://joshternet.org/",
    }),
    false,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "article",
      url: "https://a.example/p/",
    }),
    false,
  );
  assert.equal(
    isShowcaseContentItem({ content_type: "photograph", url: "" }),
    false,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "photograph",
      url: "https://a.example/photo/",
    }),
    false,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "photograph",
      url: "https://a.example/photos/2014/",
      title: "2014",
      image: "https://a.example/photos/2014/cover.jpg",
      summary: "My Photos from 2014",
    }),
    true,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "project",
      url: "https://www.joshuabaker.com/work/",
      title: "Work — Joshua Baker",
      summary: "",
    }),
    false,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "project",
      url: "https://www.joshuabaker.com/work/?work=aiglon-aiglon-2013",
      title: "Aiglon",
      summary: "2013 · Education · Switzerland",
      source_kind: "portfolio",
    }),
    false,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "collection",
      url: "https://joshuamorris.info/experiments/",
      title: "Experiments",
      summary: "Web experiments and playground shells.",
    }),
    false,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "article",
      url: "https://joshuamorris.info/experiments/corkboard/",
      title: "Corkboard",
      summary: "A corkboard for notes.",
      published_at: "2026-06-01T00:00:00.000Z",
    }),
    true,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "article",
      url: "https://joshuamorris.info/experiments/model-viewer/",
      title: "Model viewer",
      published_at: "2026-06-01T00:00:00.000Z",
    }),
    true,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "project",
      url: "https://www.joshuabaker.com/work/banked/",
      title: "Banked",
      source_kind: "creative-index",
    }),
    false,
  );
  assert.equal(
    isShowcaseContentItem({
      content_type: "project",
      url: "https://www.joshuabaker.com/work/banked/",
      source_feeds: [{ type: "portfolio" }, { type: "creative-index" }],
    }),
    false,
  );
});

test("activityTimestamp prefers published_at over observed_at", () => {
  assert.equal(activityTimestamp(null), "");
  assert.equal(activityTimestamp({}), "");
  assert.equal(
    activityTimestamp({
      published_at: "2026-10-06T00:00:00.000Z",
      observed_at: "2026-11-01T05:00:00.000Z",
    }),
    "2026-10-06T00:00:00.000Z",
  );
  assert.equal(
    activityTimestamp({ observed_at: "2026-11-01T05:00:00.000Z" }),
    "2026-11-01T05:00:00.000Z",
  );
  assert.equal(
    activityWithinDays(
      { published_at: "2026-10-30T00:00:00.000Z" },
      new Date("2026-11-01T12:00:00.000Z"),
    ),
    true,
  );
  assert.equal(
    activityWithinDays(
      { observed_at: "2026-10-01T00:00:00.000Z" },
      new Date("2026-11-01T12:00:00.000Z"),
    ),
    false,
  );
});

test("uniqueActivityItemsByUrl dedupes and sorts newest first", () => {
  assert.deepEqual(uniqueActivityItemsByUrl(null), []);
  const sorted = uniqueActivityItemsByUrl([
    null,
    { url: "https://a.example/old", published_at: "2026-01-01T00:00:00.000Z" },
    { url: "https://a.example/old", published_at: "2026-06-01T00:00:00.000Z" },
    { url: "https://a.example/new", published_at: "2026-10-01T00:00:00.000Z" },
    { url: 42 },
  ]);
  assert.deepEqual(
    sorted.map((item) => item.url),
    ["https://a.example/new", "https://a.example/old"],
  );

  // Equal timestamps: alphabetical url tiebreak.
  const tied = uniqueActivityItemsByUrl([
    { url: "https://a.example/b", published_at: "2026-01-01T00:00:00.000Z" },
    { url: "https://a.example/a", published_at: "2026-01-01T00:00:00.000Z" },
  ]);
  assert.deepEqual(
    tied.map((item) => item.url),
    ["https://a.example/a", "https://a.example/b"],
  );
});

test("showcaseItemsForActivity keeps dated window peers only", () => {
  const now = new Date("2026-10-08T12:00:00.000Z");
  const items = showcaseItemsForActivity(
    [
      {
        content_type: "article",
        url: "https://joshuamorris.info/experiments/corkboard/",
        site_origin: "https://joshuamorris.info",
        title: "Corkboard",
        summary: "Notes and pins",
        published_at: "2026-07-15T00:00:00.000Z",
        image: "https://joshuamorris.info/images/corkboard.webp",
      },
      {
        content_type: "article",
        url: "https://joshuamorris.info/experiments/weird-web-october-2026/analog/",
        site_origin: "https://joshuamorris.info",
        title: "Analog",
        summary: "WWO day toy",
        published_at: "2026-10-06T00:00:00.000Z",
        image: "https://joshuamorris.info/images/analog.webp",
      },
      {
        content_type: "article",
        url: "https://joshuamorris.info/experiments/weird-web-october-2026/glitch/",
        site_origin: "https://joshuamorris.info",
        title: "Glitch",
        summary: "Another WWO day",
        published_at: "2026-10-07T00:00:00.000Z",
        image: "https://joshuamorris.info/images/glitch.webp",
      },
      {
        content_type: "photograph",
        url: "https://joshbeard.com/photos/2014/",
        site_origin: "https://joshbeard.com",
        title: "My Photos from 2014",
        summary: "Hikes",
        published_at: "",
        observed_at: "2026-10-08T05:00:00.000Z",
        image: "https://joshbeard.com/photos/2014/cover.jpg",
      },
    ],
    now,
  );

  const titles = items.map((item) => item.title);
  assert.ok(titles.includes("Analog"));
  assert.ok(titles.includes("Glitch"));
  assert.equal(titles.includes("Corkboard"), false);
  assert.equal(titles.includes("My Photos from 2014"), false);
});

test("What's New merges windowed Showcase works beside same-origin writing", () => {
  const now = new Date("2026-10-08T12:00:00.000Z");
  const views = buildViewDocuments({
    network: [
      {
        origin: "https://joshuamorris.info",
        domain: "joshuamorris.info",
        title: "Joshua Morris",
      },
      {
        origin: "https://other.example",
        domain: "other.example",
        title: "Other",
      },
    ],
    content: {
      items: [
        {
          url: "https://joshuamorris.info/notes/fresh/",
          site_origin: "https://joshuamorris.info",
          title: "Fresh note",
          content_type: "article",
          published_at: "2026-10-07T14:00:00.000Z",
          observed_at: "2026-10-08T05:00:00.000Z",
        },
        {
          url: "https://joshuamorris.info/experiments/corkboard/",
          site_origin: "https://joshuamorris.info",
          title: "Corkboard",
          content_type: "article",
          published_at: "2026-07-15T00:00:00.000Z",
          summary: "Notes and pins",
          image: "https://joshuamorris.info/images/corkboard.webp",
          observed_at: "2026-10-08T05:00:00.000Z",
        },
        {
          url: "https://joshuamorris.info/experiments/weird-web-october-2026/analog/",
          site_origin: "https://joshuamorris.info",
          title: "Analog",
          content_type: "article",
          published_at: "2026-10-06T00:00:00.000Z",
          summary: "WWO day toy",
          image: "https://joshuamorris.info/images/analog.webp",
          observed_at: "2026-10-08T05:00:00.000Z",
        },
        {
          url: "https://other.example/post/",
          site_origin: "https://other.example",
          title: "Other post",
          content_type: "article",
          published_at: "2026-10-05T00:00:00.000Z",
        },
        {
          url: "https://joshbeard.com/photos/2014/",
          site_origin: "https://joshbeard.com",
          title: "My Photos from 2014",
          content_type: "photograph",
          published_at: "",
          observed_at: "2026-10-08T05:00:00.000Z",
          image: "https://joshbeard.com/photos/2014/cover.jpg",
          summary: "Hikes",
        },
      ],
    },
    topics: { community_count: 0 },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-10-08T12:00:00.000Z",
    now,
  });

  const urls = views.activity.primary.map((item) => item.url);
  // Same-origin writing still appears…
  assert.ok(urls.includes("https://joshuamorris.info/notes/fresh/"));
  // …and the windowed Showcase toy is not crowded out by that note.
  assert.ok(
    urls.includes(
      "https://joshuamorris.info/experiments/weird-web-october-2026/analog/",
    ),
  );
  assert.equal(
    urls.includes("https://joshuamorris.info/experiments/corkboard/"),
    false,
  );
  assert.equal(urls.includes("https://joshbeard.com/photos/2014/"), false);
  assert.ok(urls.includes("https://other.example/post/"));
  assert.equal(
    views.activity.primary.find((item) =>
      String(item.url).includes("/notes/fresh/"),
    )?.observed_at,
    "2026-10-08T05:00:00.000Z",
  );
});

test("buildShowcaseHomeItems respects an explicit numeric limit", () => {
  const pool = [
    {
      content_type: "game",
      url: "https://joshtronic.com/games/age-of-combat/",
      site_origin: "https://joshtronic.com",
      title: "Age of Combat",
      published_at: "2026-10-28T00:00:00.000Z",
      summary: "A browser combat game from the games index.",
      image: "https://joshtronic.com/images/age.png",
    },
    {
      content_type: "article",
      url: "https://joshuamorris.info/experiments/newer/",
      site_origin: "https://joshuamorris.info",
      title: "Newer Experiment",
      published_at: "2026-10-30T00:00:00.000Z",
      summary: "A newer experiment on the creative path.",
      image: "https://joshuamorris.info/images/newer.webp",
    },
  ];
  assert.equal(buildShowcaseHomeItems(pool, 1).length, 1);
  assert.equal(buildShowcaseHomeItems(pool, 1.8).length, 1);
  assert.equal(buildShowcaseHomeItems(pool, -2).length, 0);
  assert.equal(buildShowcaseHomeItems(pool, Number.NaN).length, 2);
  assert.equal(buildShowcaseHomeItems(pool, Infinity).length, 2);
  assert.deepEqual(buildShowcaseHomeItems(null), []);
});

test("buildShowcaseHomeItems caps the homepage at six and keeps order", () => {
  assert.equal(HOME_SHOWCASE_LIMIT, 6);
  const pool = Array.from({ length: 8 }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");

    return {
      content_type: "game",
      url: `https://maker-${index}.example/games/toy/`,
      site_origin: `https://maker-${index}.example`,
      title: `Toy ${index}`,
      summary: `A game from member ${index} for the homepage cap.`,
      published_at: `2026-10-${day}T00:00:00.000Z`,
      image: `https://maker-${index}.example/images/toy.png`,
    };
  });
  const capped = buildShowcaseHomeItems(pool);
  const ordered = buildShowcaseHomeItems(pool, pool.length);

  assert.equal(capped.length, 6);
  assert.equal(ordered.length, pool.length);
  assert.deepEqual(
    capped.map((item) => item.url),
    ordered.slice(0, 6).map((item) => item.url),
  );
  assert.equal(buildShowcaseItems(pool).length, pool.length);
});

test("buildShowcaseHomeItems skips eligible works without site_origin", () => {
  assert.deepEqual(
    buildShowcaseHomeItems([
      {
        content_type: "game",
        url: "https://joshtronic.com/games/age-of-combat/",
        title: "Age of Combat",
        summary: "A browser combat game missing its site origin.",
        image: "https://joshtronic.com/images/age.png",
      },
      {
        content_type: "game",
        url: "https://joshtronic.com/games/idol-idle/",
        site_origin: "",
        title: "Idol Idle",
        summary: "A browser idle game with an empty site origin.",
        image: "https://joshtronic.com/images/idol.png",
      },
      {
        content_type: "game",
        url: "https://joshtronic.com/games/know-the-table/",
        site_origin: 12,
        title: "Know the Table",
        summary: "A browser game with a non-string site origin.",
        image: "https://joshtronic.com/images/table.png",
      },
    ]),
    [],
  );
});

test("buildShowcaseHomeItems keeps one newest work per member and kind", () => {
  const items = buildShowcaseHomeItems([
    {
      content_type: "article",
      url: "https://joshuamorris.info/experiments/older/",
      site_origin: "https://joshuamorris.info",
      title: "Older Experiment",
      summary: "An older experiment on the creative path.",
      published_at: "2026-09-01T00:00:00.000Z",
      image: "https://joshuamorris.info/images/older.webp",
    },
    {
      content_type: "article",
      url: "https://joshuamorris.info/experiments/newer/",
      site_origin: "https://joshuamorris.info",
      title: "Newer Experiment",
      summary: "A newer experiment on the creative path.",
      published_at: "2026-10-30T00:00:00.000Z",
      image: "https://joshuamorris.info/images/newer.webp",
    },
    {
      content_type: "game",
      url: "https://joshtronic.com/games/age-of-combat/",
      site_origin: "https://joshtronic.com",
      title: "Age of Combat",
      summary: "An older undated combat game on the games index.",
      observed_at: "2026-10-01T00:00:00.000Z",
      image: "https://joshtronic.com/images/age.png",
    },
    {
      content_type: "game",
      url: "https://joshtronic.com/games/idol-idle/",
      site_origin: "https://joshtronic.com",
      title: "Idol Idle",
      summary: "A newer undated idle game that should win games.",
      observed_at: "2026-10-29T00:00:00.000Z",
      image: "https://joshtronic.com/images/idol.png",
    },
    {
      content_type: "photograph",
      url: "https://joshbeard.com/photos/2014/",
      site_origin: "https://joshbeard.com",
      title: "2014",
      summary: "Older year album that loses to the newer album URL.",
      observed_at: "2026-11-01T00:00:00.000Z",
      image: "https://joshbeard.com/photos/2014/cover.jpg",
    },
    {
      content_type: "photograph",
      url: "https://joshbeard.com/photos/2026/",
      site_origin: "https://joshbeard.com",
      title: "2026",
      summary: "Newer year album that should win photography.",
      observed_at: "2026-11-01T00:00:00.000Z",
      image: "https://joshbeard.com/photos/2026/cover.jpg",
    },
    {
      content_type: "music_album",
      url: "https://music.example/albums/dawn/",
      site_origin: "https://music.example",
      title: "Dawn Album",
      summary: "A music album that should appear as its own kind card.",
      published_at: "2025-01-01T00:00:00.000Z",
      image: "https://music.example/albums/dawn.jpg",
    },
    {
      content_type: "video",
      url: "https://video.example/films/clip/",
      site_origin: "https://video.example",
      title: "Fresh Clip",
      summary: "Video kind belongs on the home creative strip.",
      published_at: "2026-10-30T00:00:00.000Z",
      image: "https://video.example/films/clip.jpg",
    },
  ]);

  assert.equal(items.length, 5);
  // Dated works outrank undated crawl-time items; among undated peers,
  // fresher observed_at / newer URL still wins (2026 album over 2014).
  assert.deepEqual(
    items.map((item) => ({ kind: item.kind, url: item.url })),
    [
      {
        kind: "video",
        url: "https://video.example/films/clip/",
      },
      {
        kind: "project",
        url: "https://joshuamorris.info/experiments/newer/",
      },
      {
        kind: "music",
        url: "https://music.example/albums/dawn/",
      },
      {
        kind: "photography",
        url: "https://joshbeard.com/photos/2026/",
      },
      {
        kind: "games",
        url: "https://joshtronic.com/games/idol-idle/",
      },
    ],
  );
});

test("buildShowcaseHomeItems keeps multiple kinds from the same member", () => {
  const items = buildShowcaseHomeItems([
    {
      content_type: "article",
      url: "https://maker.example/experiments/toy/",
      site_origin: "https://maker.example",
      title: "Toy Project",
      summary: "A project on a creative experiments path.",
      published_at: "2026-10-30T00:00:00.000Z",
      image: "https://maker.example/images/toy.webp",
    },
    {
      content_type: "game",
      url: "https://maker.example/games/arcade/",
      site_origin: "https://maker.example",
      title: "Arcade Game",
      summary: "A game from the same member as the project.",
      observed_at: "2026-10-29T00:00:00.000Z",
      image: "https://maker.example/images/arcade.png",
    },
  ]);

  assert.equal(items.length, 2);
  assert.deepEqual(items.map((item) => item.kind).sort(), ["games", "project"]);
});

test("buildShowcaseHomeItems keeps one project per member and only the latest of three", () => {
  const items = buildShowcaseHomeItems([
    {
      content_type: "article",
      url: "https://a.example/experiments/one/",
      site_origin: "https://a.example",
      title: "A One",
      summary: "First project from member A on experiments.",
      published_at: "2026-10-01T00:00:00.000Z",
      image: "https://a.example/images/one.webp",
    },
    {
      content_type: "article",
      url: "https://a.example/experiments/two/",
      site_origin: "https://a.example",
      title: "A Two",
      summary: "Second project from member A on experiments.",
      published_at: "2026-10-10T00:00:00.000Z",
      image: "https://a.example/images/two.webp",
    },
    {
      content_type: "article",
      url: "https://a.example/experiments/three/",
      site_origin: "https://a.example",
      title: "A Three",
      summary: "Latest project from member A on experiments.",
      published_at: "2026-10-20T00:00:00.000Z",
      image: "https://a.example/images/three.webp",
    },
    {
      content_type: "article",
      url: "https://b.example/projects/widget/",
      site_origin: "https://b.example",
      title: "B Widget",
      summary: "A project from member B that must also show.",
      published_at: "2026-10-05T00:00:00.000Z",
      image: "https://b.example/images/widget.webp",
    },
  ]);

  assert.equal(items.length, 2);
  assert.deepEqual(
    items.map((item) => item.url),
    [
      "https://a.example/experiments/three/",
      "https://b.example/projects/widget/",
    ],
  );
});

test("buildShowcaseItems highlights individual experiments and groups by kind", () => {
  const items = buildShowcaseItems(
    [
      {
        content_type: "collection",
        url: "https://joshuamorris.info/experiments/",
        site_origin: "https://joshuamorris.info",
        title: "Experiments",
        summary: "Folder summary",
      },
      {
        content_type: "article",
        url: "https://joshuamorris.info/experiments/corkboard/",
        site_origin: "https://joshuamorris.info",
        title: "Corkboard",
        summary: "Notes and pins",
        image: "https://joshuamorris.info/images/corkboard.webp",
        published_at: "2026-06-01T00:00:00.000Z",
      },
      {
        content_type: "article",
        url: "https://joshuamorris.info/experiments/model-viewer/",
        site_origin: "https://joshuamorris.info",
        title: "Model viewer",
        summary: "Trion figures",
        published_at: "2026-06-01T00:00:00.000Z",
      },
      {
        content_type: "project",
        url: "https://www.joshuabaker.com/work/?work=aiglon",
        site_origin: "https://www.joshuabaker.com",
        title: "Aiglon",
        source_kind: "portfolio",
      },
      {
        content_type: "game",
        url: "https://joshtronic.com/games/age-of-combat/",
        site_origin: "https://joshtronic.com",
        title: "Age of Combat",
      },
      {
        content_type: "photograph",
        url: "https://joshbeard.com/photos/2014/",
        site_origin: "https://joshbeard.com",
        title: "My Photos from 2014",
        summary: "My Photos from 2014",
        image: "https://joshbeard.com/photos/2014/cover.jpg",
      },
      {
        content_type: "photograph",
        url: "https://joshbeard.com/photos/2015/",
        site_origin: "https://joshbeard.com",
        title: "2015",
      },
    ],
    12,
  );

  assert.equal(
    items.some((item) => item.title === "Experiments"),
    false,
  );
  assert.equal(
    items.some((item) => item.title === "Aiglon"),
    false,
  );
  assert.ok(items.some((item) => item.title === "Corkboard"));
  assert.ok(items.some((item) => item.title === "Model viewer"));
  assert.ok(items.some((item) => item.title === "My Photos from 2014"));
  assert.equal(
    items.some((item) => item.title === "2015"),
    false,
  );

  const corkboard = items.find((item) => item.title === "Corkboard");
  assert.equal(corkboard.kind, "project");

  const kinds = items.map((item) => item.kind);
  const firstProject = kinds.indexOf("project");
  const firstGame = kinds.indexOf("games");
  const firstPhoto = kinds.indexOf("photography");

  // Section order is A–Z by kind (games → photography → project → …).
  assert.ok(firstProject !== -1 && firstGame !== -1 && firstPhoto !== -1);
  assert.ok(firstGame < firstPhoto);
  assert.ok(firstPhoto < firstProject);
});

test("buildMadeItems orders kinds A-Z and items by published_at within kind", () => {
  const now = new Date("2026-11-03T18:00:00.000Z");
  const items = buildMadeItems(
    [
      {
        content_type: "video",
        url: "https://www.youtube.com/watch?v=old",
        site_origin: "https://a.example",
        title: "Older video",
        summary: "An older upload on the channel.",
        image: "https://a.example/old.jpg",
        published_at: "2026-10-25T00:00:00.000Z",
      },
      {
        content_type: "video",
        url: "https://www.youtube.com/watch?v=new",
        site_origin: "https://a.example",
        title: "Newer video",
        summary: "A newer upload on the channel.",
        image: "https://a.example/new.jpg",
        published_at: "2026-11-01T00:00:00.000Z",
      },
      {
        content_type: "game",
        url: "https://b.example/games/pong/",
        site_origin: "https://b.example",
        title: "Pong",
        summary: "A browser pong clone with short matches.",
        published_at: "2026-09-01T00:00:00.000Z",
      },
    ],
    undefined,
    now,
  );

  assert.equal(items[0].kind, "games");
  const podcasts = items.filter((item) => item.kind === "podcasts");
  assert.equal(podcasts.length, 2);
  assert.equal(podcasts[0].url, "https://www.youtube.com/watch?v=new");
  assert.equal(podcasts[1].url, "https://www.youtube.com/watch?v=old");
});

test("buildShowcaseItems is fair per origin and returns Showcase kind labels", () => {
  const items = buildShowcaseItems(
    [
      null,
      "skip",
      {
        content_type: "photograph",
        url: "https://a.example/photos/2024/",
        site_origin: "https://a.example",
        title: "A1",
        image: "https://a.example/photos/2024/cover.jpg",
        summary: "A landscape from the ridge",
      },
      {
        content_type: "photograph",
        url: "https://a.example/photos/2025/",
        site_origin: "https://a.example",
        title: "A2",
        image: "https://a.example/photos/2025/cover.jpg",
        summary: "Another photograph from the coast",
      },
      {
        content_type: "game",
        url: "https://b.example/1/",
        site_origin: "https://b.example",
        title: "Age of Combat",
        summary: "A browser fighting game with short matches.",
      },
    ],
    2,
  );

  assert.equal(items.length, 2);
  assert.ok(items.some((item) => item.site_origin === "https://a.example"));
  assert.ok(items.some((item) => item.site_origin === "https://b.example"));

  const photo = items.find((i) => i.content_type === "photograph");
  assert.equal(photo.kind, "photography");

  const game = items.find((i) => i.content_type === "game");
  assert.equal(game.kind, "games");

  assert.deepEqual(buildShowcaseItems(null, 3), []);
});

test("buildViewDocuments includes showcase, happening and search content_type", () => {
  const views = buildViewDocuments({
    network: [
      {
        origin: "https://a.example",
        domain: "a.example",
        title: "A",
        description: "",
      },
    ],
    content: {
      items: [
        {
          identity: "url:https://a.example/photos/ridge/",
          url: "https://a.example/photos/ridge/",
          title: "Ridge light",
          summary: "A photograph from the ridge trail at dusk.",
          image: "https://a.example/photos/ridge/cover.jpg",
          site_origin: "https://a.example",
          content_type: "photograph",
          language: "en",
          published_at: "",
        },
      ],
    },
    topics: { communities: [] },
    connections: { edges: [] },
    siteSignals: { origins: [] },
    generatedAt: "2026-10-31T00:00:00.000Z",
  });

  assert.equal(views.made, undefined);
  assert.ok(views.showcase.item_count >= 1);
  assert.equal(views.showcase.items[0].kind, "photography");
  assert.equal(views.showcase.items[0].kind_label, "Photography");
  assert.equal(views.showcase.kind_labels.photography, "Photography");
  assert.equal(typeof views.happening.schema_version, "number");
  assert.equal(views.happening.item_count, 0);
  assert.equal(views.past_events.item_count, 0);
  assert.equal(views.past_events.group_by_year, false);

  const multi = buildViewDocuments({
    network: [
      {
        origin: "https://a.example",
        domain: "a.example",
        title: "A",
        description: "",
      },
      {
        origin: "https://b.example",
        domain: "b.example",
        title: "B",
        description: "",
      },
    ],
    content: {
      items: [
        {
          identity: "url:https://a.example/experiments/corkboard/",
          url: "https://a.example/experiments/corkboard/",
          title: "Corkboard",
          summary: "Notes",
          image: "https://a.example/corkboard.webp",
          site_origin: "https://a.example",
          content_type: "article",
          language: "en",
          published_at: "2026-06-01T00:00:00.000Z",
        },
        {
          identity: "url:https://b.example/experiments/model-viewer/",
          url: "https://b.example/experiments/model-viewer/",
          title: "Model viewer",
          summary: "Models",
          image: "https://b.example/model.webp",
          site_origin: "https://b.example",
          content_type: "article",
          language: "en",
          published_at: "2026-06-01T00:00:00.000Z",
        },
      ],
    },
    topics: { communities: [] },
    connections: { edges: [] },
    siteSignals: { origins: [] },
    generatedAt: "2026-10-31T00:00:00.000Z",
  });
  assert.equal(multi.showcase.kind_labels.project, "Projects");
  assert.equal(multi.showcase.items[0].kind_label, "Projects");
  assert.equal(showcaseKindLabel("project", 1), "Project");
  assert.equal(showcaseKindLabel("project", 2), "Projects");
  assert.equal(showcaseKindLabel("games", 1), "Game");
  assert.equal(showcaseKindLabel("games", 5), "Games");
  assert.equal(showcaseKindLabel("unknown-kind", 3), "Unknown-kind");
  assert.equal(showcaseKindLabel("", 0), "Other");

  const doc = views.search_index.documents.find(
    (entry) => entry.type === "content",
  );
  assert.ok(doc);
  assert.equal(doc.content_type, "photograph");
});

test("buildEventIcs emits VEVENT lines for upcoming items", () => {
  const ics = buildEventIcs([
    {
      url: "https://a.example/events/show/",
      title: "Show",
      start: "2026-12-01T20:00:00-05:00",
      end: "2026-12-01T22:00:00-05:00",
      site_origin: "https://a.example",
      venue: "Hall",
    },
  ]);

  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /SUMMARY:Show/);
  assert.match(ics, /UID:/);
  assert.match(ics, /END:VCALENDAR/);
});

// ─── Coverage: compactContentItem optional fields (lines 306-344) ─────────────

test("compactContentItem carries optional creative and event fields", () => {
  const emptyMarkupTitle = compactContentItem(
    {
      identity: "url:https://a.example/empty-title/",
      url: "https://a.example/empty-title/",
      title: "<span class='title'></span>",
      summary: "",
      site_origin: "https://a.example",
      content_type: "project",
    },
    new Map(),
    [],
  );
  assert.equal(emptyMarkupTitle.title, "<span class='title'></span>");

  const result = compactContentItem(
    {
      identity: "url:https://a.example/p/",
      url: "https://a.example/p/",
      title: "Title",
      summary: "",
      site_origin: "https://a.example",
      content_type: "photograph",
      language: "en",
      published_at: "",
      categories: ["photography", "portrait"],
      availability: "InStock",
      action_label: "View",
      action_url: "https://a.example/p/?view=1",
      start: "2027-03-15T18:00:00-05:00",
      end: "2027-03-15T22:00:00-05:00",
      venue: "The Loft",
      location: "New York, NY",
      status: "EventScheduled",
      attribution_role: "organized",
    },
    new Map(),
    [],
  );

  assert.deepEqual(result.categories, ["photography", "portrait"]);
  assert.equal(result.availability, "InStock");
  assert.equal(result.action_label, "View");
  assert.equal(result.action_url, "https://a.example/p/?view=1");
  assert.equal(result.start, "2027-03-15T18:00:00-05:00");
  assert.equal(result.end, "2027-03-15T22:00:00-05:00");
  assert.equal(result.venue, "The Loft");
  assert.equal(result.location, "New York, NY");
  assert.equal(result.status, "EventScheduled");
  assert.equal(result.attribution_role, "organized");
});

test("compactContentItem prefers recording URL on speaking archive indexes", () => {
  const result = compactContentItem(
    {
      identity: "presentation:https://speaker.example:recording-only-talk",
      url: "https://speaker.example/speaking/",
      title: "Recording Only Talk",
      summary: "Archive index permalink with a session video.",
      site_origin: "https://speaker.example",
      content_type: "presentation",
      resources: [
        { kind: "code", url: "https://github.com/example/talk" },
        {
          kind: "recording",
          url: "https://www.youtube.com/watch?v=recordingOnly1",
        },
      ],
    },
    new Map(),
    [],
  );

  assert.equal(result.url, "https://www.youtube.com/watch?v=recordingOnly1");
});

// ─── Coverage: buildHappeningItems edge cases (lines 1173-1222) ───────────────

test("buildHappeningItems returns empty array for invalid now", () => {
  assert.deepEqual(
    buildHappeningItems(
      [
        {
          content_type: "event",
          start: "2099-01-01",
          url: "https://a.example/e/",
        },
      ],
      new Date("not-a-date"),
    ),
    [],
  );
});

test("buildHappeningItems skips mention and cancelled events", () => {
  const now = new Date("2026-11-01T12:00:00.000Z");
  assert.deepEqual(
    buildHappeningItems(
      [
        {
          content_type: "event",
          title: "Mentioned meetup",
          url: "https://a.example/e1/",
          start: "2026-12-01T00:00:00.000Z",
          attribution_role: "mention",
        },
        {
          content_type: "event",
          title: "Cancelled summit",
          url: "https://a.example/e2/",
          start: "2026-12-01T00:00:00.000Z",
          status: "cancelled",
        },
        {
          content_type: "event",
          title: "Hosted gathering",
          url: "https://a.example/e3/",
          start: "2026-12-01T00:00:00.000Z",
          attribution_role: "hosted",
        },
      ],
      now,
    ).map((item) => item.url),
    ["https://a.example/e3/"],
  );
});

test("buildHappeningItems skips non-object items and hub URLs", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      null,
      "string",
      42,
      {
        content_type: "event",
        start: "2099-01-01",
        url: "https://joshternet.org/events/",
      },
    ],
    now,
  );

  assert.equal(result.length, 0);
});

test("buildHappeningItems skips items with unparseable start date", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      {
        content_type: "event",
        title: "Broken date gathering",
        start: "not-a-date",
        url: "https://a.example/e/",
      },
    ],
    now,
  );

  assert.equal(result.length, 0);
});

test("buildHappeningItems uses url tiebreaker when start times are equal", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      {
        content_type: "event",
        start: "2099-06-01T12:00:00Z",
        url: "https://b.example/e/",
        title: "B",
      },
      {
        content_type: "event",
        start: "2099-06-01T12:00:00Z",
        url: "https://a.example/e/",
        title: "A",
      },
    ],
    now,
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].url, "https://a.example/e/");
});

// ─── Coverage: buildEventIcs with unparseable start (line 1283-1284) ─────────

test("buildEventIcs skips items with unparseable start date", () => {
  const ics = buildEventIcs([
    { url: "https://a.example/e/", title: "Bad", start: "not-a-date" },
    {
      url: "https://a.example/e2/",
      title: "Good",
      start: "2027-01-01T18:00:00Z",
    },
  ]);

  assert.doesNotMatch(ics, /Bad/);
  assert.match(ics, /Good/);
});

test("buildEventIcs returns empty VCALENDAR for empty input", () => {
  const ics = buildEventIcs([]);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /END:VCALENDAR/);
  assert.doesNotMatch(ics, /BEGIN:VEVENT/);
});

// ─── Coverage: fairTopicArticles null-item branch (line 582-583) ─────────────

test("fairTopicArticles skips null and non-object entries", () => {
  const result = fairTopicArticles(
    [
      null,
      "string",
      42,
      {
        content_type: "photograph",
        url: "https://a.example/1/",
        site_origin: "https://a.example",
        title: "A",
      },
    ],
    10,
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].url, "https://a.example/1/");
});

// ─── Coverage: buildHappeningItems non-string start/end (lines 1193-1194, 1206-1207) ─

test("buildHappeningItems skips items with non-string start", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      {
        content_type: "event",
        title: "Numeric start gathering",
        start: 42,
        url: "https://a.example/e/",
      },
    ],
    now,
  );
  assert.equal(result.length, 0);
});

test("buildHappeningItems treats non-string end as no end (ongoing check skipped)", () => {
  // start is in the past, end is a number (not string) → treated as no end → not ongoing
  const now = new Date("2026-06-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      {
        content_type: "event",
        start: "2026-01-01",
        end: 9999999999999,
        url: "https://a.example/e/",
      },
    ],
    now,
  );
  assert.equal(result.length, 0);
});

// ─── Coverage: buildHappeningItems sort diff !== 0 branch (line 1220-1221) ───

test("buildHappeningItems sorts by start date ascending", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      {
        content_type: "event",
        start: "2099-12-01T00:00:00Z",
        url: "https://a.example/later/",
        title: "Later",
      },
      {
        content_type: "event",
        start: "2099-03-01T00:00:00Z",
        url: "https://a.example/sooner/",
        title: "Sooner",
      },
    ],
    now,
  );
  assert.equal(result.length, 2);
  assert.equal(result[0].url, "https://a.example/sooner/");
  assert.equal(result[1].url, "https://a.example/later/");
});

// ─── Coverage: remaining branches ────────────────────────────────────────────

test("fairTopicArticles handles null items argument", () => {
  // Exercises `items || []` — items is null/undefined
  assert.deepEqual(fairTopicArticles(null, 10), []);
  assert.deepEqual(fairTopicArticles(undefined, 5), []);
});

test("fairTopicArticles groups items without string site_origin under empty key", () => {
  // Exercises `typeof item.site_origin === "string" ? item.site_origin : ""`
  const result = fairTopicArticles(
    [
      {
        content_type: "photograph",
        url: "https://a.example/1/",
        title: "A",
        site_origin: 42,
      },
    ],
    10,
  );
  assert.equal(result.length, 1);
});

test("showcaseKind handles non-array and falsy categories gracefully", () => {
  // Exercises `Array.isArray(categories) ? categories : []` and `cat || ""`
  assert.equal(showcaseKind("game", null), "games");
  assert.equal(showcaseKind("project", null), "project");
  assert.equal(showcaseKind("project", [null, undefined, ""]), "project");
});

test("buildMadeItems applies madeKind with non-array categories (falls back to [])", () => {
  // Exercises `Array.isArray(item.categories) ? item.categories : []` false branch
  const items = buildMadeItems(
    [
      {
        content_type: "project",
        url: "https://a.example/experiments/corkboard/",
        site_origin: "https://a.example",
        title: "Corkboard",
        summary: "A corkboard for notes and connecting threads.",
        image: "https://a.example/corkboard.webp",
        published_at: "2026-06-01T00:00:00.000Z",
        categories: "not-an-array",
      },
    ],
    10,
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].kind, "project");
});

test("buildMadeItems applies madeKind with array categories (truthy branch)", () => {
  // Exercises `Array.isArray(item.categories) ? item.categories : []` true branch
  const items = buildMadeItems(
    [
      {
        content_type: "project",
        url: "https://a.example/design/system/",
        site_origin: "https://a.example",
        title: "Design system",
        summary: "A public design system for product teams.",
        image: "https://a.example/design.webp",
        published_at: "2026-06-01T00:00:00.000Z",
        categories: ["design", "portfolio"],
      },
    ],
    10,
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].kind, "design");
});

test("buildHappeningItems accepts string now parameter (non-Date branch)", () => {
  // Exercises `now instanceof Date ? ... : Date.parse(String(now))`
  const result = buildHappeningItems(
    [
      {
        content_type: "event",
        title: "Future gathering",
        start: "2099-01-01",
        url: "https://a.example/e/",
      },
    ],
    "2026-11-01T00:00:00.000Z",
  );
  assert.equal(result.length, 1);
});

test("buildHappeningItems accepts null compactItems", () => {
  // Exercises `(compactItems || []).filter(...)`
  assert.deepEqual(buildHappeningItems(null), []);
  assert.deepEqual(buildHappeningItems(undefined), []);
});

test("buildHappeningItems treats empty-string end as no end (not ongoing)", () => {
  // start is past, end is "" → endStr = "" → endMs = NaN → not ongoing
  const now = new Date("2026-06-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      {
        content_type: "event",
        start: "2026-01-01",
        end: "",
        url: "https://a.example/e/",
      },
    ],
    now,
  );
  assert.equal(result.length, 0);
});

test("buildHappeningItems includes ongoing events (started but not yet ended)", () => {
  // start is in the past, end is in the future → ongoing → included
  // Exercises: endStr truthy (Date.parse branch), Number.isFinite(endMs) && endMs > nowMs = true
  const now = new Date("2026-06-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      {
        content_type: "event",
        start: "2026-03-01T00:00:00Z",
        end: "2026-12-31T00:00:00Z",
        url: "https://a.example/ongoing/",
        title: "Ongoing Show",
      },
    ],
    now,
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].url, "https://a.example/ongoing/");
});

test("buildHappeningItems sort handles items without url property", () => {
  // Exercises `left.url ?? ""` for both null and non-null url cases.
  // Three items with the same start force multiple comparisons covering both branches.
  const now = new Date("2026-01-01T00:00:00.000Z");
  const result = buildHappeningItems(
    [
      // url present first — one comparison has left.url non-null
      {
        content_type: "event",
        start: "2099-01-01T00:00:00Z",
        title: "C",
        url: "https://c.example/e/",
      },
      { content_type: "event", start: "2099-01-01T00:00:00Z", title: "B" },
      {
        content_type: "event",
        start: "2099-01-01T00:00:00Z",
        title: "A",
        url: "https://a.example/e/",
      },
    ],
    now,
  );
  assert.equal(result.length, 3);
});

test("buildEventIcs accepts custom prodId option", () => {
  // Exercises `options.prodId || default` when prodId is provided
  const ics = buildEventIcs(
    [
      {
        url: "https://a.example/e/",
        title: "E",
        start: "2027-01-01T18:00:00Z",
      },
    ],
    { prodId: "-//Custom//Feed//EN" },
  );
  assert.match(ics, /Custom/);
});

test("buildEventIcs uses title fallback when url is missing for uid", () => {
  // Exercises `item.url || item.title || dtstart` fallback in uid generation
  const ics = buildEventIcs([
    { title: "No URL Event", start: "2027-02-01T18:00:00Z" },
  ]);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /SUMMARY:No URL Event/);
});

test("buildEventIcs uses Event as title fallback when title is missing", () => {
  // Exercises `item.title || "Event"` fallback
  const ics = buildEventIcs([
    { url: "https://a.example/e/", start: "2027-03-01T18:00:00Z" },
  ]);
  assert.match(ics, /SUMMARY:Event/);
});

test("buildEventIcs emits LOCATION and ORGANIZER lines", () => {
  // Exercises venue path and organizer conditional (site_title present)
  const ics = buildEventIcs([
    {
      url: "https://a.example/e/",
      title: "With Venue",
      start: "2027-04-01T18:00:00Z",
      venue: "The Hall",
      site_title: "My Site",
      site_origin: "https://a.example",
    },
  ]);
  assert.match(ics, /LOCATION:The Hall/);
  assert.match(ics, /ORGANIZER/);
});

// ─── Coverage: isBareCreativeIndexUrl branches ───────────────────────────────

test("isBareCreativeIndexUrl returns false for URL with query params (lines 718-719)", () => {
  // Exercises `if ([...searchParams.keys()].length > 0) return false`
  assert.equal(
    isBareCreativeIndexUrl("https://a.example/gallery/?work=photo1"),
    false,
  );
});

test("isBareCreativeIndexUrl returns false for URL constructor throw (lines 727-728)", () => {
  // Exercises the catch block
  assert.equal(isBareCreativeIndexUrl("not::a::url"), false);
  assert.equal(isBareCreativeIndexUrl(null), false);
});

test("isBareCreativeIndexUrl returns true for bare creative index path", () => {
  assert.equal(isBareCreativeIndexUrl("https://a.example/gallery/"), true);
  assert.equal(isBareCreativeIndexUrl("https://a.example/work/"), true);
  assert.equal(isBareCreativeIndexUrl("https://a.example/photos/"), true);
});

test("isMadeContentItem excludes bare creative index URLs (lines 758-759)", () => {
  // item.url is a bare creative index → isBareCreativeIndexUrl → return false
  assert.equal(
    isShowcaseContentItem({
      content_type: "photograph",
      url: "https://a.example/gallery/",
    }),
    false,
  );
  // Query params avoid the bare-index check; album paths stay eligible.
  assert.equal(
    isShowcaseContentItem({
      content_type: "photograph",
      url: "https://a.example/photos/2014/?utm=1",
      title: "Photo album",
      image: "https://a.example/photos/2014/cover.jpg",
      summary: "A year album of photographs from the trail.",
    }),
    true,
  );
  // Individual gallery query cards are not Showcase photography.
  assert.equal(
    isShowcaseContentItem({
      content_type: "photograph",
      url: "https://a.example/gallery/?work=photo1",
      title: "Photo one",
      image: "https://a.example/gallery/photo1.jpg",
      summary: "A photograph from the gallery.",
    }),
    false,
  );
});

test("buildEventIcs uses location field when venue is absent", () => {
  // Exercises `else if (item.location)` branch (item has location but no venue)
  const ics = buildEventIcs([
    {
      url: "https://a.example/e/",
      title: "Location Only",
      start: "2027-05-01T18:00:00Z",
      location: "Brooklyn, NY",
    },
  ]);
  assert.match(ics, /LOCATION:Brooklyn, NY/);
});

// ─── Remaining views/lib.mjs coverage (lines 372-383, 762-803, 837-842, 882-885, 913-914, 1665-1666) ───

test("compactContentItem: source_feeds portfolio entry sets source_kind (L372-380)", () => {
  // source_feeds contains {type:"portfolio"} → feedIsPortfolio=true → compact.source_kind="portfolio"
  const result = compactContentItem(
    {
      identity: "url:https://a.example/p/",
      url: "https://a.example/p/",
      title: "Portfolio Item",
      summary: "",
      site_origin: "https://a.example",
      content_type: "project",
      published_at: "",
      source_feeds: [{ type: "portfolio" }, { type: "rss" }],
    },
    new Map(),
    [],
  );
  assert.equal(result.source_kind, "portfolio");
});

test("compactContentItem: source.kind non-portfolio string sets source_kind (L382-383)", () => {
  // source.kind is a non-empty string that is NOT "portfolio" → else if branch
  const result = compactContentItem(
    {
      identity: "url:https://a.example/blog/post/",
      url: "https://a.example/blog/post/",
      title: "A Blog Post",
      summary: "",
      site_origin: "https://a.example",
      content_type: "article",
      published_at: "",
      source: { kind: "activity" },
    },
    new Map(),
    [],
  );
  assert.equal(result.source_kind, "activity");
});

test("creativePathKind: maps known root paths to correct kinds (L762-803)", () => {
  // Each root segment yields the correct kind or "" for a non-creative root.
  assert.equal(
    creativePathKind("https://a.example/gallery/photo.jpg"),
    "photography",
  );
  assert.equal(creativePathKind("https://a.example/art/piece/"), "art");
  assert.equal(creativePathKind("https://a.example/comics/strip-1/"), "comics");
  assert.equal(creativePathKind("https://a.example/toys/widget/"), "project");
  assert.equal(creativePathKind("https://a.example/reels/clip/"), "video");
  assert.equal(
    creativePathKind("https://a.example/cssbattles/nov-1/"),
    "podcasts",
  );
  assert.equal(
    creativePathKind("https://a.example/study-hall/062/"),
    "education",
  );
  assert.equal(creativePathKind("https://a.example/music/track/"), "music");
  assert.equal(
    creativePathKind("https://a.example/podcasts/ep-1/"),
    "podcasts",
  );
  assert.equal(creativePathKind("https://a.example/podcast/ep-1/"), "podcasts");
  assert.equal(creativePathKind("https://a.example/videos/clip/"), "video");
  assert.equal(
    creativePathKind("https://joshozuna.com/film/kodak-ultramax"),
    "photography",
  );
  assert.equal(
    creativePathKind("https://joshozuna.com/film/kodak-portra"),
    "photography",
  );
  assert.equal(creativePathKind("https://a.example/games/pong/"), "games");
  assert.equal(creativePathKind("https://a.example/apps/myapp/"), "apps");
  assert.equal(
    creativePathKind("https://a.example/software/tool/"),
    "software",
  );
  assert.equal(creativePathKind("https://a.example/design/logo/"), "design");
  assert.equal(creativePathKind("https://a.example/books/novel/"), "books");
  assert.equal(creativePathKind("https://a.example/fiction/story/"), "books");
  assert.equal(creativePathKind("https://a.example/painting/oil-1/"), "art");
  assert.equal(creativePathKind("https://a.example/paintings/hub/"), "art");
  assert.equal(creativePathKind("https://a.example/guides/howto/"), "guides");
  // No creative root → "project" fallback (root is in CREATIVE_INDEX_ROOT but no specific match)
  assert.equal(
    creativePathKind("https://a.example/portfolio/case/"),
    "project",
  );
  // Root not in CREATIVE_INDEX_ROOT → ""
  assert.equal(creativePathKind("https://a.example/blog/post/"), "");
});

test("creativePathKind returns empty string for single-segment path (L756)", () => {
  // parts.length < 2 → early return "" (except painting hubs)
  assert.equal(creativePathKind("https://a.example/gallery/"), "");
  assert.equal(creativePathKind("https://a.example/painting/"), "art");
  assert.equal(creativePathKind("https://a.example/paintings/"), "art");
});

test("isMadeContentItem: article with creative child URL uses creativePathKind (L832-837)", () => {
  // content_type="article" → showcaseKindForItem hits line 832 (creativePathKind).
  // url has depth >= 2 under a creative root → creativePathKind returns "project" → L837.
  const item = {
    url: "https://a.example/experiments/my-exp/",
    content_type: "article",
    title: "My Experiment",
    summary: "A detailed experimental write-up.",
    published_at: "2026-06-01T00:00:00.000Z",
  };
  assert.equal(isMadeContentItem(item), true);
});

test("isPortfolioSourcedItem: source.kind portfolio path (L882-885)", () => {
  // item.source_kind is absent but item.source.kind === "portfolio" → line 882-885
  const item = {
    url: "https://a.example/p/",
    content_type: "project",
    source: { kind: "portfolio" },
  };
  assert.equal(isPortfolioSourcedItem(item), true);
});

test("isClientCaseStudyUrl: catch branch on invalid URL (L913-914)", () => {
  // Passing an invalid URL string forces new URL() to throw → catch returns false.
  assert.equal(isClientCaseStudyUrl("not a url"), false);
  assert.equal(isClientCaseStudyUrl("https://[bad]/work/case/"), false);
});

test("buildEventIcs: default prodId is used when options.prodId absent (L1665-1666)", () => {
  // No prodId option → ternary takes the false branch → default PRODID string used.
  const ics = buildEventIcs(
    [
      {
        url: "https://a.example/e/",
        title: "Default ProdId",
        start: "2027-06-01T18:00:00Z",
      },
    ],
    // No prodId option
  );
  assert.match(ics, /PRODID:-\/\/Joshternet\/\/Happening\/\/EN/);
});

test("creativePathKind: invalid URL triggers catch branch (L803-804)", () => {
  // new URL("not a url") throws → catch returns ""
  assert.equal(creativePathKind("not a url"), "");
  assert.equal(creativePathKind("https://[bad]/gallery/shot/"), "");
});

test("showcaseKindForItem: article with non-creative URL is not a project", () => {
  const kind = showcaseKindForItem({
    url: "https://a.example/blog/post/",
    content_type: "article",
  });
  assert.equal(kind, "other");
});

test("showcaseKindForItem: unrecognized type with non-creative URL returns other (L841-842)", () => {
  // content_type="link" → fromType="other" → fromPath="" → L842 return fromType = "other"
  const kind = showcaseKindForItem({
    url: "https://a.example/links/",
    content_type: "link",
  });
  assert.equal(kind, "other");
});

test("showcaseItemHasSubstance: yearOnly title with short summary returns false (L948-949)", () => {
  // title = "2022" (year-only) AND summary.length < 12 → returns false
  // Use a project so we don't need a poster.
  const item = {
    url: "https://a.example/p/2022/",
    content_type: "project",
    title: "2022",
    summary: "short",
  };
  assert.equal(isMadeContentItem(item), false);
});

test("showcaseKind: sheet_music content type returns sheet music (L690)", () => {
  // The case "sheet_music" branch returns "sheet music".
  assert.equal(showcaseKind("sheet_music"), "sheet music");
});

test("showcaseItemHasSubstance: sheet music with local /assets/ image returns true (L949-955 via L951)", () => {
  // kind = "sheet music" → checks hasHttpsPoster (false) OR local /assets/ image (true).
  // The /assets/ path short-circuits the || to true (line 951), line 952 not evaluated.
  const item = {
    url: "https://a.example/sheet/",
    content_type: "sheet_music",
    title: "Waltz",
    summary: "",
    image: "/assets/scores/waltz-preview.png",
  };
  assert.equal(showcaseItemHasSubstance(item), true);
});

test("showcaseItemHasSubstance: sheet music with no image but long title returns true (L952)", () => {
  // kind = "sheet music" → hasHttpsPoster false, image not /assets/ → L952: title.length >= 8 → true.
  const item = {
    url: "https://a.example/sheet/",
    content_type: "sheet_music",
    title: "Beethoven", // 9 chars >= 8
    summary: "",
    // no image
  };
  assert.equal(showcaseItemHasSubstance(item), true);
});

test("buildEventIcs: item without url or title falls back to dtstart for UID (L1692-1693)", () => {
  // No url, no title → uidBase = dtstart (the else fallback branch).
  const ics = buildEventIcs([
    {
      start: "2027-07-04T12:00:00Z",
      // No url, no title
    },
  ]);
  // UID should be based on dtstart
  assert.match(ics, /UID:/);
  assert.match(ics, /DTSTART:20270704T120000Z/);
});

test('creativePathKind: null url uses || "" fallback and triggers catch (L754 false branch)', () => {
  // null → url || "" → "" → new URL("") throws → catch → return "".
  assert.equal(creativePathKind(null), "");
  assert.equal(creativePathKind(undefined), "");
});

test('isBareCreativeIndexUrl: root-only URL triggers || "/" fallback (L864 false branch)', () => {
  // pathname="/" → replace trailing slashes → "" (falsy) → || "/" fires → path="/".
  // parts = [] → length !== 1 → returns false.
  assert.equal(isBareCreativeIndexUrl("https://example.com/"), false);
});

test('isClientCaseStudyUrl: null url uses || "" fallback and triggers catch (L910 false branch)', () => {
  // null → url || "" → "" → new URL("") throws → catch → return false.
  assert.equal(isClientCaseStudyUrl(null), false);
  assert.equal(isClientCaseStudyUrl(undefined), false);
});

test("buildMadeItems: item with non-string site_origin uses empty-string key (L1072 false branch)", () => {
  // typeof item.site_origin !== "string" → false branch → key = "" (L1072).
  const items = buildMadeItems([
    {
      url: "https://external.example/gallery/portrait/",
      content_type: "article",
      title: "Portrait Session",
      summary: "A wonderful portrait session",
      image: "https://external.example/images/portrait.jpg",
      site_origin: null, // non-string → false branch at L1072
    },
  ]);
  // The item is eligible and should be included in the result.
  assert.ok(items.length > 0);
});

test("buildMadeItems: non-string url is skipped in siblingUrls mapping", () => {
  // typeof item?.url === "string" is false → empty sibling entry, filtered out.
  const items = buildMadeItems([
    {
      url: null,
      content_type: "article",
      title: "No Url Work",
      summary: "Missing url should not break eligibility mapping",
      image: "https://external.example/images/x.jpg",
      site_origin: "https://external.example",
      published_at: "2026-10-20T12:00:00.000Z",
    },
    {
      url: "https://external.example/gallery/ok/",
      content_type: "article",
      title: "Ok Work",
      summary: "Has a real url",
      image: "https://external.example/images/ok.jpg",
      site_origin: "https://external.example",
      published_at: "2026-10-20T12:00:00.000Z",
    },
  ]);
  assert.ok(items.every((item) => typeof item.url === "string"));
});

test("buildEventIcs: non-array first arg uses [] fallback (L1680 false branch)", () => {
  // Array.isArray(null) = false → false branch → items = [].
  const ics = buildEventIcs(null);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.doesNotMatch(ics, /BEGIN:VEVENT/);
});

test("buildEventIcs: item with no start field uses empty dtstart (L1691 false branch)", () => {
  // item.start is undefined → false branch → dtstart = "" → !dtstart → continue (item skipped).
  const ics = buildEventIcs([
    {
      url: "https://a.example/event/",
      title: "No Start Event",
      // No start field
    },
  ]);
  // Item skipped because dtstart is empty.
  assert.doesNotMatch(ics, /BEGIN:VEVENT/);
});

test("buildEventIcs: item with site_title but no site_origin uses empty siteOrigin (L1748 false branch)", () => {
  // organizer = site_title (truthy), site_origin is absent → false branch → siteOrigin = "".
  const ics = buildEventIcs([
    {
      url: "https://a.example/event/",
      title: "My Event",
      start: "2027-08-01T19:00:00Z",
      site_title: "My Concert Hall",
      // No site_origin
    },
  ]);
  // ORGANIZER line uses site_title as CN with empty URL.
  assert.match(ics, /ORGANIZER;CN=My Concert Hall:/);
});

test("isCreativeSeriesHubUrl excludes WWO hub when day toys exist", () => {
  const hub = "https://joshuamorris.info/experiments/weird-web-october-2026/";
  const days = [
    "https://joshuamorris.info/experiments/weird-web-october-2026/analog/",
    "https://joshuamorris.info/experiments/weird-web-october-2026/fake/",
    "https://joshuamorris.info/experiments/weird-web-october-2026/organic/",
    "https://joshuamorris.info/experiments/weird-web-october-2026/plastic/",
    "https://joshuamorris.info/experiments/weird-web-october-2026/reveal/",
    "https://joshuamorris.info/experiments/weird-web-october-2026/sheet/",
    "https://joshuamorris.info/experiments/weird-web-october-2026/skeuomorphism/",
    "https://joshuamorris.info/experiments/weird-web-october-2026/spark/",
  ];
  const corkboard = {
    content_type: "article",
    url: "https://joshuamorris.info/experiments/corkboard/",
    site_origin: "https://joshuamorris.info",
    title: "Corkboard",
    summary: "A corkboard for notes and pins in the browser.",
    published_at: "2026-06-01T00:00:00.000Z",
  };
  const modelViewer = {
    content_type: "article",
    url: "https://joshuamorris.info/experiments/model-viewer/",
    site_origin: "https://joshuamorris.info",
    title: "Model viewer",
    summary: "Inspect Trion figures in the browser.",
    published_at: "2026-06-01T00:00:00.000Z",
  };
  const hubItem = {
    content_type: "collection",
    url: hub,
    site_origin: "https://joshuamorris.info",
    title: "Weird Web October 2026",
    summary: "Eight daily toys for Weird Web October.",
  };
  const dayItems = days.map((url, index) => ({
    content_type: "article",
    url,
    site_origin: "https://joshuamorris.info",
    title: `Day toy ${index + 1}`,
    summary: "A Weird Web October day experiment with enough summary text.",
    published_at: "2026-10-01T00:00:00.000Z",
  }));

  const items = buildMadeItems(
    [hubItem, corkboard, modelViewer, ...dayItems],
    36,
  );

  assert.equal(
    items.some((item) => item.url === hub),
    false,
    "series hub must not appear",
  );
  // Same-origin project toys are origin-capped (2) so one experiment series
  // cannot fill Showcase Projects alone.
  const joshProjects = items.filter(
    (item) =>
      item.site_origin === "https://joshuamorris.info" &&
      item.kind === "project",
  );
  assert.equal(joshProjects.length, SHOWCASE_MAX_PER_ORIGIN_PER_KIND);
  assert.ok(
    joshProjects.every(
      (item) =>
        days.includes(String(item.url)) ||
        item.url === corkboard.url ||
        item.url === modelViewer.url,
    ),
  );
});

test("isPhotoAggregatorUrl excludes View All Photos hubs", () => {
  assert.equal(
    isMadeContentItem({
      content_type: "photograph",
      url: "https://joshbeard.com/photos/all/",
      title: "View All Photos",
      summary: "A single index of every photo from every album.",
      image: "https://joshbeard.com/assets/img/cover.png",
    }),
    false,
  );
});

test("isMadeContentItem: article off a creative path stays out of Showcase", () => {
  const item = {
    content_type: "article",
    url: "https://a.example/writings/sample-model/",
    site_origin: "https://a.example",
    title: "Sample model write-up",
    summary: "Viewer controls",
    image: "https://a.example/profile.jpg",
    source_kind: "rss",
  };
  assert.equal(isMadeContentItem(item), false);
  assert.equal(showcaseKindForItem(item), "other");
});

test("buildMadeItems omits title-echo summaries", () => {
  const items = buildMadeItems([
    {
      content_type: "photograph",
      url: "https://joshbeard.com/photos/2014/",
      site_origin: "https://joshbeard.com",
      title: "My Photos from 2014",
      summary: "My Photos from 2014",
      image: "https://joshbeard.com/photos/2014/cover.jpg",
    },
  ]);
  assert.equal(items[0].summary, "");
});

test("buildMadeItems caps year photo albums per origin when uncapped", () => {
  const years = [
    2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025,
    2026,
  ];
  const photos = years.map((year) => ({
    content_type: "photograph",
    url: `https://joshbeard.com/photos/${year}/`,
    site_origin: "https://joshbeard.com",
    title: `My Photos from ${year}`,
    summary: `An assortment of photos from ${year}`,
    image: `https://joshbeard.com/photos/${year}/cover.jpg`,
  }));
  const items = buildMadeItems(photos);
  assert.equal(SHOWCASE_MAX_PER_ORIGIN_PER_KIND, 2);
  assert.equal(items.length, SHOWCASE_MAX_PER_ORIGIN_PER_KIND);
  assert.ok(
    items.every((item) => /\/photos\/202[56]\//.test(String(item.url))),
  );
  assert.equal(
    items.some((item) => /\/photos\/all\//.test(String(item.url))),
    false,
  );
  // Undated year albums still sort newest-looking URL first, then origin-cap.
  assert.match(String(items[0].url), /\/photos\/2026\/$/);
  assert.match(String(items[1].url), /\/photos\/2025\/$/);
});

test("publisherDisplayTitle lifts Chris Minnick from self-intro when title is host", () => {
  assert.equal(
    publisherDisplayTitle(
      {
        title: "www.chrisminnick.com",
        domain: "www.chrisminnick.com",
        description:
          "I’m Chris Minnick. I’ve written more than twenty books, including a shelf of For Dummies titles.",
      },
      "https://www.chrisminnick.com",
    ),
    "Chris Minnick",
  );
  assert.equal(
    publisherDisplayTitle(
      {
        title: "Chris Minnick",
        domain: "www.chrisminnick.com",
        description: "I’m Chris Minnick.",
      },
      "https://www.chrisminnick.com",
    ),
    "Chris Minnick",
  );
  assert.equal(
    publisherDisplayTitle(null, "https://a.example"),
    "https://a.example",
  );
  assert.equal(publisherDisplayTitle("nope", ""), "");
  assert.equal(publisherDisplayTitle({}, ""), "");
  assert.equal(
    publisherDisplayTitle(
      {
        title: "www.chrisminnick.com",
        domain: "",
        description:
          "I’m Chris Minnick. I’ve written more than twenty books, including a shelf of For Dummies titles.",
      },
      "https://www.chrisminnick.com",
    ),
    "Chris Minnick",
  );
  assert.equal(
    contentTitleDedupeKey("<b>4 Hours</b> for This Tiny Result?!"),
    "4 hours for this tiny result",
  );
});

test("dedupeCrosspostedContentItems prefers the written post over a same-title episode", () => {
  assert.deepEqual(dedupeCrosspostedContentItems(null), []);
  const kept = dedupeCrosspostedContentItems([
    null,
    {
      content_type: "podcast_episode",
      url: "https://www.youtube.com/watch?v=tiny",
      site_origin: "https://www.chrisminnick.com",
      title: "4 Hours for This Tiny Result?!",
      image: "https://i.ytimg.com/vi/tiny/hqdefault.jpg",
      published_at: "2026-11-02T12:00:00.000Z",
    },
    {
      content_type: "article",
      url: "https://www.chrisminnick.com/blog/4-hours/",
      site_origin: "https://www.chrisminnick.com",
      title: "4 Hours for This Tiny Result?!",
      published_at: "2026-11-02T12:00:00.000Z",
    },
    {
      content_type: "article",
      url: "https://www.chrisminnick.com/blog/4-hours-again/",
      site_origin: "https://www.chrisminnick.com",
      title: "4 Hours for This Tiny Result?!",
    },
    {
      content_type: "article",
      url: "https://other.example/posts/unique/",
      site_origin: "https://other.example",
      title: "Unique Post",
      published_at: "2026-11-01T12:00:00.000Z",
    },
  ]);
  assert.equal(kept.length, 2);
  assert.ok(
    kept.some(
      (item) =>
        item.content_type === "article" &&
        item.url === "https://www.chrisminnick.com/blog/4-hours/",
    ),
  );
  assert.equal(
    kept.some((item) => item.url === "https://www.youtube.com/watch?v=tiny"),
    false,
  );
  assert.ok(
    kept.some((item) => item.url === "https://other.example/posts/unique/"),
  );
  const videoWins = dedupeCrosspostedContentItems([
    {
      content_type: "note",
      url: "https://a.example/notes/same/",
      site_origin: "https://a.example",
      title: "Same Clip",
      image: "/local.jpg",
    },
    {
      content_type: "video",
      url: "https://www.youtube.com/watch?v=same",
      site_origin: "https://a.example",
      title: "Same Clip",
    },
  ]);
  assert.equal(videoWins.length, 1);
  assert.equal(videoWins[0].content_type, "note");
  // Missing content_type uses the neutral score arm and loses to writing.
  const typelessWins = dedupeCrosspostedContentItems([
    {
      url: "https://a.example/typeless/",
      site_origin: "https://a.example",
      title: "Typeless Piece",
    },
    {
      content_type: "article",
      url: "https://a.example/typeless-article/",
      site_origin: "https://a.example",
      title: "Typeless Piece",
    },
  ]);
  assert.equal(typelessWins.length, 1);
  assert.equal(typelessWins[0].url, "https://a.example/typeless-article/");
  const typedAnnouncementLoses = dedupeCrosspostedContentItems([
    {
      content_type: "episode_announcement",
      url: "https://a.example/blog/out-now/",
      site_origin: "https://a.example",
      title: "Office hours",
      summary: "A short note that the recording is posted.",
    },
    {
      content_type: "video",
      url: "https://www.youtube.com/watch?v=office1",
      site_origin: "https://a.example",
      title: "Office hours",
    },
  ]);
  assert.equal(typedAnnouncementLoses.length, 1);
  assert.equal(typedAnnouncementLoses[0].content_type, "video");
  const announcementLoses = dedupeCrosspostedContentItems([
    {
      content_type: "article",
      url: "https://a.example/blog/new-episode/",
      site_origin: "https://a.example",
      title: "New episode: Same Clip",
      summary: "Watch the video",
    },
    {
      content_type: "podcast_episode",
      url: "https://www.youtube.com/watch?v=announce",
      site_origin: "https://a.example",
      title: "New episode: Same Clip",
    },
  ]);
  assert.equal(announcementLoses.length, 1);
  assert.equal(announcementLoses[0].content_type, "podcast_episode");
  const sameVideo = dedupeCrosspostedContentItems([
    {
      content_type: "podcast_episode",
      url: "https://www.youtube.com/watch?v=sameid1",
      site_origin: "https://a.example",
      title: "Podcast cut",
    },
    {
      content_type: "video",
      url: "https://youtu.be/sameid1",
      site_origin: "https://a.example",
      title: "Video cut",
    },
  ]);
  assert.equal(sameVideo.length, 1);
  assert.equal(sameVideo[0].content_type, "podcast_episode");
});

test("fairPerOriginLimit keeps at most N items per origin", () => {
  assert.equal(ACTIVITY_MAX_PER_ORIGIN, 2);
  const limited = fairPerOriginLimit(
    [
      { url: "https://a.example/1", site_origin: "https://a.example" },
      { url: "https://a.example/2", site_origin: "https://a.example" },
      { url: "https://a.example/3", site_origin: "https://a.example" },
      { url: "https://b.example/1", site_origin: "https://b.example" },
      null,
    ],
    2,
  );
  assert.deepEqual(
    limited.map((item) => item.url),
    ["https://a.example/1", "https://a.example/2", "https://b.example/1"],
  );
  assert.equal(fairPerOriginLimit(null, 2).length, 0);
  assert.equal(
    fairPerOriginLimit(
      [{ url: "https://a.example/1", site_origin: "https://a.example" }],
      0,
    ).length,
    1,
  );
  assert.equal(
    publisherDisplayTitle(
      { title: "", domain: "a.example", description: "" },
      "https://a.example",
    ),
    "a.example",
  );
  assert.equal(
    publisherDisplayTitle({
      title: "ForwardBias.dev",
      domain: "forwardbias.dev",
    }),
    "ForwardBias.dev",
  );
  assert.equal(
    publisherDisplayTitle({
      title: "Joshternet",
      domain: "joshternet.org",
      description: "A network of independent websites.",
    }),
    "Joshternet",
  );
  assert.deepEqual(
    dedupeCrosspostedContentItems([
      {
        content_type: "project",
        url: "https://a.example/toys/a/",
        site_origin: "https://a.example",
        title: "Same Toy",
      },
      {
        content_type: "project",
        url: "https://a.example/toys/b/",
        site_origin: "https://a.example",
        title: "Same Toy",
        image: "https://cdn.example/a.jpg",
      },
      {
        content_type: "article",
        url: "https://a.example/no-title/",
        site_origin: "https://a.example",
        title: "",
      },
      {
        content_type: "article",
        url: "https://orphan.example/x/",
        title: "No Origin",
      },
    ]).map((item) => item.url),
    [
      "https://a.example/toys/b/",
      "https://a.example/no-title/",
      "https://orphan.example/x/",
    ],
  );
});

test("compareShowcaseRecency prefers newer published_at then newer URL", () => {
  assert.ok(
    compareShowcaseRecency(
      {
        url: "https://a.example/old",
        published_at: "2026-01-01T00:00:00.000Z",
      },
      {
        url: "https://a.example/new",
        published_at: "2026-10-01T00:00:00.000Z",
      },
    ) > 0,
  );
  assert.ok(
    compareShowcaseRecency(
      { url: "https://a.example/photos/2014/" },
      { url: "https://a.example/photos/2026/" },
    ) > 0,
  );
  // Missing urls exercise the `|| ""` tiebreaker branches.
  assert.equal(
    compareShowcaseRecency(
      { published_at: "2026-01-01T00:00:00.000Z" },
      { published_at: "2026-01-01T00:00:00.000Z" },
    ),
    0,
  );
});

test("compareShowcaseRecency: dated beats undated crawl-time observed_at", () => {
  assert.ok(
    compareShowcaseRecency(
      {
        url: "https://joshuadrake.org/projects/turboelectriccessna",
        kind: "project",
        source_kind: "portfolio",
        observed_at: "2026-11-02T15:29:16.095Z",
      },
      {
        url: "https://example.org/recent-project",
        published_at: "2026-10-01T00:00:00.000Z",
        observed_at: "2026-11-02T15:29:16.095Z",
      },
    ) > 0,
  );
  assert.ok(
    compareShowcaseRecency(
      {
        url: "https://example.org/recent-project",
        published_at: "2026-10-01T00:00:00.000Z",
      },
      {
        url: "https://joshuadrake.org/projects/turboelectriccessna",
        kind: "project",
        source_kind: "portfolio",
        observed_at: "2026-11-02T15:29:16.095Z",
      },
    ) < 0,
  );
  assert.ok(
    compareShowcaseRecency(
      {
        url: "https://a.example/older-undated",
        observed_at: "2026-10-01T00:00:00.000Z",
      },
      {
        url: "https://a.example/newer-undated",
        observed_at: "2026-11-01T00:00:00.000Z",
      },
    ) > 0,
  );
});

test("isVisitorFacingContentItem: 14-day writing, observed_at, and creative sources", () => {
  const now = "2026-11-02T12:00:00.000Z";
  assert.equal(isVisitorFacingContentItem(null, now), false);
  assert.equal(
    isVisitorFacingContentItem(
      {
        url: "https://a.example/old",
        content_type: "article",
        published_at: "2026-09-01T00:00:00.000Z",
      },
      now,
    ),
    false,
  );
  assert.equal(
    isVisitorFacingContentItem(
      {
        url: "https://a.example/recent",
        content_type: "article",
        observed_at: "2026-10-25T00:00:00.000Z",
      },
      now,
    ),
    true,
  );
  assert.equal(
    isVisitorFacingContentItem(
      {
        url: "https://a.example/shelf",
        content_type: "article",
        source_kind: "creative-projects-shelf",
      },
      now,
    ),
    true,
  );
  assert.equal(
    isVisitorFacingContentItem(
      {
        url: "https://a.example/home",
        content_type: "article",
        source: { kind: "creative-homepage" },
      },
      now,
    ),
    true,
  );
});

test("compareShowcaseRecency: undated portfolio projects ignore crawl observed_at", () => {
  assert.equal(isShowcasePortfolioProject(null), false);
  assert.equal(isShowcasePortfolioProject("project"), false);
  assert.equal(
    isShowcasePortfolioProject({ kind: "project", url: "https://a.example/p" }),
    true,
  );
  assert.equal(
    isShowcasePortfolioProject({
      content_type: "project",
      url: "https://a.example/p",
    }),
    true,
  );
  assert.equal(
    isShowcasePortfolioProject({
      page_role: "project",
      url: "https://a.example/p",
    }),
    true,
  );
  assert.equal(
    isShowcasePortfolioProject({
      source_kind: "portfolio",
      url: "https://a.example/p",
    }),
    true,
  );

  const undatedProject = {
    url: "https://joshuadrake.org/projects/server",
    kind: "project",
    content_type: "project",
    page_role: "project",
    source_kind: "portfolio",
    observed_at: "2026-11-02T23:00:00.000Z",
  };
  const datedOlder = {
    url: "https://example.org/dated-essay",
    published_at: "2023-01-01T00:00:00.000Z",
    observed_at: "2026-01-01T00:00:00.000Z",
  };
  const undatedGame = {
    url: "https://example.org/games/fresh-undated",
    content_type: "game",
    observed_at: "2026-10-01T00:00:00.000Z",
  };
  const datedProjectNewerObs = {
    url: "https://example.org/projects/newer-obs",
    kind: "project",
    published_at: "2023-01-01T00:00:00.000Z",
    observed_at: "2026-06-01T00:00:00.000Z",
  };
  const datedProjectOlderObs = {
    url: "https://example.org/projects/older-obs",
    kind: "project",
    published_at: "2023-01-01T00:00:00.000Z",
    observed_at: "2026-01-01T00:00:00.000Z",
  };
  const datedProjectNoObs = {
    url: "https://example.org/projects/no-obs",
    content_type: "project",
    published_at: "2023-01-01T00:00:00.000Z",
  };

  assert.ok(
    compareShowcaseRecency(undatedProject, datedOlder) > 0,
    "undated project must not outrank a dated 2023 work via crawl time",
  );
  assert.ok(
    compareShowcaseRecency(datedOlder, undatedProject) < 0,
    "dated 2023 work ranks before undated project",
  );
  assert.ok(
    compareShowcaseRecency(undatedProject, undatedGame) > 0,
    "undated project ignores observed_at and sorts after undated non-project",
  );
  assert.ok(
    compareShowcaseRecency(undatedGame, undatedProject) < 0,
    "undated non-project with observed_at ranks before undated project",
  );
  assert.ok(
    compareShowcaseRecency(datedProjectOlderObs, datedProjectNewerObs) > 0,
    "dated projects still use observed_at when published_at ties",
  );
  assert.ok(
    compareShowcaseRecency(datedProjectNoObs, datedProjectNewerObs) > 0,
    "dated project without observed_at sorts after one with observed_at",
  );
});

test("compactContentItem clears title-echo summaries", () => {
  const sites = new Map([
    ["https://joshbeard.com", { title: "Josh Beard", domain: "joshbeard.com" }],
  ]);
  const compact = compactContentItem(
    {
      url: "https://joshbeard.com/photos/2014/",
      site_origin: "https://joshbeard.com",
      title: "My Photos from 2014",
      summary: "My Photos from 2014",
      content_type: "photograph",
      image: "https://joshbeard.com/photos/2014/cover.jpg",
    },
    sites,
    new Set(),
  );
  assert.equal(compact.summary, "");
});

test("isPhotoAggregatorUrl catch and non-photo roots", () => {
  assert.equal(isPhotoAggregatorUrl("not a url"), false);
  assert.equal(isPhotoAggregatorUrl("https://a.example/work/all/"), false);
  assert.equal(isPhotoAggregatorUrl("https://a.example/photos/"), false);
});

test("isCreativeSeriesHubUrl returns false without children or bad urls", () => {
  assert.equal(
    isCreativeSeriesHubUrl("https://a.example/experiments/corkboard/", [
      "https://a.example/experiments/model-viewer/",
    ]),
    false,
  );
  assert.equal(isCreativeSeriesHubUrl("not a url", []), false);
  assert.equal(
    isCreativeSeriesHubUrl("https://a.example/experiments/series/", null),
    false,
  );
});

test("isPhotoAggregatorUrl accepts view-all album slug", () => {
  assert.equal(
    isPhotoAggregatorUrl("https://joshbeard.com/photos/view-all/"),
    true,
  );
});

test("isMadeContentItem uses siblingUrls option for series hubs", () => {
  const hub = {
    content_type: "collection",
    url: "https://joshuamorris.info/experiments/weird-web-october-2026/",
    title: "Weird Web October 2026",
    summary: "Eight daily toys for Weird Web October.",
    published_at: "2026-10-01T00:00:00.000Z",
  };
  assert.equal(
    isMadeContentItem(hub, {
      siblingUrls: [
        "https://joshuamorris.info/experiments/weird-web-october-2026/analog/",
      ],
    }),
    false,
  );
  assert.equal(isMadeContentItem(hub, { siblingUrls: [] }), true);
});

test("isCreativeSeriesHubUrl skips unparseable siblings", () => {
  assert.equal(
    isCreativeSeriesHubUrl("https://a.example/experiments/series/", [
      "not a url",
      "https://a.example/experiments/other/leaf/",
    ]),
    false,
  );
  assert.equal(
    isCreativeSeriesHubUrl("https://a.example/experiments/series/", [
      "https://a.example/experiments/series/day-one/",
    ]),
    true,
  );
});

test("isPhotoAggregatorUrl covers galleries/everything", () => {
  assert.equal(
    isPhotoAggregatorUrl("https://a.example/galleries/everything/"),
    true,
  );
});

test("isPhotoAggregatorUrl covers each photo root and aggregator slug", () => {
  for (const root of [
    "gallery",
    "galleries",
    "albums",
    "photography",
    "photos",
  ]) {
    assert.equal(
      isPhotoAggregatorUrl(`https://a.example/${root}/all/`),
      true,
      root,
    );
  }
  assert.equal(isPhotoAggregatorUrl("https://a.example/photos/viewall/"), true);
  assert.equal(isPhotoAggregatorUrl("https://a.example/photos/index/"), true);
  assert.equal(isPhotoAggregatorUrl("https://a.example/photos/2024/"), false);
});

test("isCreativeSeriesHubUrl rejects non-creative two-segment paths", () => {
  assert.equal(
    isCreativeSeriesHubUrl("https://a.example/blog/series/", [
      "https://a.example/blog/series/one/",
    ]),
    false,
  );
});

test("pathnameParts empty url via isNamedRootProjectUrl", () => {
  assert.equal(isNamedRootProjectUrl(""), false);
  assert.equal(isNamedRootProjectUrl(null), false);
});

test("compactContentItem keeps distinct summaries", () => {
  const sites = new Map([
    ["https://joshbeard.com", { title: "Josh Beard", domain: "joshbeard.com" }],
  ]);
  const compact = compactContentItem(
    {
      url: "https://joshbeard.com/photos/2016/",
      site_origin: "https://joshbeard.com",
      title: "My Photos from 2016",
      summary: "Including hikes around Colorado",
      content_type: "photograph",
      image: "https://joshbeard.com/photos/2016/cover.jpg",
    },
    sites,
    new Set(),
  );
  assert.match(String(compact.summary), /Colorado/);
});

test("isMadeContentItem without options uses empty sibling list", () => {
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://a.example/experiments/corkboard/",
      title: "Corkboard",
      summary: "A corkboard for notes and pins in the browser.",
      published_at: "2026-06-01T00:00:00.000Z",
    }),
    true,
  );
});

test("isPhotoAggregatorUrl falsy url uses empty-string fallback", () => {
  assert.equal(isPhotoAggregatorUrl(null), false);
  assert.equal(isPhotoAggregatorUrl(undefined), false);
  assert.equal(isPhotoAggregatorUrl(""), false);
});

test("buildMadeItems accepts imaged photograph with empty title", () => {
  const items = buildMadeItems([
    {
      content_type: "photograph",
      url: "https://joshbeard.com/photos/2014/",
      site_origin: "https://joshbeard.com",
      title: "",
      summary: "Cover photo album",
      image: "https://joshbeard.com/photos/2014/cover.jpg",
    },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "");
});

test("Showcase photography/art keeps albums and drops individual image pages", () => {
  assert.equal(
    isPhotoOrArtCollectionUrl("https://joshbeard.com/photos/2014/"),
    true,
  );
  assert.equal(
    isIndividualPhotoOrArtWorkUrl(
      "https://joshbeard.com/photos/2017/20170513-finch-lake-1_jpg.html",
    ),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "photograph",
      url: "https://joshbeard.com/photos/2014/",
      title: "My Photos from 2014",
      summary: "An assortment of photos from 2014",
      image: "https://joshbeard.com/photos/2014/cover.jpg",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "photograph",
      url: "https://joshbeard.com/photos/2017/20170513-finch-lake-1_jpg.html",
      title: "Finch Lake, Allenspark, Colorado. May 13, 2017.",
      summary: "A single photo page must not become a Showcase card",
      image: "https://joshbeard.com/photos/2017/20170513-finch-lake-1.jpg",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "visual_artwork",
      url: "https://a.example/art/summer-show/piece-3/",
      title: "Piece three from the summer show",
      summary: "Individual artwork under an art collection",
      image: "https://a.example/art/summer-show/piece-3.jpg",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "visual_artwork",
      url: "https://a.example/art/summer-show/",
      title: "Summer show",
      summary: "A collection of illustrations from the summer show",
      image: "https://a.example/art/summer-show/cover.jpg",
    }),
    true,
  );

  const made = buildMadeItems([
    {
      content_type: "photograph",
      url: "https://joshbeard.com/photos/2026/",
      title: "My Photos from 2026",
      summary: "Year album",
      image: "https://joshbeard.com/photos/2026/cover.jpg",
    },
    {
      content_type: "photograph",
      url: "https://joshbeard.com/photos/2026/IMG_1548_jpeg.html",
      title: "A single frame from 2026",
      summary: "Individual photo HTML page",
      image: "https://joshbeard.com/photos/2026/IMG_1548.jpeg",
    },
  ]);
  assert.equal(made.length, 1);
  assert.match(String(made[0].url), /\/photos\/2026\/$/);
});

test("isMadeContentItem rejects identity nav topics notes reading webrings feeds", () => {
  const poster = "https://example.com/og.png";
  const chrome = [
    "https://joshbeard.com/me/",
    "https://joshua.seigler.net/links/",
    "https://joshuamorris.info/buttons/",
    "https://joshbeard.com/more/",
    "https://joshghent.com/referrals",
    "https://joshua.seigler.net/now/",
    "https://joshuamorris.info/uses/",
    "https://joshuamorris.info/dedication/",
    "https://joshuamorris.info/topics/video-games/",
    "https://joshuamorris.info/notes/2026/07/",
    "https://joshuamorris.info/reading/",
    "https://example.com/webrings/",
    "https://example.com/rss.xml",
    "https://example.com/posts/",
  ];

  for (const url of chrome) {
    assert.equal(
      isMadeContentItem({
        content_type: "project",
        url,
        title: "Chrome page with a long enough title",
        summary:
          "A summary that is definitely long enough for substance checks",
        image: poster,
      }),
      false,
      url,
    );
  }
});

test("compactContentItem preserves page_role for Showcase writing gate", () => {
  const sites = new Map([
    [
      "https://joshghent.com",
      {
        origin: "https://joshghent.com",
        domain: "joshghent.com",
        title: "Josh Ghent",
      },
    ],
  ]);
  const compact = compactContentItem(
    {
      url: "https://joshghent.com/created-my-own-status-page/",
      title: "Status page",
      summary: "Built a status page",
      content_type: "project",
      page_role: "article",
      site_origin: "https://joshghent.com",
      source: { kind: "creative-homepage" },
    },
    sites,
    new Set(),
  );
  assert.equal(compact.page_role, "article");
  assert.equal(compact.source_kind, "creative-homepage");
});

test("compactContentItem keeps local activity poster paths", () => {
  const compact = compactContentItem(
    {
      url: "https://themorning.app/",
      site_origin: "https://joshgr.com",
      title: "The Morning App",
      content_type: "project",
      image: "/assets/activity/posters/abc123.webp",
    },
    new Map([
      ["https://joshgr.com", { title: "Josh Grant", domain: "joshgr.com" }],
    ]),
    new Set(),
  );

  assert.equal(compact?.image, "/assets/activity/posters/abc123.webp");
  assert.equal(compact?.image_origin, "");
});

test("isMadeContentItem requires creative-directory URLs for projects", () => {
  assert.equal(isSiteHomeUrl("https://joshmuller.ca/"), true);
  assert.equal(
    isMemberSiteHomeItem({
      url: "https://joshmuller.ca/",
      site_origin: "https://joshmuller.ca",
    }),
    true,
  );
  assert.equal(
    isMemberSiteHomeItem({
      url: "https://themorning.app/",
      site_origin: "https://joshgr.com",
    }),
    false,
  );
  assert.equal(
    isExternalShelfProject({
      url: "https://themorning.app/",
      site_origin: "https://joshgr.com",
      source_kind: "creative-homepage-shelf",
    }),
    true,
  );
  assert.equal(
    isExternalShelfProject({
      url: "https://joshgr.com/wizardly-words/",
      site_origin: "https://joshgr.com",
      source_kind: "creative-homepage-shelf",
    }),
    false,
  );
  assert.equal(
    isExternalShelfProject({
      url: "https://themorning.app/",
      site_origin: "https://joshgr.com",
      source_kind: "creative-homepage",
    }),
    false,
  );
  assert.equal(isExternalShelfProject(null), false);
  assert.equal(isExternalShelfProject("x"), false);
  assert.equal(
    isExternalShelfProject({
      url: 42,
      site_origin: "https://joshgr.com",
      source_kind: "creative-homepage-shelf",
    }),
    false,
  );
  assert.equal(
    isExternalShelfProject({
      url: "https://themorning.app/",
      site_origin: "https://exa mple.com",
      source_kind: "creative-homepage-shelf",
    }),
    false,
  );
  assert.equal(isMemberSiteHomeItem(null), false);
  assert.equal(
    isMemberSiteHomeItem({
      url: "https://joshgr.com/",
    }),
    true,
  );
  assert.equal(
    isMemberSiteHomeItem({
      url: "https://joshgr.com/",
      site_origin: "",
    }),
    true,
  );
  assert.equal(
    isMemberSiteHomeItem({
      url: "https://joshgr.com/",
      site_origin: "https://exa mple.com",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshmuller.ca/",
      site_origin: "https://joshmuller.ca",
      title: "Josh Müller",
      summary: "Homepage is not a Showcase project",
      image: "https://joshmuller.ca/profile.jpg",
      source_kind: "creative-figure",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshuakim.studio/work.html",
      title: "Work, Joshua Kim",
      summary: "Bare work index is not an individual project",
      image: "https://joshuakim.studio/images/og-cover.jpg",
      source_kind: "creative-og",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://www.joshcanhelp.com/personal-data-pipeline/",
      title: "Imagining a Personal Data Pipeline",
      summary: "Articles about personal data pipelines are not projects",
      image: "https://www.joshcanhelp.com/_images/2024/data-pipeline.png",
      source_kind: "creative-homepage",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://www.joshcanhelp.com/personal-data-pipeline-update/",
      title: "Personal Data Pipeline Update",
      summary:
        "Taking a step forward on the Personal Data Pipeline project by autoloading JSON.",
      image: "https://www.joshcanhelp.com/_images/2024/bike_frame.jpg",
      source_kind: "creative-homepage",
    }),
    false,
  );
  assert.equal(isBlogShapedProjectTitle("Personal Data Pipeline Update"), true);
  assert.equal(isBlogShapedProjectTitle(""), false);
  assert.equal(isBlogShapedProjectTitle(null), false);
  assert.equal(isBlogShapedProjectTitle("SomaSpace"), false);
  assert.equal(
    isExactSlugProductTitle(
      "Personal Data Pipeline Update",
      "https://www.joshcanhelp.com/personal-data-pipeline-update/",
    ),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshua.seigler.net/recipes/",
      title: "/recipes",
      summary: "Recipes directories are not Showcase projects",
      source_kind: "creative-homepage",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshtronic.com/code/",
      title: "Code",
      summary: "Code indexes are not Showcase projects",
      source_kind: "creative-homepage",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshtronic.com/hustles/",
      title: "things",
      summary: "Things/hustles indexes are not Showcase projects",
      source_kind: "creative-homepage",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "collection",
      url: "https://joshuamorris.info/experiments/corkboard/",
      title: "Corkboard",
      summary: "Pin notes on a corkboard",
      image: "https://joshuamorris.info/images/corkboard.webp",
      published_at: "2026-06-01T00:00:00.000Z",
      source_kind: "creative-index",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshuakim.studio/somaspace",
      title:
        "02 M.A. Thesis · Installation SomaSpace Webcams track your body, and your movement turns into soft visuals and sound on the wall. Solo M.A. thesis · built in TouchDesigner with MediaPipe.",
      summary:
        "SomaSpace is a body-tracking installation that turns body movement into soft visuals and sound.",
      image: "https://joshuakim.studio/images/og-cover.jpg",
      published_at: "2024-06-01T00:00:00.000Z",
      source_kind: "creative-homepage",
    }),
    true,
  );
  assert.equal(
    isNamedRootProjectUrl("https://joshuakim.studio/work.html"),
    false,
  );
  assert.equal(
    isNamedRootProjectUrl("https://joshuakim.studio/somaspace"),
    true,
  );
  assert.equal(
    isPortfolioIndexedProjectTitle(
      "02 M.A. Thesis · Installation SomaSpace Webcams track your body",
    ),
    true,
  );
  assert.equal(
    isPortfolioIndexedProjectTitle("4 Hours for This Tiny Result?!"),
    false,
  );
  assert.equal(isPortfolioIndexedProjectTitle("9 Projects"), false);
  assert.equal(isPortfolioIndexedProjectTitle("SomaSpace"), false);
  assert.equal(isPortfolioIndexedProjectTitle(null), false);
  assert.equal(isPortfolioIndexedProjectTitle(""), false);
  assert.equal(
    isExactSlugProductTitle(null, "https://joshuakim.studio/somaspace"),
    false,
  );
  assert.equal(
    isExactSlugProductTitle(undefined, "https://joshuakim.studio/somaspace"),
    false,
  );
  assert.equal(
    projectTitleMatchingSlug(
      "02 M.A. Thesis · Installation SomaSpace Webcams track your body",
      "somaspace",
    ),
    "SomaSpace",
  );
  assert.equal(
    isExactSlugProductTitle("SomaSpace", "https://joshuakim.studio/somaspace"),
    true,
  );
  assert.equal(
    isExactSlugProductTitle(
      "Imagining a Personal Data Pipeline",
      "https://www.joshcanhelp.com/personal-data-pipeline/",
    ),
    false,
  );
  assert.equal(
    isNamedRootCreativeProduct({
      url: "https://joshuakim.studio/chewchat",
      title: "ChewChat",
      source_kind: "creative-homepage",
    }),
    true,
  );
  assert.equal(
    isNamedRootCreativeProduct({
      url: "https://joshuakim.studio/vap",
      title: "VAP",
      source: { kind: "creative-schema" },
    }),
    true,
  );
  assert.equal(
    isNamedRootCreativeProduct({
      url: "https://joshuakim.studio/about",
      title: "01 About page",
    }),
    false,
  );
  assert.equal(isNamedRootCreativeProduct(null), false);
  assert.equal(isNamedRootProjectUrl("https://joshuakim.studio/a/b"), false);
  assert.equal(isNamedRootProjectUrl("not a url"), false);
  assert.equal(
    isExactSlugProductTitle("SomaSpace", "https://joshuakim.studio/a/b"),
    false,
  );
  assert.equal(
    isExactSlugProductTitle("x", "https://joshuakim.studio/somaspace"),
    false,
  );
  assert.equal(
    isExactSlugProductTitle(
      "This title is intentionally longer than forty-eight characters total",
      "https://joshuakim.studio/somaspace",
    ),
    false,
  );
  assert.equal(projectTitleMatchingSlug("", "somaspace"), "");
  assert.equal(projectTitleMatchingSlug("SomaSpace", ""), "");
  assert.equal(
    projectTitleMatchingSlug("Almost SomaSpac but truncated", "somaspace"),
    "",
  );
  assert.equal(
    projectTitleMatchingSlug("xx SomaSpace!", "somaspace"),
    "SomaSpace",
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshuakim.studio/kindbite",
      title: "KindBite",
      summary: "Surplus food app",
      image: "https://joshuakim.studio/images/kindbite-poster.jpg",
      published_at: "2024-06-01T00:00:00.000Z",
      source_kind: "",
      source: { kind: "creative-schema" },
    }),
    true,
  );
  assert.equal(
    isNamedRootCreativeProduct({
      url: "https://joshuakim.studio/mystery",
      title: "No matching product name here",
      source: { kind: 42 },
    }),
    false,
  );
  assert.equal(
    isNamedRootCreativeProduct({
      url: "https://joshuakim.studio/mystery",
      title: "No matching product name here",
    }),
    false,
  );
});

test("expandSlugTitleFromSummary lifts bare slug titles from summary modifiers", () => {
  assert.equal(
    expandSlugTitleFromSummary(
      "Skills",
      "Nine Claude Code skills for product engineering work, from planning and code review to dependency patching, deploys, and growth. Free and open source.",
    ),
    "Claude Code Skills",
  );
  assert.equal(
    expandSlugTitleFromSummary("Skills", "A page about tools and craft."),
    "",
  );
  assert.equal(
    expandSlugTitleFromSummary(
      "Claude Code Skills",
      "Nine Claude Code skills for product engineering work.",
    ),
    "",
  );
  assert.equal(
    expandSlugTitleFromSummary(
      "Skills",
      "Alpha Bravo Charlie Delta Echo Skills arrive later",
    ),
    "Charlie Delta Echo Skills",
  );
  assert.equal(
    expandSlugTitleFromSummary("Skills", "Claude Code · Skills nearby"),
    "Claude Code Skills",
  );
  assert.equal(
    expandSlugTitleFromSummary("Skills", "about Claude Code skills here"),
    "Claude Code Skills",
  );
  assert.equal(expandSlugTitleFromSummary("Skills", "The Skills page"), "");
  assert.equal(
    expandSlugTitleFromSummary(
      "Skills",
      "Claude Code Skills and Product Skills both ship",
    ),
    "Product Skills",
  );
  assert.equal(expandSlugTitleFromSummary("", "Claude Code skills"), "");
  assert.equal(expandSlugTitleFromSummary("Skills", ""), "");
});

test("showcaseCardTitle expands bare slug product names from summary", () => {
  assert.equal(
    showcaseCardTitle({
      url: "https://joshghent.com/skills",
      title: "Skills",
      summary:
        "Nine Claude Code skills for product engineering work, from planning and code review to dependency patching, deploys, and growth. Free and open source.",
    }),
    "Claude Code Skills",
  );
  assert.equal(
    showcaseCardTitle({
      url: "https://joshghent.com/skills",
      title: "Skills",
      summary: "Open tools for engineering teams.",
    }),
    "Skills",
  );
});

test("showcaseCardTitle strips HTML and experiment day numbers", () => {
  assert.equal(
    showcaseCardTitle({
      url: "https://joshuamorris.info/experiments/weird-web-october-2026/plastic/",
      title: "4 Plastic",
    }),
    "Plastic",
  );
  assert.equal(
    showcaseCardTitle({
      url: "https://joshmuller.ca/",
      title: '📸: <a href="/">Josh Müller</a>',
    }),
    "📸: Josh Müller",
  );
  assert.equal(isSiteHomeUrl("not a url"), false);
  assert.equal(isSiteHomeUrl(""), false);
  assert.equal(isSiteHomeUrl(null), false);
  assert.equal(isBareCreativeIndexUrl("https://a.example/work.html"), true);
  assert.equal(
    showcaseCardTitle({ title: "Plain title without url" }),
    "Plain title without url",
  );
  assert.equal(
    showcaseCardTitle({
      url: "https://a.example/experiments/x/",
      title: "7 Organic &amp; More&nbsp;Stuff &middot; day",
    }),
    "Organic & More Stuff · day",
  );
  assert.equal(
    showcaseCardTitle({
      url: "https://joshuamorris.info/experiments/corkboard/",
      title:
        "Corkboard A corkboard for notes, pins, and connecting threads in the browser",
      summary:
        "A corkboard for notes, pins, and connecting threads in the browser",
    }),
    "Corkboard",
  );
  assert.equal(
    showcaseCardTitle({
      url: "https://joshuakim.studio/somaspace",
      title:
        "02 M.A. Thesis · Installation SomaSpace Webcams track your body, and your movement turns into soft visuals and sound on the wall. Solo M.A. thesis · built in TouchDesigner with MediaPipe. (opens on the publisher’s site)",
    }),
    "SomaSpace",
  );
  assert.equal(
    showcaseCardTitle({
      url: "https://joshuakim.studio/prismcatch",
      title:
        "04 p5.js · Playable Prism Catch Colored light falls, and a rope between your finger and thumb catches it.",
    }),
    "Prism Catch",
  );
  assert.equal(
    showcaseCardTitle({
      url: "https://joshuakim.studio/order-pipeline",
      title:
        "01 Internal tools · Automation Order Pipeline Toolkit Order contents and label printing, made way easier",
    }),
    "Order Pipeline Toolkit",
  );
});

test("showcaseItemHasSubstance rejects year-only project shells", () => {
  assert.equal(
    showcaseItemHasSubstance({
      content_type: "project",
      url: "https://a.example/experiments/2022/",
      title: "2022",
      summary: "short",
      source_kind: "creative-index",
    }),
    false,
  );
});

test("isMadeContentItem keeps experiments games and rejects plain articles", () => {
  assert.equal(
    isMadeContentItem({
      content_type: "article",
      url: "https://joshuamorris.info/experiments/weird-web-october-2026/analog/",
      title: "Analog",
      summary: "Weird Web October day toy",
      image: "https://joshuamorris.info/images/analog.webp",
      published_at: "2026-10-07T00:00:00.000Z",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "article",
      url: "https://joshghent.com/status-pages-are-expensive/",
      title: "I created my own status page",
      summary: "Status pages somehow cost thousands so I built one",
      image: "https://joshghent.com/img/status.png",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      page_role: "article",
      url: "https://joshghent.com/created-my-own-status-page/",
      title:
        "Oct 5, 2026 · 4 min read I created my own status page Status pages…",
      summary:
        "Status pages are a single HTML page that somehow costs thousands.",
      image: "https://joshghent.com/assets/icons/repowarden.svg",
      source_kind: "creative-homepage",
    }),
    false,
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "article",
      url: "https://joshghent.com/status-pages-are-expensive/",
    }),
    "other",
  );
});

test("What's New receives Showcase toys; writing does not enter Showcase", () => {
  const now = new Date("2026-10-08T12:00:00.000Z");
  const views = buildViewDocuments({
    network: [
      {
        origin: "https://joshuamorris.info",
        domain: "joshuamorris.info",
        title: "Joshua Morris",
      },
    ],
    content: {
      items: [
        {
          content_type: "article",
          url: "https://joshuamorris.info/notes/2026/10/01/hello/",
          site_origin: "https://joshuamorris.info",
          title: "Hello note",
          summary: "A writing item for What's New only",
          // Newer than the toy so oneLatestPerOrigin keeps this writing row.
          published_at: "2026-10-07T18:00:00.000Z",
        },
        {
          content_type: "article",
          url: "https://joshuamorris.info/experiments/weird-web-october-2026/spark/",
          site_origin: "https://joshuamorris.info",
          title: "Spark",
          summary: "WWO day toy for Showcase and What's New",
          published_at: "2026-10-07T12:00:00.000Z",
          image: "https://joshuamorris.info/images/spark.webp",
        },
        {
          content_type: "project",
          url: "https://joshuamorris.info/now/",
          site_origin: "https://joshuamorris.info",
          title: "Now",
          summary: "Identity slash page must not be Showcase",
          image: "https://joshuamorris.info/images/now.png",
        },
      ],
    },
    topics: { communities: [] },
    connections: { edges: [] },
    now,
  });

  const showcaseUrls = (views.showcase.items || []).map((item) => item.url);
  assert.ok(
    showcaseUrls.includes(
      "https://joshuamorris.info/experiments/weird-web-october-2026/spark/",
    ),
  );
  assert.equal(showcaseUrls.includes("https://joshuamorris.info/now/"), false);
  assert.equal(
    showcaseUrls.includes("https://joshuamorris.info/notes/2026/10/01/hello/"),
    false,
  );

  const activityUrls = (views.activity.primary || []).map((item) => item.url);
  assert.ok(
    activityUrls.includes(
      "https://joshuamorris.info/experiments/weird-web-october-2026/spark/",
    ),
  );
  assert.ok(
    activityUrls.includes("https://joshuamorris.info/notes/2026/10/01/hello/"),
  );
});

test("comics and education path kinds + past education Showcase", () => {
  assert.equal(
    showcaseKindForItem({
      url: "https://www.youtube.com/watch?v=Q0_MeKq7nZo",
      title: "CSSBattle for NOVEMBER 5 (2026)",
      content_type: "video",
    }),
    "podcasts",
  );
  assert.equal(
    showcaseKindForItem({
      url: "https://www.youtube.com/watch?v=other",
      title: "A product demo",
      content_type: "video",
    }),
    "podcasts",
  );
  assert.equal(
    showcaseKindForItem({
      url: "https://joshua.example/cssbattles/nov-1/",
      content_type: "video",
    }),
    "podcasts",
  );
  assert.equal(
    showcaseKindForItem({
      url: "https://www.youtube.com/watch?v=plain",
      content_type: "video",
    }),
    "podcasts",
  );
  assert.equal(
    showcaseKindForItem({
      url: "https://joshua.example/blog/css-battle-notes/",
      title: "CSS Battle notes",
      content_type: "article",
    }),
    "other",
  );
  assert.equal(showcaseKindLabel("podcasts", 1), "Podcasts and live streams");
  assert.equal(showcaseKindLabel("podcasts", 2), "Podcasts and live streams");
  assert.equal(showcaseKindLabel("comics", 2), "Comics");
  assert.equal(showcaseKindLabel("education", 1), "Education");
  assert.equal(
    showcaseKindForItem({
      content_type: "project",
      url: "https://a.example/comics/strip/",
    }),
    "comics",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "comic",
      url: "https://a.example/blog/2025/03/use-it/",
      title: "USE IT.",
      source: { kind: "creative-comics-hub" },
    }),
    "comics",
  );
  assert.equal(
    isMadeContentItem({
      content_type: "comic",
      url: "https://a.example/blog/2025/03/use-it/",
      title: "USE IT.",
      site_origin: "https://a.example",
      image: "https://a.example/comics/use-it.jpg",
      published_at: "2025-03-21T00:00:00.000Z",
      source: { kind: "creative-comics-hub" },
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "comic",
      url: "https://a.example/blog/2025/03/text-only/",
      title: "USE IT.",
      site_origin: "https://a.example",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "article",
      url: "https://a.example/blog/2025/03/ordinary/",
      title: "Ordinary post",
      site_origin: "https://a.example",
      image: "https://a.example/x.jpg",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "video",
      url: "https://a.example/blog/2025/03/not-comic/",
      title: "Not a comic",
      site_origin: "https://a.example",
      image: "https://a.example/comics/use-it.jpg",
      source_kind: "creative-comics-hub",
    }),
    false,
  );
  assert.equal(isEducationGatheringItem(null), false);
  assert.equal(
    isEducationGatheringItem({ url: "https://a.example/about/" }),
    false,
  );
  assert.equal(
    isEducationGatheringItem({ title: "Front End Study Hall #1" }),
    true,
  );
  assert.equal(
    isEducationGatheringItem({
      url: "https://a.example/learn/js/",
      title: "JS",
    }),
    true,
  );
  assert.equal(
    isEducationGatheringItem({
      content_type: "project",
      url: "https://a.example/education/lab/",
    }),
    true,
  );
  const pastEvent = {
    content_type: "event",
    title: "Front End Study Hall #058",
    url: "https://a.example/blog/2020/09/17/fresh-058/",
    start: "2020-09-17T17:00:00-07:00",
    end: "2020-09-17T18:30:00-07:00",
  };
  assert.equal(isEducationGatheringItem(pastEvent), true);
  assert.equal(
    isPastEducationShowcaseEvent(pastEvent, new Date("2026-11-01T00:00:00Z")),
    true,
  );
  assert.equal(
    isPastEducationShowcaseEvent({ content_type: "article" }),
    false,
  );
  assert.equal(
    isPastEducationShowcaseEvent({
      content_type: "event",
      title: "Meetup",
      url: "https://a.example/meetup/",
      start: "2020-01-01T00:00:00Z",
    }),
    false,
  );
  assert.equal(
    isPastEducationShowcaseEvent({
      content_type: "event",
      title: "Front End Study Hall",
      url: "https://a.example/fresh/",
      start: "not-a-date",
    }),
    false,
  );
  assert.equal(
    isPastEducationShowcaseEvent({
      content_type: "event",
      title: "Front End Study Hall",
      url: "https://a.example/fresh/",
    }),
    false,
  );
  assert.equal(
    isPastEducationShowcaseEvent(
      {
        content_type: "event",
        title: "Front End Study Hall",
        url: "https://a.example/fresh/",
        start: "2020-01-01T00:00:00Z",
        end: "2099-01-01T00:00:00Z",
      },
      new Date("2026-11-01T00:00:00Z"),
    ),
    false,
  );
  assert.equal(
    isPastEducationShowcaseEvent(
      {
        content_type: "event",
        title: "Front End Study Hall",
        url: "https://a.example/fresh/",
        start: "2020-01-01T00:00:00Z",
      },
      "2026-11-01T00:00:00.000Z",
    ),
    true,
  );
  assert.equal(showcaseKindForItem(pastEvent), "education");
  assert.equal(
    isMadeContentItem({
      ...pastEvent,
      site_origin: "https://a.example",
      title: "Front End Study Hall #058",
    }),
    true,
  );
});

test("buildViewDocuments search tolerates channel items without tags", () => {
  const views = buildViewDocuments({
    network: [
      {
        origin: "https://a.example",
        domain: "a.example",
        title: "A",
        elsewhere: [
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/@asite",
          },
        ],
      },
    ],
    content: { items: [] },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-11-01T00:00:00.000Z",
    channelPublishByUrl: {
      "https://www.youtube.com/@asite": "2026-10-28T12:00:00.000Z",
    },
  });

  assert.ok(
    views.search_index.documents.some(
      (doc) => doc.url === "https://www.youtube.com/@asite",
    ),
  );
});

test("elsewhere channels need a recent upload for Showcase and Activity", () => {
  const network = [
    {
      origin: "https://a.example",
      domain: "a.example",
      title: "A Site",
      elsewhere: [
        {
          network: "youtube",
          label: "YouTube",
          url: "https://www.youtube.com/@fresh",
        },
        {
          network: "youtube",
          label: "YouTube",
          url: "https://www.youtube.com/@stale",
        },
        {
          network: "vimeo",
          label: "Vimeo",
          url: "https://vimeo.com/undated",
        },
      ],
    },
  ];
  const base = {
    network,
    content: { items: [] },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-11-01T00:00:00.000Z",
  };

  const undated = buildViewDocuments(base);
  assert.equal(
    undated.showcase.items.some((item) =>
      String(item.url).includes("youtube.com"),
    ),
    false,
  );
  assert.equal(
    (undated.activity.primary || []).some((item) =>
      String(item.url).includes("youtube.com"),
    ),
    false,
  );

  const dated = buildViewDocuments({
    ...base,
    channelPublishByUrl: {
      "https://www.youtube.com/@fresh": "2026-10-25T00:00:00.000Z",
      "https://www.youtube.com/@stale": "2026-09-01T00:00:00.000Z",
      "https://vimeo.com/freshvimeo": "2026-10-25T00:00:00.000Z",
    },
    network: [
      {
        origin: "https://a.example",
        domain: "a.example",
        title: "A Site",
        elsewhere: [
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/@fresh",
          },
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/@stale",
          },
          {
            network: "vimeo",
            label: "Vimeo",
            url: "https://vimeo.com/undated",
          },
          {
            network: "vimeo",
            label: "Vimeo",
            url: "https://vimeo.com/freshvimeo",
          },
        ],
      },
    ],
  });
  const showcaseUrls = dated.showcase.items.map((item) => item.url);
  const activityUrls = (dated.activity.primary || []).map((item) => item.url);
  // YouTube channel pages never enter Showcase; dated Vimeo channels still can.
  assert.deepEqual(showcaseUrls, ["https://vimeo.com/freshvimeo"]);
  assert.equal(activityUrls.includes("https://www.youtube.com/@fresh"), false);
  assert.equal(activityUrls.includes("https://www.youtube.com/@stale"), false);
  assert.equal(showcaseUrls.includes("https://vimeo.com/undated"), false);
  assert.equal(
    dated.search_index.documents.some(
      (doc) => doc.url === "https://www.youtube.com/@fresh",
    ),
    true,
  );
  assert.ok(
    dated.showcase.home.some(
      (item) => item.url === "https://vimeo.com/freshvimeo",
    ),
  );
});

test("channelItemsFromNetwork attaches published_at from publish map", () => {
  const items = channelItemsFromNetwork(
    [
      {
        origin: "https://a.example",
        title: "A",
        elsewhere: [
          {
            network: "youtube",
            url: "https://www.youtube.com/@asite",
          },
        ],
      },
    ],
    "2026-11-01T00:00:00.000Z",
    { "https://www.youtube.com/@asite": "2026-10-20T00:00:00.000Z" },
  );
  assert.equal(items[0].published_at, "2026-10-20T00:00:00.000Z");
  assert.equal(
    channelItemsFromNetwork(
      [
        {
          origin: "https://joshua.example",
          title: "Joshua",
          elsewhere: [
            null,
            { network: "youtube", url: "" },
            { network: "mastodon", url: "https://joshua.example/@me" },
            { url: "https://www.youtube.com/@missing" },
            { network: "youtube", url: "http://[" },
            {
              network: "youtube",
              url: "https://www.youtube.com/watch?v=abc",
            },
          ],
        },
      ],
      "2026-11-01T00:00:00.000Z",
    ).length,
    0,
  );
  assert.equal(
    channelItemsFromNetwork(
      [
        {
          origin: "https://a.example",
          elsewhere: [
            { network: "youtube", url: "https://www.youtube.com/@asite" },
          ],
        },
      ],
      "2026-11-01T00:00:00.000Z",
      /** @type {unknown} */ (["not-a-map"]),
    )[0].published_at,
    undefined,
  );
});

test("buildMadeItems stops once the limit is filled", () => {
  const made = buildMadeItems(
    [
      {
        content_type: "project",
        url: "https://joshua.example/art/one",
        site_origin: "https://joshua.example",
        title: "One painting",
        summary: "A small painting.",
        image: "https://joshua.example/one.jpg",
        published_at: "2026-10-01T00:00:00.000Z",
      },
      {
        content_type: "project",
        url: "https://joshua.example/photos/two",
        site_origin: "https://joshua.example",
        title: "Two photos",
        summary: "A small piece.",
        image: "https://joshua.example/two.jpg",
        published_at: "2026-10-02T00:00:00.000Z",
      },
    ],
    1,
    new Date("2026-11-05T18:00:00.000Z"),
  );
  assert.equal(made.length, 1);
  const sameStart = "2026-12-02T15:00:00.000Z";
  const now = new Date("2026-11-05T18:00:00.000Z");
  const untitled = {
    content_type: "event",
    title: "No url",
    start: sameStart,
    attribution_role: "hosted",
  };
  const titled = {
    content_type: "event",
    url: "https://joshua.example/events/b",
    title: "With url",
    start: sameStart,
    attribution_role: "hosted",
  };
  const pastNow = new Date("2026-12-03T18:00:00.000Z");
  assert.equal(buildPastEventItems([untitled, titled], pastNow).length, 2);
  assert.equal(buildPastEventItems([titled, untitled], pastNow).length, 2);
  assert.match(
    buildEventIcs(
      [
        {
          content_type: "event",
          url: "https://joshua.example/events/blank",
          title: "Blank day",
          start_precision: "date",
          attribution_role: "hosted",
        },
        {
          content_type: "event",
          url: "https://joshua.example/events/day",
          title: "Day",
          start: "2026-12-01",
          start_precision: "date",
          attribution_role: "hosted",
        },
      ],
      { now },
    ),
    /DTSTART;VALUE=DATE:20261201/,
  );
  assert.equal(
    buildHappeningItems(
      [
        {
          content_type: "event",
          url: "https://joshua.example/events/soon",
          title: "Soon",
          start: "soon",
          start_precision: "date",
          attribution_role: "hosted",
        },
      ],
      new Date("2026-11-05T18:00:00.000Z"),
    ).length,
    0,
  );
});

test("channelItemsFromNetwork builds Showcase video cards", () => {
  assert.deepEqual(channelItemsFromNetwork(null), []);
  assert.deepEqual(channelItemsFromNetwork([null, { elsewhere: [] }]), []);
  assert.deepEqual(
    channelItemsFromNetwork([{ title: "No origin", elsewhere: [] }]),
    [],
  );
  const items = channelItemsFromNetwork(
    [
      {
        origin: "https://a.example",
        title: "A Site",
        domain: "a.example",
        elsewhere: [
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/@asite",
          },
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/watch?v=skip",
          },
        ],
      },
      {
        url: "https://b.example",
        elsewhere: [
          {
            network: "vimeo",
            url: "https://vimeo.com/bchannel",
          },
        ],
      },
    ],
    "2026-11-01T00:00:00.000Z",
  );
  assert.equal(items.length, 2);
  assert.equal(items[0].content_type, "video");
  assert.equal(items[0].source.kind, "elsewhere-channel");
  assert.equal(items[0].source.network, "youtube");
  assert.equal(showcaseItemHasSubstance(items[0]), true);
  // YouTube channel pages are never Showcase cards.
  assert.equal(isMadeContentItem(items[0]), false);
  assert.equal(items[1].source.network, "vimeo");
  assert.equal(isMadeContentItem(items[1]), true);
});

test("isClientCaseStudyUrl: query-style /work/?work= case studies", () => {
  assert.equal(
    isClientCaseStudyUrl(
      "https://www.joshuabaker.com/work/?work=animade-animade-2022",
    ),
    true,
  );
  assert.equal(
    isClientCaseStudyUrl("https://www.joshuabaker.com/work/"),
    false,
  );
  assert.equal(
    isClientCaseStudyUrl("https://agency.example/portfolio/?project=acme"),
    true,
  );
});

test("isMadeContentItem: portfolio-sourced creative path projects are eligible", () => {
  const now = new Date("2026-11-03T00:00:00.000Z");
  assert.equal(
    isMadeContentItem(
      {
        url: "https://joshuadrake.org/projects/8bip",
        title: "8-bit Integer Processor",
        content_type: "project",
        summary: "An FPGA educational processor project with documentation.",
        site_origin: "https://joshuadrake.org",
        published_at: "2026-06-01T00:00:00.000Z",
        source: { kind: "portfolio" },
        source_kind: "portfolio",
      },
      { now },
    ),
    true,
  );
});

test("isMadeContentItem: portfolio-sourced non-creative paths stay excluded", () => {
  assert.equal(
    isMadeContentItem({
      url: "https://www.joshuabaker.com/work/?work=animade-animade-2022",
      title: "Animade",
      content_type: "project",
      summary: "Brand and motion design case study for a studio client.",
      site_origin: "https://www.joshuabaker.com",
      source: { kind: "portfolio" },
      source_kind: "portfolio",
    }),
    false,
  );
});

test("showcaseItemsForActivity: observed_at alone does not admit undated works", () => {
  const now = "2026-11-01T00:00:00.000Z";
  const items = showcaseItemsForActivity(
    [
      {
        url: "https://a.example/experiments/fresh/",
        title: "Fresh Toy",
        content_type: "project",
        summary: "A newly observed experiment without a publisher date.",
        site_origin: "https://a.example",
        observed_at: "2026-10-30T00:00:00.000Z",
      },
      {
        url: "https://a.example/experiments/dated/",
        title: "Dated Toy",
        content_type: "project",
        summary: "A publisher-dated experiment inside the activity window.",
        site_origin: "https://a.example",
        published_at: "2026-10-28T00:00:00.000Z",
        observed_at: "2026-11-01T00:00:00.000Z",
      },
    ],
    now,
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://a.example/experiments/dated/");
});

test("isMadeContentItem: portfolio source_feeds off creative path excluded", () => {
  assert.equal(
    isMadeContentItem({
      url: "https://studio.example/clients/acme/",
      title: "Acme Brand System",
      content_type: "project",
      summary: "A client delivery that is not on a creative path.",
      site_origin: "https://studio.example",
      source_feeds: [
        { type: "portfolio", url: "https://studio.example/work/" },
      ],
    }),
    false,
  );
});

test("isPortfolioSourcedItem: source_feeds portfolio type alone", () => {
  assert.equal(
    isPortfolioSourcedItem({
      url: "https://studio.example/clients/acme/",
      source_feeds: [{ type: "portfolio" }],
    }),
    true,
  );
});

test("showcaseKindForItem prefers path books/art over generic project", () => {
  assert.equal(
    showcaseKindForItem({
      content_type: "project",
      url: "https://a.example/books/claude-code/",
    }),
    "books",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "project",
      url: "https://a.example/painting/",
    }),
    "art",
  );
});

test("showcaseKindForItem maps /film/ galleries to photography over video type", () => {
  assert.equal(
    showcaseKindForItem({
      content_type: "video",
      url: "https://joshozuna.com/film/kodak-ultramax",
      title: "Kodak UltraMax — 35mm Film Photography | Josh Ozuna",
    }),
    "photography",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "video",
      url: "https://joshozuna.com/film/kodak-portra",
    }),
    "photography",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "video",
      url: "https://a.example/videos/clip/",
    }),
    "podcasts",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "video",
      url: "https://vimeo.com/12345",
      title: "Member Vimeo cut",
      source: { kind: "youtube-show-fallback" },
    }),
    "podcasts",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "video",
      url: "https://vimeo.com/67890",
      title: "Show feed cut",
      source_kind: "youtube-show-feed",
    }),
    "podcasts",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "video",
      url: "https://vimeo.com/channels/member",
      title: "Plain channel cut",
    }),
    "video",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "video",
      url: "https://vimeo.com/channels/nosourcekind",
      title: "Object source without kind",
      source: {},
    }),
    "video",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "video",
      url: "https://vimeo.com/channels/string-source",
      title: "Non-object source field",
      source: "elsewhere-youtube-video",
      source_kind: null,
    }),
    "video",
  );
});

test("Showcase keeps /film/ stock galleries as Photography albums", () => {
  assert.equal(
    isPhotoOrArtCollectionUrl("https://joshozuna.com/film/kodak-ultramax"),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "video",
      url: "https://joshozuna.com/film/kodak-ultramax",
      site_origin: "https://joshozuna.com",
      title: "Kodak UltraMax — 35mm Film Photography | Josh Ozuna",
      summary: "Explore 1 35mm film photograph shot on Kodak UltraMax.",
      image:
        "https://res.cloudinary.com/joshozuna/image/upload/golden-hour-entryway-35mm",
      published_at: "2026-06-01T00:00:00.000Z",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "video",
      url: "https://joshozuna.com/film/kodak-portra",
      site_origin: "https://joshozuna.com",
      title: "Kodak Portra — 35mm Film Photography | Josh Ozuna",
      summary: "Explore 4 35mm film photographs shot on Kodak Portra.",
      image:
        "https://res.cloudinary.com/joshozuna/image/upload/magnolia-building-35mm",
      published_at: "2026-06-01T00:00:00.000Z",
    }),
    true,
  );
});

test("Showcase books require published_at within one year", () => {
  const now = new Date("2026-11-03T00:00:00.000Z");
  assert.equal(BOOKS_WINDOW_DAYS, 365);
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://a.example/books/fresh/",
        title: "Fresh Book",
        summary: "A book released this year with a real publish date.",
        published_at: "2026-05-01T00:00:00.000Z",
        image: "https://a.example/fresh.jpg",
      },
      { now },
    ),
    true,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://a.example/books/old/",
        title: "Old Book",
        summary: "A book released two years ago should not be featured.",
        published_at: "2024-05-01T00:00:00.000Z",
        image: "https://a.example/old.jpg",
      },
      { now },
    ),
    false,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://a.example/books/undated/",
        title: "Undated Book",
        summary: "Undated books are not Showcase releases.",
        image: "https://a.example/undated.jpg",
      },
      { now },
    ),
    false,
  );
});

test("undated and aged portfolio projects are not Showcase-eligible", () => {
  const now = new Date("2026-11-03T00:00:00.000Z");
  assert.equal(PROJECTS_WINDOW_DAYS, 365);
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://a.example/projects/archive-toy/",
        title: "Archive Toy",
        summary: "An undated portfolio project must stay out of Showcase.",
        source_kind: "portfolio",
        observed_at: "2026-11-03T00:00:00.000Z",
      },
      { now },
    ),
    false,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://joshuastuebner.com/projects/details/achtung-die-kurve/",
        title: "Achtung, die Kurve!",
        summary:
          "Year: 2022 project pages must not enter Showcase as new work.",
        published_at: "2022-01-01T00:00:00.000Z",
        source_kind: "creative-index",
      },
      { now },
    ),
    false,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://a.example/projects/dated-toy/",
        title: "Dated Toy",
        summary: "A recent dated portfolio project remains Showcase-eligible.",
        published_at: "2026-06-01T00:00:00.000Z",
        source_kind: "portfolio",
      },
      { now },
    ),
    true,
  );
  // Undated /experiments/ children are archival — never invent dates.
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://a.example/experiments/corkboard/",
        title: "Corkboard",
        summary: "An undated experiment under a creative path is excluded.",
        image: "https://a.example/corkboard.webp",
      },
      { now },
    ),
    false,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://joshuastuebner.com/experiments/ex/01_ripples/",
        title: "01: Ripples",
        summary: "Somehow reminds me of Metallica",
        image: "https://joshuastuebner.com/experiments/ex/01_ripples/og.png",
      },
      { now },
    ),
    false,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://a.example/experiments/fresh-toy/",
        title: "Fresh Toy",
        summary: "Dated experiment inside the Showcase year window.",
        image: "https://a.example/fresh-toy.webp",
        published_at: "2026-06-01T00:00:00.000Z",
      },
      { now },
    ),
    true,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "project",
        url: "https://a.example/experiments/old-toy/",
        title: "Old Toy",
        summary: "Dated experiment outside the Showcase year window.",
        image: "https://a.example/old-toy.webp",
        published_at: "2022-01-01T00:00:00.000Z",
      },
      { now },
    ),
    false,
  );
});

test("painting hub is an Art album; availability is chrome", () => {
  assert.equal(isPhotoOrArtCollectionUrl("https://a.example/painting/"), true);
  assert.equal(isBareCreativeIndexUrl("https://a.example/painting/"), false);
  assert.equal(isBareCreativeIndexUrl("https://a.example/books/"), true);
  assert.equal(isShowcaseChromePath("https://a.example/availability/"), true);
  assert.equal(isShowcaseChromePath("https://a.example/hire-me/"), true);
  assert.equal(isShowcaseChromePath("https://forwardbias.dev/ideas/"), true);
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://forwardbias.dev/ideas/",
      title: "Ideas",
      summary: "Ongoing experiments, thoughts, and side projects.",
      image: "https://forwardbias.dev/ideas/cover.jpg",
      source: { kind: "creative-homepage" },
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://a.example/painting/",
      title: "Paintings",
      summary: "A gallery of paintings on the studio site.",
      image: "https://a.example/painting/cover.jpg",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://a.example/availability/",
      title: "Availability",
      summary: "Hire me for consulting work this quarter.",
    }),
    false,
  );
});

test("static media URLs and Astro titles are stripped for Showcase", () => {
  assert.equal(
    isStaticMediaFileUrl(
      "https://a.example/wp-content/uploads/2023/03/leonc-1024x912.png",
    ),
    true,
  );
  assert.equal(
    isStaticMediaFileUrl(
      "https://a.example/wp-content/uploads/2023/03/extensionless-figure",
    ),
    true,
  );
  assert.equal(
    isStaticMediaFileUrl("https://a.example/_astro/cover.Abc123.png"),
    true,
  );
  assert.equal(isStaticMediaFileUrl("https://a.example/books/novel/"), false);
  assert.equal(isStaticMediaFileUrl("not a url"), false);
  assert.equal(isStaticMediaFileUrl(""), false);
  assert.equal(
    isMadeContentItem({
      content_type: "game",
      url: "not a url",
      title: "Broken game URL",
      summary: "Invalid href exercises the undated-project URL catch.",
      image: "https://a.example/game.png",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "music_recording",
      url: "https://a.example/wp-content/uploads/2023/03/leonc.png",
      title: "Illustration",
      summary: "Article figure mis-typed as music",
      image: "https://a.example/wp-content/uploads/2023/03/leonc.png",
    }),
    false,
  );
  assert.equal(
    stripHtmlToText(
      '<span class="title" data-astro-cid-ageowr5r>Claude Code For Dummies</span>',
    ),
    "Claude Code For Dummies",
  );
  assert.equal(
    showcaseCardTitle({
      title: '<span class="title" data-astro-cid-x>A Developer’s Guide</span>',
      url: "https://a.example/books/guide/",
    }),
    "A Developer’s Guide",
  );
  // Art/comics path undated works are not treated as blocked portfolio projects.
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://a.example/art/2024/",
      title: "2024",
      summary: "Year art album without a publisher date.",
      image: "https://a.example/art/2024/cover.jpg",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://a.example/comics/strip-1/",
      title: "Strip 1",
      summary: "An undated comic under a comics path stays eligible.",
      image: "https://a.example/comics/strip-1.jpg",
    }),
    true,
  );
});

test("elsewhere-youtube-video substance accepts short titles with posters", () => {
  assert.equal(
    showcaseItemHasSubstance({
      content_type: "video",
      url: "https://www.youtube.com/watch?v=ab12",
      title: "ab",
      image: "https://i.ytimg.com/vi/ab12/hqdefault.jpg",
      source_kind: "elsewhere-youtube-video",
    }),
    true,
  );
  assert.equal(
    showcaseItemHasSubstance({
      content_type: "video",
      url: "https://www.youtube.com/watch?v=ab12",
      title: "ab",
      source: { kind: "elsewhere-youtube-video" },
    }),
    false,
  );
  assert.equal(
    showcaseItemHasSubstance({
      content_type: "video",
      url: "https://www.youtube.com/watch?v=ab12",
      title: "Long enough channel title",
      source_kind: 12,
      source: { kind: "elsewhere-youtube-video" },
    }),
    true,
  );
  assert.equal(
    showcaseItemHasSubstance({
      content_type: "project",
      url: "https://a.example/experiments/toy/",
      title: "Enough title text",
      summary: "A long enough summary for project substance gates here.",
      source: { kind: null },
    }),
    true,
  );
});

test("YouTube watch videos Showcase inside the activity window only", () => {
  const now = new Date("2026-11-03T00:00:00.000Z");
  assert.equal(isYoutubeWatchUrl(null), false);
  assert.equal(isYoutubeWatchUrl(""), false);
  assert.equal(isYoutubeWatchUrl("https://youtu.be/freshId1"), true);
  assert.equal(isYoutubeWatchUrl("https://youtu.be/"), false);
  assert.equal(isYoutubeWatchUrl("https://example.com/watch?v=x"), false);
  assert.equal(isYoutubeWatchUrl("https://["), false);
  assert.equal(
    isYoutubeWatchUrl("https://m.youtube.com/watch?v=mobile1"),
    true,
  );
  assert.equal(isYoutubeWatchUrl("https://www.youtube.com/watch/extra"), true);
  assert.equal(
    isYoutubeWatchUrl("https://www.youtube.com/shorts/shortId1"),
    true,
  );
  assert.equal(
    isYoutubeWatchUrl("https://www.youtube.com/channel/UCabc"),
    false,
  );
  assert.equal(isYoutubeWatchUrl("https://www.youtube.com/watch"), true);
  assert.equal(
    isMadeContentItem(
      {
        content_type: "video",
        url: "https://www.youtube.com/watch?v=fresh",
        site_origin: "https://artlung.com",
        title: "CSSBattle for NOVEMBER 3 (2026)",
        summary: "Daily CSS battle stream.",
        image: "https://i.ytimg.com/vi/fresh/hqdefault.jpg",
        published_at: "2026-11-02T12:00:00.000Z",
      },
      { now },
    ),
    true,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "video",
        url: "https://youtu.be/freshId1",
        site_origin: "https://artlung.com",
        title: "Short link upload",
        summary: "Same window via youtu.be.",
        image: "https://i.ytimg.com/vi/freshId1/hqdefault.jpg",
        published_at: "2026-11-02T12:00:00.000Z",
      },
      { now },
    ),
    true,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "video",
        url: "https://www.youtube.com/watch?v=stale",
        site_origin: "https://artlung.com",
        title: "Old upload",
        summary: "Outside the two-week window.",
        image: "https://i.ytimg.com/vi/stale/hqdefault.jpg",
        published_at: "2026-09-01T12:00:00.000Z",
      },
      { now },
    ),
    false,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "video",
        url: "https://www.youtube.com/watch?v=nodate",
        site_origin: "https://artlung.com",
        title: "Undated upload",
        summary: "Watch URL without published_at.",
        image: "https://i.ytimg.com/vi/nodate/hqdefault.jpg",
      },
      { now },
    ),
    false,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "video",
        url: "https://videos.example/clips/local/",
        site_origin: "https://videos.example",
        title: "Local video page",
        summary: "Not a YouTube watch URL.",
        image: "https://videos.example/clips/local.jpg",
      },
      { now },
    ),
    true,
  );
});

test("youtubeWatchOriginsInWindow and shouldOmitYoutubeChannelCard branches", () => {
  const now = new Date("2026-11-03T18:00:00.000Z");
  assert.deepEqual([...youtubeWatchOriginsInWindow(null, now)], []);
  assert.deepEqual([...youtubeWatchOriginsInWindow("nope", now)], []);
  assert.deepEqual(
    [
      ...youtubeWatchOriginsInWindow(
        [
          {
            content_type: "video",
            url: "https://www.youtube.com/watch?v=fresh",
            site_origin: "https://artlung.com",
            published_at: "2026-11-02T12:00:00.000Z",
          },
        ],
        now,
        -5,
      ),
    ],
    ["https://artlung.com"],
  );
  assert.deepEqual(
    [
      ...youtubeWatchOriginsInWindow(
        [
          null,
          42,
          { content_type: "article", url: "https://a.example/p/" },
          {
            url: "https://a.example/typeless/",
            site_origin: "https://a.example",
            published_at: "2026-11-02T12:00:00.000Z",
          },
          {
            content_type: "video",
            url: "https://videos.example/local/",
            site_origin: "https://videos.example",
            published_at: "2026-11-02T12:00:00.000Z",
          },
          {
            content_type: "video",
            url: "https://www.youtube.com/watch?v=stale",
            site_origin: "https://stale.example",
            published_at: "2026-09-01T12:00:00.000Z",
          },
          {
            content_type: "video",
            url: "https://www.youtube.com/watch?v=nodate",
            site_origin: "https://nodate.example",
          },
          {
            content_type: "video",
            url: "https://www.youtube.com/watch?v=noorigin",
            published_at: "2026-11-02T12:00:00.000Z",
          },
          {
            content_type: "video",
            url: "https://www.youtube.com/watch?v=emptyorigin",
            site_origin: "",
            published_at: "2026-11-02T12:00:00.000Z",
          },
          {
            content_type: "video",
            url: "https://www.youtube.com/watch?v=fresh",
            site_origin: "https://artlung.com",
            published_at: "2026-11-02T12:00:00.000Z",
          },
          {
            content_type: "podcast_episode",
            url: "https://www.youtube.com/watch?v=csspod",
            site_origin: "https://cssbattle.example",
            published_at: "2026-11-02T12:00:00.000Z",
          },
        ],
        now,
      ),
    ],
    ["https://artlung.com", "https://cssbattle.example"],
  );

  const watchOrigins = new Set(["https://artlung.com"]);
  assert.equal(shouldOmitYoutubeChannelCard(null, watchOrigins), false);
  assert.equal(shouldOmitYoutubeChannelCard("x", watchOrigins), false);
  assert.equal(
    shouldOmitYoutubeChannelCard(
      { site_origin: "https://artlung.com" },
      watchOrigins,
    ),
    false,
  );
  assert.equal(
    shouldOmitYoutubeChannelCard(
      {
        site_origin: "https://artlung.com",
        source: "elsewhere-channel",
      },
      watchOrigins,
    ),
    false,
  );
  assert.equal(
    shouldOmitYoutubeChannelCard(
      {
        site_origin: "https://artlung.com",
        source: { kind: "elsewhere-channel", network: "vimeo" },
      },
      watchOrigins,
    ),
    false,
  );
  assert.equal(
    shouldOmitYoutubeChannelCard(
      {
        site_origin: "https://artlung.com",
        source: { kind: "elsewhere-youtube-video", network: "youtube" },
      },
      watchOrigins,
    ),
    false,
  );
  // YouTube channel pages are always omitted—even without a site_origin or
  // matching watch origin.
  assert.equal(
    shouldOmitYoutubeChannelCard(
      {
        source: { kind: "elsewhere-channel", network: "youtube" },
      },
      watchOrigins,
    ),
    true,
  );
  assert.equal(
    shouldOmitYoutubeChannelCard(
      {
        site_origin: "",
        source: { kind: "elsewhere-channel", network: "youtube" },
      },
      watchOrigins,
    ),
    true,
  );
  assert.equal(
    shouldOmitYoutubeChannelCard(
      {
        site_origin: "https://artlung.com",
        source: { kind: "elsewhere-channel", network: "youtube" },
      },
      /** @type {any} */ (null),
    ),
    true,
  );
  assert.equal(
    shouldOmitYoutubeChannelCard(
      {
        site_origin: "https://other.example",
        source: { kind: "elsewhere-channel", network: "youtube" },
      },
      watchOrigins,
    ),
    true,
  );
  assert.equal(
    shouldOmitYoutubeChannelCard(
      {
        site_origin: "https://artlung.com",
        source: { kind: "elsewhere-channel", network: "youtube" },
      },
      watchOrigins,
    ),
    true,
  );
});

test("activity omits podcast and CSS Battle shows that Showcase already lists", () => {
  const views = buildViewDocuments({
    network: [],
    content: {
      items: [
        {
          content_type: "video",
          url: "https://www.youtube.com/watch?v=css",
          site_origin: "https://artlung.com",
          title: "CSSBattle for NOVEMBER 5 (2026)",
          summary: "Daily CSS battle.",
          image: "https://i.ytimg.com/vi/css/hqdefault.jpg",
          published_at: "2026-11-03T12:00:00.000Z",
        },
        {
          content_type: "podcast_episode",
          url: "https://www.youtube.com/watch?v=pod",
          site_origin: "https://www.chrisminnick.com",
          title: "This Morse Game Starts at a Brutal 40 WPM",
          summary: "Forget beginner mode. This oddly addictive Morse Wordle.",
          image: "https://i.ytimg.com/vi/pod/hqdefault.jpg",
          published_at: "2026-11-03T12:00:00.000Z",
        },
        {
          content_type: "article",
          url: "https://www.joshfinnie.com/blog/lightcraft/",
          site_origin: "https://www.joshfinnie.com",
          title: "Taking a Fine-Toothed Comb to a Vibe-Coded Lightroom Clone",
          summary: "I spent a week auditing the clone.",
          published_at: "2026-11-04T00:00:00.000Z",
        },
      ],
    },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-11-05T00:00:00.000Z",
  });
  const urls = views.activity.primary.map((item) => item.url);
  assert.equal(urls.includes("https://www.youtube.com/watch?v=css"), false);
  assert.equal(urls.includes("https://www.youtube.com/watch?v=pod"), false);
  assert.ok(urls.includes("https://www.joshfinnie.com/blog/lightcraft/"));
  assert.equal(isWritingActivityItem(null), false);
  assert.equal(isWritingActivityItem("nope"), false);
  assert.equal(
    isWritingActivityItem({
      content_type: "note",
      title: "A note",
      summary: "Just a note.",
    }),
    true,
  );
  assert.equal(
    isWritingActivityItem({
      content_type: "",
      title: "Untyped post",
      summary: "Still writing.",
    }),
    true,
  );
  assert.equal(
    isReadingLogUrl(
      "https://joshua.example/reading/2026/12/07/ready-player-two/",
    ),
    true,
  );
  assert.equal(
    isReadingLogUrl("https://joshua.example/blog/ready-player-two/"),
    false,
  );
  assert.equal(
    isWritingActivityItem({
      content_type: "article",
      title: "Ready Player Two",
      url: "https://joshua.example/reading/2026/12/07/ready-player-two/",
      summary: "I loved these two books.",
    }),
    false,
  );
  assert.ok(
    views.showcase.items.some(
      (item) => item.url === "https://www.youtube.com/watch?v=css",
    ),
  );
  assert.ok(
    views.showcase.items.some(
      (item) => item.url === "https://www.youtube.com/watch?v=pod",
    ),
  );
});

test("What's New keeps reading logs out of the activity feed", () => {
  const views = buildViewDocuments({
    network: [
      {
        origin: "https://joshua.example",
        title: "Joshua Example",
        domain: "joshua.example",
      },
    ],
    content: {
      items: [
        {
          content_type: "article",
          url: "https://joshua.example/reading/2026/12/08/1984/",
          site_origin: "https://joshua.example",
          title: "1984",
          summary: "I started George Orwell's 1984 as a paperback.",
          published_at: "2026-12-08T12:00:00.000Z",
        },
        {
          content_type: "article",
          url: "https://joshua.example/blog/hello/",
          site_origin: "https://joshua.example",
          title: "Hello",
          summary: "A normal blog post that should stay on What's New.",
          published_at: "2026-12-08T13:00:00.000Z",
        },
      ],
    },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-12-10T00:00:00.000Z",
  });
  const urls = views.activity.primary.map((item) => item.url);
  assert.equal(
    urls.includes("https://joshua.example/reading/2026/12/08/1984/"),
    false,
  );
  assert.ok(urls.includes("https://joshua.example/blog/hello/"));
});

test("What's New keeps writing and leaves episodes on Showcase", () => {
  const essay =
    "I mentioned a podcast once in this essay about databases. The rest is the writing: indexes, backups, and the afternoon I spent checking them. This is not an announcement that an episode is out, and it should stay on What's New.";
  const views = buildViewDocuments({
    network: [],
    content: {
      items: [
        {
          content_type: "article",
          url: "https://a.example/blog/4-hours/",
          site_origin: "https://a.example",
          title: "4 Hours for This Tiny Result?!",
          summary: "I wrote up the afternoon.",
          published_at: "2026-11-02T12:00:00.000Z",
        },
        {
          content_type: "video",
          url: "https://www.youtube.com/watch?v=tinyresult",
          site_origin: "https://a.example",
          title: "4 Hours for This Tiny Result?!",
          summary: "The recording.",
          published_at: "2026-11-02T12:00:00.000Z",
          image: "https://i.ytimg.com/vi/tinyresult/hqdefault.jpg",
        },
        {
          content_type: "article",
          url: "https://a.example/blog/new-episode/",
          site_origin: "https://a.example",
          title: "New episode: Tiny Result",
          summary: "Watch the video",
          published_at: "2026-11-02T11:00:00.000Z",
        },
        {
          content_type: "podcast_episode",
          url: "https://www.youtube.com/watch?v=announce1",
          site_origin: "https://a.example",
          title: "New episode: Tiny Result",
          summary: "The episode.",
          image: "https://i.ytimg.com/vi/announce1/hqdefault.jpg",
          published_at: "2026-11-02T11:00:00.000Z",
        },
        {
          content_type: "article",
          url: "https://b.example/essays/databases/",
          site_origin: "https://b.example",
          title: "What I kept from a long conversation",
          summary: essay,
          published_at: "2026-11-03T12:00:00.000Z",
        },
        {
          content_type: "note",
          url: "https://b.example/notes/hello/",
          site_origin: "https://b.example",
          title: "Hello",
          summary: "A short note.",
          published_at: "2026-11-01T12:00:00.000Z",
        },
        {
          content_type: "project",
          url: "https://b.example/projects/toy/",
          site_origin: "https://b.example",
          title: "Toy",
          summary: "A project card.",
          image: "https://b.example/toy.png",
          published_at: "2026-11-03T12:00:00.000Z",
        },
        {
          content_type: "article",
          url: "https://c.example/b/",
          site_origin: "https://c.example",
          title: "Same time B",
          summary: "Tied publish time.",
          published_at: "2026-11-04T00:00:00.000Z",
        },
        {
          content_type: "article",
          url: "https://c.example/a/",
          site_origin: "https://c.example",
          title: "Same time A",
          summary: "Tied publish time.",
          published_at: "2026-11-04T00:00:00.000Z",
        },
        {
          content_type: "article",
          url: "https://orphan.example/x/",
          site_origin: "",
          title: "Empty origin",
          summary: "No site.",
          published_at: "2026-11-04T00:00:00.000Z",
        },
      ],
    },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-11-05T00:00:00.000Z",
  });
  const types = views.activity.primary.map((item) => item.content_type);
  const urls = views.activity.primary.map((item) => item.url);
  assert.equal(types.includes("podcast_episode"), false);
  assert.equal(types.includes("video"), false);
  assert.equal(types.includes("project"), false);
  assert.ok(urls.includes("https://a.example/blog/4-hours/"));
  assert.equal(
    urls.includes("https://www.youtube.com/watch?v=tinyresult"),
    false,
  );
  assert.equal(urls.includes("https://a.example/blog/new-episode/"), false);
  assert.equal(
    urls.includes("https://www.youtube.com/watch?v=announce1"),
    false,
  );
  assert.ok(urls.includes("https://b.example/essays/databases/"));
  assert.ok(urls.includes("https://b.example/notes/hello/"));
  assert.equal(urls.includes("https://b.example/projects/toy/"), false);
  assert.equal(urls.includes("https://orphan.example/x/"), false);
  assert.ok(
    urls.indexOf("https://c.example/a/") < urls.indexOf("https://c.example/b/"),
  );
  assert.equal(
    isWritingActivityItem({
      content_type: "video",
      title: "A recording",
      url: "https://www.youtube.com/watch?v=tinyresult",
    }),
    false,
  );
  assert.equal(
    isWritingActivityItem({
      content_type: "episode_announcement",
      title: "New episode: Tiny Result",
    }),
    false,
  );
  assert.ok(
    views.showcase.items.some(
      (item) => item.url === "https://www.youtube.com/watch?v=announce1",
    ),
  );
});

test("buildViewDocuments prefers YouTube watch rows over channel card", () => {
  const views = buildViewDocuments({
    network: [
      {
        origin: "https://artlung.com",
        title: "Joe Crawford",
        domain: "artlung.com",
        elsewhere: [
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A",
          },
        ],
      },
    ],
    content: {
      items: [
        {
          content_type: "video",
          url: "https://www.youtube.com/watch?v=nov3",
          site_origin: "https://artlung.com",
          title: "CSSBattle for NOVEMBER 3 (2026)",
          summary: "Daily CSS battle.",
          image: "https://i.ytimg.com/vi/nov3/hqdefault.jpg",
          published_at: "2026-11-03T12:00:00.000Z",
          source: {
            kind: "elsewhere-youtube-video",
            channel: "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A",
          },
        },
        {
          content_type: "video",
          url: "https://www.youtube.com/watch?v=nov2",
          site_origin: "https://artlung.com",
          title: "CSSBattle for NOVEMBER 2 (2026)",
          summary: "Daily CSS battle.",
          image: "https://i.ytimg.com/vi/nov2/hqdefault.jpg",
          published_at: "2026-11-02T12:00:00.000Z",
          source: {
            kind: "elsewhere-youtube-video",
            channel: "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A",
          },
        },
      ],
    },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    channelPublishByUrl: {
      "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A":
        "2026-11-03T12:00:00.000Z",
    },
    generatedAt: "2026-11-03T18:00:00.000Z",
  });
  const showUrls = views.showcase.items
    .filter((item) => item.kind === "podcasts")
    .map((item) => item.url);
  assert.ok(showUrls.includes("https://www.youtube.com/watch?v=nov3"));
  assert.ok(showUrls.includes("https://www.youtube.com/watch?v=nov2"));
  assert.equal(
    views.showcase.items.some((item) => item.kind === "video"),
    false,
  );
  assert.equal(
    views.showcase.kind_labels.podcasts,
    "Podcasts and live streams",
  );
  assert.equal(
    showUrls.includes(
      "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A",
    ),
    false,
  );
});

test("Showcase merges podcast_episode watches and drops YouTube channel cards", () => {
  const views = buildViewDocuments({
    network: [
      {
        origin: "https://artlung.com",
        title: "Joe Crawford",
        domain: "artlung.com",
        elsewhere: [
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A",
          },
        ],
      },
      {
        origin: "https://chrisminnick.com",
        title: "Chris Minnick",
        domain: "chrisminnick.com",
        elsewhere: [
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/@chrisminnick",
          },
        ],
      },
    ],
    content: {
      items: [
        {
          content_type: "podcast_episode",
          url: "https://www.youtube.com/watch?v=csspod",
          site_origin: "https://artlung.com",
          title: "CSSBattle for NOVEMBER 5 (2026)",
          summary: "Daily CSS battle stream.",
          image: "https://i.ytimg.com/vi/csspod/hqdefault.jpg",
          published_at: "2026-11-03T12:00:00.000Z",
          source: {
            kind: "elsewhere-youtube-video",
            channel: "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A",
          },
        },
        {
          content_type: "video",
          url: "https://www.youtube.com/watch?v=minnick1",
          site_origin: "https://chrisminnick.com",
          title: "JavaScript tip: closures",
          summary: "A short teaching clip about closures.",
          image: "https://i.ytimg.com/vi/minnick1/hqdefault.jpg",
          published_at: "2026-11-02T12:00:00.000Z",
          source: {
            kind: "elsewhere-youtube-video",
            channel: "https://www.youtube.com/@chrisminnick",
          },
        },
        {
          content_type: "video",
          url: "https://joshua.example/videos/demo/",
          site_origin: "https://joshua.example",
          title: "First-party demo reel",
          summary: "A short demo reel hosted on the member site.",
          image: "https://joshua.example/videos/demo/poster.jpg",
          published_at: "2026-11-01T12:00:00.000Z",
        },
      ],
    },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    channelPublishByUrl: {
      "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A":
        "2026-11-03T12:00:00.000Z",
      "https://www.youtube.com/@chrisminnick": "2026-11-02T12:00:00.000Z",
    },
    generatedAt: "2026-11-03T18:00:00.000Z",
  });
  const podcastUrls = views.showcase.items
    .filter((item) => item.kind === "podcasts")
    .map((item) => item.url);
  assert.ok(podcastUrls.includes("https://www.youtube.com/watch?v=csspod"));
  assert.ok(podcastUrls.includes("https://www.youtube.com/watch?v=minnick1"));
  assert.ok(podcastUrls.includes("https://joshua.example/videos/demo/"));
  assert.equal(
    views.showcase.items.some((item) => item.kind === "video"),
    false,
  );
  assert.equal(
    views.showcase.items.some(
      (item) =>
        item.source &&
        item.source.kind === "elsewhere-channel" &&
        item.source.network === "youtube",
    ),
    false,
  );
});

test("Showcase omits YouTube channel cards even without watch rows", () => {
  const views = buildViewDocuments({
    network: [
      {
        origin: "https://artlung.com",
        title: "Joe Crawford",
        domain: "artlung.com",
        elsewhere: [
          {
            network: "youtube",
            label: "YouTube",
            url: "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A",
          },
        ],
      },
    ],
    content: { items: [] },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    channelPublishByUrl: {
      "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A":
        "2026-11-03T12:00:00.000Z",
    },
    generatedAt: "2026-11-03T18:00:00.000Z",
  });
  assert.equal(
    views.showcase.items.some(
      (item) =>
        item.url === "https://www.youtube.com/channel/UCcYgwQEo9G_pbwJbwd_8p7A",
    ),
    false,
  );
});

test("resolveActivityWindowDays: live 14, local/dev 30", () => {
  assert.equal(ACTIVITY_WINDOW_DAYS, 14);
  assert.equal(ACTIVITY_WINDOW_DAYS_LIVE, 14);
  assert.equal(ACTIVITY_WINDOW_DAYS_DEV, 30);
  assert.equal(resolveActivityWindowDays({}), 14);
  assert.equal(resolveActivityWindowDays({ JEKYLL_ENV: "production" }), 14);
  assert.equal(resolveActivityWindowDays({ JEKYLL_ENV: "development" }), 30);
  assert.equal(resolveActivityWindowDays({ JEKYLL_ENV: "Development" }), 30);
  assert.equal(
    resolveActivityWindowDays({ JOSHTERNET_ACTIVITY_WINDOW_DAYS: "30" }),
    30,
  );
  assert.equal(
    resolveActivityWindowDays({ JOSHTERNET_ACTIVITY_WINDOW_DAYS: "14" }),
    14,
  );
  assert.equal(
    resolveActivityWindowDays({
      JEKYLL_ENV: "development",
      JOSHTERNET_ACTIVITY_WINDOW_DAYS: "14",
    }),
    14,
  );
  assert.equal(
    resolveActivityWindowDays({ JOSHTERNET_ACTIVITY_WINDOW_DAYS: "15" }),
    14,
  );
  assert.equal(
    resolveActivityWindowDays({ JOSHTERNET_ACTIVITY_WINDOW_DAYS: "  " }),
    14,
  );
  assert.equal(resolveActivityWindowDays(undefined), 14);
  assert.equal(resolveActivityWindowDays(null), 14);
  assert.equal(resolveActivityWindowDays("nope"), 14);
  // eligibleShowcaseItems treats falsy `now` as omitted (uses wall clock / defaults).
  assert.equal(buildMadeItems([], undefined, null, 14).length, 0);
  assert.equal(buildMadeItems([], undefined, undefined, 0).length, 0);

  const now = new Date("2026-11-03T18:00:00.000Z");
  const midBand = {
    content_type: "article",
    url: "https://a.example/posts/day20/",
    site_origin: "https://a.example",
    title: "Twenty days ago",
    summary: "Inside the 30-day cache, outside the live 14-day window.",
    published_at: "2026-10-14T12:00:00.000Z",
  };
  assert.equal(isVisitorFacingContentItem(midBand, now, 0), false);
  assert.equal(isVisitorFacingContentItem(midBand, now, Number.NaN), false);
  assert.equal(isVisitorFacingContentItem(midBand, now, 30), true);
  assert.equal(
    isMadeContentItem(
      {
        content_type: "podcast_episode",
        url: "https://www.youtube.com/watch?v=fresh",
        site_origin: "https://a.example",
        title: "Fresh Episode",
        summary: "A new podcast video from this week.",
        published_at: "2026-11-01T00:00:00.000Z",
        image: "https://i.ytimg.com/vi/fresh/hqdefault.jpg",
      },
      { now, activityWindowDays: Number.NaN },
    ),
    true,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "podcast_episode",
        url: "https://www.youtube.com/watch?v=fresh",
        site_origin: "https://a.example",
        title: "Fresh Episode",
        summary: "A new podcast video from this week.",
        published_at: "2026-11-01T00:00:00.000Z",
        image: "https://i.ytimg.com/vi/fresh/hqdefault.jpg",
      },
      { now, activityWindowDays: 0 },
    ),
    true,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "podcast_episode",
        url: "https://www.youtube.com/watch?v=stale",
        site_origin: "https://a.example",
        title: "Stale Episode",
        summary: "Outside the live window but inside a 30-day preview.",
        published_at: "2026-10-14T00:00:00.000Z",
        image: "https://i.ytimg.com/vi/stale/hqdefault.jpg",
      },
      { now, activityWindowDays: 30 },
    ),
    true,
  );
  assert.equal(
    buildMadeItems(
      [
        {
          content_type: "podcast_episode",
          url: "https://www.youtube.com/watch?v=stale",
          site_origin: "https://a.example",
          title: "Stale Episode",
          summary: "Outside the live window but inside a 30-day preview.",
          published_at: "2026-10-14T00:00:00.000Z",
          image: "https://i.ytimg.com/vi/stale/hqdefault.jpg",
        },
      ],
      undefined,
      now,
      Number.NaN,
    ).length,
    0,
  );
});

test("buildViewDocuments activityWindowDays expands What's New locally", () => {
  const views14 = buildViewDocuments({
    network: [],
    content: {
      items: [
        {
          content_type: "article",
          url: "https://a.example/posts/day20/",
          site_origin: "https://a.example",
          title: "Twenty days ago",
          summary: "Inside the 30-day cache, outside the live 14-day window.",
          published_at: "2026-10-14T12:00:00.000Z",
        },
      ],
    },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-11-03T18:00:00.000Z",
  });
  assert.equal(views14.activity.window_days, 14);
  assert.equal(views14.activity.primary_count, 0);

  const views30 = buildViewDocuments({
    network: [],
    content: {
      items: [
        {
          content_type: "article",
          url: "https://a.example/posts/day20/",
          site_origin: "https://a.example",
          title: "Twenty days ago",
          summary: "Inside the 30-day cache, outside the live 14-day window.",
          published_at: "2026-10-14T12:00:00.000Z",
        },
      ],
    },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-11-03T18:00:00.000Z",
    activityWindowDays: 30,
  });
  assert.equal(views30.activity.window_days, 30);
  assert.equal(views30.activity.primary_count, 1);
  assert.equal(
    views30.activity.primary[0].url,
    "https://a.example/posts/day20/",
  );

  // Invalid override falls back to live 14.
  const viewsBad = buildViewDocuments({
    network: [],
    content: { items: [] },
    topics: { communities: [] },
    connections: {},
    siteSignals: { origins: [] },
    generatedAt: "2026-11-03T18:00:00.000Z",
    activityWindowDays: -1,
  });
  assert.equal(viewsBad.activity.window_days, 14);
});

test("podcast episodes only Showcase inside the activity window", () => {
  const now = new Date("2026-11-03T00:00:00.000Z");
  assert.equal(ACTIVITY_WINDOW_DAYS, 14);
  assert.equal(
    isMadeContentItem(
      {
        content_type: "podcast_episode",
        url: "https://www.youtube.com/watch?v=fresh",
        title: "Fresh Episode",
        summary: "A new podcast video from this week.",
        published_at: "2026-11-01T00:00:00.000Z",
        image: "https://i.ytimg.com/vi/fresh/hqdefault.jpg",
        site_origin: "https://a.example",
      },
      { now: "2026-11-03T00:00:00.000Z" },
    ),
    true,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "podcast_episode",
        url: "https://www.youtube.com/watch?v=fresh-date",
        title: "Fresh Episode Date",
        summary: "A new podcast video from this week.",
        published_at: "2026-11-01T00:00:00.000Z",
        image: "https://i.ytimg.com/vi/fresh/hqdefault.jpg",
        site_origin: "https://a.example",
      },
      { now },
    ),
    true,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "podcast_episode",
        url: "https://www.youtube.com/watch?v=old",
        title: "Old Episode",
        summary: "An older podcast video outside the two-week window.",
        published_at: "2026-09-09T00:00:00.000Z",
        image: "https://i.ytimg.com/vi/old/hqdefault.jpg",
        site_origin: "https://a.example",
      },
      { now },
    ),
    false,
  );
  assert.equal(
    isMadeContentItem(
      {
        content_type: "podcast_episode",
        url: "https://www.youtube.com/watch?v=undated",
        title: "Undated Episode",
        summary: "Undated podcast videos are not featured.",
        site_origin: "https://a.example",
      },
      { now },
    ),
    false,
  );
});

test("isMadeContentItem rejects empty appearance titles", () => {
  assert.equal(
    isMadeContentItem({
      content_type: "presentation",
      title: "2 min read",
      url: "https://member.example/speaking/",
      site_origin: "https://member.example",
      start: "2026-10-01",
    }),
    false,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "event",
      title: ", 2026",
      url: "https://member.example/speaking/",
      site_origin: "https://member.example",
      start: "2026-10-01",
      summary: "Front End Study Hall #061",
    }),
    false,
  );
});

test("dedupeCrosspostedContentItems collapses url: hash-fragment twins", () => {
  const kept = dedupeCrosspostedContentItems([
    {
      identity: "url:https://photos.example/film/ultramax#gallery",
      content_type: "photograph",
      title: "Shot on Kodak UltraMax",
      url: "https://photos.example/film/ultramax",
      site_origin: "https://photos.example",
      image: "https://photos.example/u.jpg",
    },
    {
      identity: "url:https://photos.example/film/ultramax",
      content_type: "photograph",
      title: "Kodak UltraMax — 35mm Film Photography",
      url: "https://photos.example/film/ultramax",
      site_origin: "https://photos.example",
      image: "https://photos.example/u.jpg",
    },
    {
      identity: "url:https://photos.example/broken#frag",
      content_type: "photograph",
      title: "Broken URL twin",
      url: "not a url#frag",
      site_origin: "https://photos.example",
      image: "https://photos.example/b.jpg",
    },
    {
      identity: "url:https://photos.example/empty",
      content_type: "photograph",
      title: "Empty URL identity",
      url: "",
      site_origin: "https://photos.example",
      image: "https://photos.example/e.jpg",
    },
    {
      identity:
        "presentation:https://speaker.example:zero-frontend-crashes-in-production",
      content_type: "presentation",
      title: "Zero Frontend Crashes",
      url: "https://speaker.example/speaking/",
      site_origin: "https://speaker.example",
    },
    {
      identity:
        "presentation:https://speaker.example:adventures-in-type-safe-prisma",
      content_type: "presentation",
      title: "Adventures in Type Safe Prisma",
      url: "https://speaker.example/speaking/",
      site_origin: "https://speaker.example",
    },
  ]);

  assert.equal(
    kept.filter((item) => item.site_origin === "https://photos.example").length,
    3,
  );
  assert.equal(
    kept.some(
      (item) =>
        item.identity === "url:https://photos.example/film/ultramax#gallery",
    ),
    false,
  );
  assert.equal(
    kept.filter((item) => item.content_type === "presentation").length,
    2,
  );
});

test("buildShowcaseItems prefers presentations over related education events", () => {
  const clock = new Date("2026-11-05T18:00:00.000Z");
  const presentation = {
    identity: "presentation:https://member.example:front-end-study-hall-061",
    content_type: "presentation",
    title: "Front End Study Hall #061",
    url: "https://speakerdeck.com/example/061",
    site_origin: "https://member.example",
    site_title: "Member",
    domain: "member.example",
    start: "2026-10-29",
    observed_at: "2026-11-05T18:00:00.000Z",
    tags: [],
    neighborhoods: [],
    image: "https://member.example/talk.png",
    image_origin: "https://member.example",
    language: "",
    dir: "ltr",
    summary: "A past Front End Study Hall gathering.",
    published_at: "",
  };
  // Distinct title so cross-post title dedupe does not remove the event first.
  const relatedEvent = {
    identity:
      "event:https://member.example:study-hall-gathering-061:2026-10-29",
    content_type: "event",
    title: "Study Hall gathering 061",
    url: "https://member.example/study-hall/061/",
    site_origin: "https://member.example",
    site_title: "Member",
    domain: "member.example",
    start: "2026-10-29",
    attribution_role: "presented",
    related: [
      null,
      { relation: "presentation" },
      {
        id: "presentation:https://member.example:front-end-study-hall-061",
        relation: "presentation",
      },
    ],
    observed_at: "2026-11-05T18:00:00.000Z",
    tags: [],
    neighborhoods: [],
    image: "https://member.example/event.png",
    image_origin: "https://member.example",
    language: "",
    dir: "ltr",
    summary: "Front End Study Hall gathering notes.",
    published_at: "",
  };
  const uncoveredEducation = {
    identity: "event:https://member.example:open-office-hours:2026-09-01",
    content_type: "event",
    title: "Open office hours",
    url: "https://member.example/study-hall/office-hours/",
    site_origin: "https://member.example",
    site_title: "Member",
    domain: "member.example",
    start: "2026-09-01",
    attribution_role: "presented",
    related: undefined,
    observed_at: "2026-11-05T18:00:00.000Z",
    tags: [],
    neighborhoods: [],
    image: "https://member.example/hours.png",
    image_origin: "https://member.example",
    language: "",
    dir: "ltr",
    summary: "Past study-hall office hours without a slides card.",
    published_at: "",
  };

  assert.equal(isMadeContentItem(relatedEvent, { now: clock }), true);
  assert.equal(isMadeContentItem(uncoveredEducation, { now: clock }), true);

  const items = buildShowcaseItems(
    [
      null,
      // Empty identity still participates in the presentation-id scan.
      {
        content_type: "presentation",
        identity: "",
        title: "Identity-less talk",
        url: "https://member.example/speaking/identity-less/",
        site_origin: "https://member.example",
      },
      presentation,
      relatedEvent,
      uncoveredEducation,
    ],
    undefined,
    clock,
  );

  assert.ok(
    items.some(
      (item) =>
        item.content_type === "presentation" &&
        item.title === "Front End Study Hall #061",
    ),
  );
  assert.equal(
    items.some((item) => item.title === "Study Hall gathering 061"),
    false,
  );
  assert.ok(items.some((item) => item.title === "Open office hours"));

  const withoutNow = buildShowcaseItems([presentation, relatedEvent]);
  assert.equal(
    withoutNow.some((item) => item.title === "Study Hall gathering 061"),
    false,
  );
});

test("Showcase category hygiene: utility, graphics hub, music index, year albums, talks", () => {
  assert.equal(isCreativeUtilityPath("https://joshozuna.com/image-use"), true);
  assert.equal(isCreativeUtilityPath("https://a.example/licensing/"), true);
  assert.equal(isCreativeUtilityPath("https://joshozuna.com/map"), false);
  assert.equal(isCreativeUtilityPath("https://a.example/"), false);
  assert.equal(isCreativeUtilityPath("not a url"), false);
  assert.equal(isCreativeUtilityPath(null), false);
  assert.equal(isCreativeUtilityPath(""), false);
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshozuna.com/image-use",
      title: "Image Use",
      summary: "Guidelines for using images from film photography.",
      image: "https://joshozuna.com/og-image.jpg",
      site_origin: "https://joshozuna.com",
      source: { kind: "creative-homepage" },
    }),
    false,
  );

  assert.equal(isBareCreativeIndexUrl("https://joshgr.com/graphics/"), true);
  assert.equal(creativePathKind("https://joshgr.com/graphics/poster/"), "art");
  assert.equal(
    isMadeContentItem({
      content_type: "project",
      url: "https://joshgr.com/graphics/",
      title: "Graphics",
      summary: "General Purpose Watt Check",
      site_origin: "https://joshgr.com",
      source: { kind: "creative-homepage" },
    }),
    false,
  );

  assert.equal(
    isMusicIndexWorkItem({
      content_type: "music_recording",
      url: "https://joshtronic.com/sounds/",
    }),
    true,
  );
  assert.equal(isMusicIndexWorkItem(null), false);
  assert.equal(
    isMusicIndexWorkItem({
      content_type: "music_album",
      url: "https://joshtronic.com/music/",
    }),
    true,
  );
  assert.equal(
    isMusicIndexWorkItem({
      content_type: "article",
      url: "https://joshtronic.com/sounds/",
    }),
    false,
  );
  assert.equal(
    isMusicIndexWorkItem({
      content_type: "music_recording",
      url: "https://joshtronic.com/sounds/extra/",
    }),
    false,
  );
  assert.equal(
    isMusicIndexWorkItem({
      content_type: "music_recording",
      url: "not a url",
    }),
    false,
  );
  assert.equal(
    isMusicIndexWorkItem({
      content_type: "music_recording",
      url: "",
    }),
    false,
  );
  assert.equal(
    isMusicIndexWorkItem({
      content_type: "music_recording",
    }),
    false,
  );
  assert.equal(isBareCreativeIndexUrl("https://joshtronic.com/sounds/"), true);
  assert.equal(
    isMadeContentItem({
      content_type: "music_recording",
      url: "https://joshtronic.com/sounds/",
      title: "loud and bouncy",
      summary:
        "I make a lot of racket, but most of it never makes it off my hard drive.",
      site_origin: "https://joshtronic.com",
      published_at: "2026-08-02T00:00:00.000Z",
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "music_recording",
      url: "https://www.youtube.com/watch?v=250zLvJqXcM",
      title: "loud and bouncy",
      image: "https://i.ytimg.com/vi/250zLvJqXcM/hqdefault.jpg",
      site_origin: "https://joshtronic.com",
      published_at: "2026-08-02T00:00:00.000Z",
      source: { kind: "sounds-listen-link" },
    }),
    true,
  );
  assert.equal(
    isMadeContentItem({
      content_type: "music_recording",
      url: "https://sororityhamster.com/",
      title: "Sorority Hamster",
      summary: "Fuck it, ship it as a musical aesthetic.",
      image: "https://joshtronic.com/images/sounds/sorority-hamster.jpg",
      site_origin: "https://joshtronic.com",
      published_at: "2026-08-02T00:00:00.000Z",
      source: { kind: "sounds-project-link" },
    }),
    true,
  );
  assert.equal(
    showcaseItemHasSubstance({
      content_type: "music_recording",
      title: "loud",
      source_kind: "sounds-listen-link",
    }),
    true,
  );
  assert.equal(
    showcaseItemHasSubstance({
      content_type: "music_recording",
      title: "SH",
      source_kind: "sounds-project-link",
      image: "https://joshtronic.com/images/sounds/sorority-hamster.jpg",
    }),
    true,
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "music_recording",
      url: "https://www.youtube.com/watch?v=250zLvJqXcM",
    }),
    "music",
  );

  assert.equal(
    photoAlbumDisplayTitle(
      "2026",
      "collection",
      "https://a.example/photos/2026/",
    ),
    "2026 photos",
  );
  assert.equal(
    photoAlbumDisplayTitle(
      "2026",
      "project",
      "https://a.example/projects/2026/",
    ),
    "2026",
  );
  assert.equal(
    photoAlbumDisplayTitle("2026", null, "https://a.example/blog/2026/"),
    "2026",
  );
  assert.equal(
    photoAlbumDisplayTitle("2026", undefined, "https://a.example/photos/2026/"),
    "2026 photos",
  );
  assert.equal(
    showcaseCardTitle({
      title: "2025",
      content_type: "collection",
      url: "https://joshbeard.com/photos/2025/",
    }),
    "2025 photos",
  );
  const album = compactContentItem(
    {
      content_type: "collection",
      url: "https://joshbeard.com/photos/2026/",
      title: "2026",
      summary: "An assortment of photos from 2026",
      site_origin: "https://joshbeard.com",
      image: "https://joshbeard.com/photos/2026/cover.jpg",
      source: { kind: "photo-album-list" },
    },
    new Map([
      [
        "https://joshbeard.com",
        { title: "Josh Beard", domain: "joshbeard.com" },
      ],
    ]),
    new Set(),
  );
  assert.equal(album?.title, "2026 photos");

  const whitespaceTitle = compactContentItem(
    {
      content_type: "collection",
      url: "https://joshbeard.com/photos/2019/",
      title: "   ",
      site_origin: "https://joshbeard.com",
      image: "https://joshbeard.com/photos/2019/cover.jpg",
    },
    new Map([
      [
        "https://joshbeard.com",
        { title: "Josh Beard", domain: "joshbeard.com" },
      ],
    ]),
    new Set(),
  );
  assert.equal(whitespaceTitle?.title, "   ");

  const talkWithAction = compactContentItem(
    {
      content_type: "presentation",
      url: "https://artlung.com/speaking",
      title: "Front End Study Hall #058",
      identity: "presentation:https://artlung.com:front-end-study-hall-058",
      site_origin: "https://artlung.com",
      action_url: "https://artlung.com/study-hall/058/",
      source: { kind: "speaking-archive" },
    },
    new Map([
      ["https://artlung.com", { title: "Joe Crawford", domain: "artlung.com" }],
    ]),
    new Set(),
  );
  assert.equal(talkWithAction?.url, "https://artlung.com/study-hall/058/");

  const talkArchiveActionIgnored = compactContentItem(
    {
      content_type: "presentation",
      url: "https://artlung.com/speaking",
      title: "Front End Study Hall #059",
      identity: "presentation:https://artlung.com:front-end-study-hall-059",
      site_origin: "https://artlung.com",
      action_url: "https://artlung.com/speaking",
      source: { kind: "speaking-archive" },
    },
    new Map([
      ["https://artlung.com", { title: "Joe Crawford", domain: "artlung.com" }],
    ]),
    new Set(),
  );
  assert.equal(
    talkArchiveActionIgnored?.url,
    "https://artlung.com/speaking/#front-end-study-hall-059",
  );

  const talkHashFallback = compactContentItem(
    {
      content_type: "presentation",
      url: "https://artlung.com/speaking",
      title: "Front End Study Hall #057",
      identity: "presentation:https://artlung.com:front-end-study-hall-057",
      site_origin: "https://artlung.com",
      resources: [],
      source: { kind: "speaking-archive" },
    },
    new Map([
      ["https://artlung.com", { title: "Joe Crawford", domain: "artlung.com" }],
    ]),
    new Set(),
  );
  assert.equal(
    talkHashFallback?.url,
    "https://artlung.com/speaking/#front-end-study-hall-057",
  );
});

test("showcaseKindForItem files /design/ works with posters under art", () => {
  // Poster and artwork galleries live at /design/<slug>/ without categories.
  assert.equal(
    showcaseKindForItem({
      content_type: "project",
      url: "https://joshua.example/design/top-gun-maverick/",
      title: "Top Gun: Maverick",
      image: "https://joshua.example/assets/activity/posters/top-gun.webp",
    }),
    "art",
  );
  assert.equal(
    showcaseKindForItem({
      content_type: "other",
      url: "https://joshua.example/design/goodfellas/",
      title: "Goodfellas",
    }),
    "art",
  );
});

test("showcaseKindForItem keeps explicit design categories under design", () => {
  assert.equal(
    showcaseKindForItem({
      content_type: "project",
      url: "https://joshua.example/design/top-gun-maverick/",
      title: "Top Gun: Maverick",
      categories: ["design"],
    }),
    "design",
  );
});

test("creativePathKind still maps the /design/ root to design", () => {
  assert.equal(
    creativePathKind("https://joshua.example/design/logo/"),
    "design",
  );
});

test("buildShowcaseItems lists /design/ poster works under art", () => {
  const items = buildShowcaseItems(
    [
      {
        content_type: "project",
        url: "https://joshua.example/design/top-gun-maverick/",
        site_origin: "https://joshua.example",
        title: "Top Gun: Maverick",
        summary: "Film poster with Tom Cruise near a car and three jets.",
        image: "https://joshua.example/assets/activity/posters/top-gun.webp",
        source: {
          kind: "creative-index",
          page: "https://joshua.example/design/",
        },
      },
    ],
    10,
  );

  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Top Gun: Maverick");
  assert.equal(items[0].kind, "art");
});

test("showcaseKindForItem files /design/ works under art for every content type", () => {
  // Same URL must not flip between Art and Design based on harvest typing.
  for (const contentType of ["project", "other", "article", "collection"]) {
    assert.equal(
      showcaseKindForItem({
        content_type: contentType,
        url: "https://joshua.example/design/top-gun-maverick/",
        title: "Top Gun: Maverick",
      }),
      "art",
      contentType,
    );
  }
});

test("showcaseItemHasSubstance requires a poster for /design/ art works", () => {
  const work = {
    content_type: "project",
    url: "https://joshua.example/design/top-gun-maverick/",
    title: "Top Gun: Maverick",
    summary: "Film poster with Tom Cruise near a car and three jets.",
  };

  assert.equal(showcaseItemHasSubstance(work), false);
  assert.equal(
    showcaseItemHasSubstance({
      ...work,
      image: "https://joshua.example/assets/activity/posters/top-gun.webp",
    }),
    true,
  );
});

test("isOutsideCreativeDatingWindow keeps gating portfolio-sourced /design/ rows by raw path", () => {
  // Art display kind must not exempt agency portfolio rows from the dating
  // window: archive gating is keyed on the raw creative path.
  assert.equal(
    isOutsideCreativeDatingWindow(
      {
        content_type: "project",
        url: "https://joshua.example/design/client-site/",
        title: "Client site",
        source_kind: "portfolio",
      },
      new Date("2026-12-10T00:00:00.000Z"),
    ),
    true,
  );
});

test("buildShowcaseItems keeps legal pages and business nav out of Showcase", () => {
  // Shape of homepage-harvested nav links stored as projects with a poster.
  const navLink = (slug, title, summary) => ({
    content_type: "project",
    url: `https://joshua.example/${slug}/`,
    site_origin: "https://joshua.example",
    title,
    summary,
    image: `https://joshua.example/brand-assets/${slug}.jpg`,
    source: { kind: "creative-homepage", page: "https://joshua.example/" },
  });

  const items = buildShowcaseItems(
    [
      navLink(
        "privacy-policy",
        "Privacy policy",
        "How the studio handles private enquiries and website analytics.",
      ),
      navLink(
        "locations",
        "Locations",
        "Find wedding stories and venues across the region.",
      ),
      {
        ...navLink(
          "wizardly-words",
          "Wizardly Words",
          "Invents new words that sound real.",
        ),
        source: { kind: "creative-homepage", page: "https://joshua.example/" },
      },
    ],
    10,
  );

  assert.deepEqual(
    items.map((item) => item.title),
    ["Wizardly Words"],
  );
});

test("buildShowcaseItems keeps an unhyphenated hire-me page out of Showcase", () => {
  const items = buildShowcaseItems(
    [
      {
        content_type: "project",
        url: "https://joshua.example/hireme",
        site_origin: "https://joshua.example",
        title: "Hire Me",
        summary: "Looking for a full-time senior engineering role.",
        image: "https://joshua.example/assets/hire.png",
        source: { kind: "creative-homepage", page: "https://joshua.example/" },
      },
    ],
    10,
  );

  assert.deepEqual(items, []);
});

test("buildShowcaseItems keeps /resources/ articles out of Showcase", () => {
  const article = {
    content_type: "project",
    page_role: "article",
    published_at: "2026-07-20T00:00:00.000Z",
    url: "https://joshua.example/resources/separate-meetings-before-marriage-australia",
    site_origin: "https://joshua.example",
    title: "Why Your Celebrant Must Meet You Separately Before Your Wedding",
    summary:
      "Australian marriage law requires your celebrant to meet each of you.",
    image: "https://joshua.example/assets/resources/meeting.webp",
    source: {
      kind: "creative-index",
      page: "https://joshua.example/resources/",
    },
  };

  assert.equal(creativePathKind(article.url), "");
  assert.deepEqual(buildShowcaseItems([article], 10), []);
});

test("buildShowcaseItems keeps /notebook/ blog hubs out of Showcase", () => {
  const notebook = {
    content_type: "project",
    page_role: "project",
    published_at: "2026-12-06T00:00:00.000Z",
    url: "https://joshua.example/notebook/",
    site_origin: "https://joshua.example",
    title: "Notebook",
    summary: "Welcome to my personal blog.",
    image: "https://joshua.example/assets/notebook-cover.webp",
    source: {
      kind: "creative-homepage",
      page: "https://joshua.example/",
    },
  };

  assert.equal(isShowcaseChromePath(notebook.url), true);
  assert.deepEqual(buildShowcaseItems([notebook], 10), []);
});

test("buildShowcaseItems keeps slashpages and wiki hubs out of Showcase", () => {
  const items = [
    {
      content_type: "project",
      page_role: "project",
      published_at: "2026-12-06T00:00:00.000Z",
      url: "https://joshua.example/slashpages/",
      site_origin: "https://joshua.example",
      title: "Slashpages",
      summary: "This website is my digital garden.",
      image: "https://joshua.example/assets/slashpages.webp",
      source: {
        kind: "creative-homepage",
        page: "https://joshua.example/",
      },
    },
    {
      content_type: "project",
      page_role: "project",
      published_at: "2026-12-06T00:00:00.000Z",
      url: "https://joshua.example/wiki/",
      site_origin: "https://joshua.example",
      title: "wiki",
      summary: "Digital garden notes.",
      image: "https://joshua.example/assets/wiki.webp",
      source: {
        kind: "creative-homepage",
        page: "https://joshua.example/",
      },
    },
  ];

  assert.deepEqual(buildShowcaseItems(items, 10), []);
});

test("buildShowcaseItems keeps blog-host root permalinks out of Showcase", () => {
  assert.equal(isBlogHostedUrl("https://blog.joshua.example/jekyll/"), true);
  assert.equal(
    isBlogHostedUrl("https://www.blog.joshua.example/jekyll/"),
    true,
  );
  assert.equal(isBlogHostedUrl("https://blog/"), true);
  assert.equal(isBlogHostedUrl("https://joshua.example/jekyll/"), false);
  assert.equal(isBlogHostedUrl("not a url"), false);
  assert.equal(isBlogHostedUrl(null), false);
  assert.equal(
    isNamedRootProjectUrl("https://blog.joshua.example/jekyll/"),
    false,
  );

  const post = {
    content_type: "project",
    page_role: "project",
    published_at: "2026-12-06T00:00:00.000Z",
    url: "https://blog.joshua.example/jekyll/",
    site_origin: "https://blog.joshua.example",
    title: "Jekyll",
    summary: "Agora este blogue usa Jekyll!",
    image: "https://blog.joshua.example/assets/jekyll.webp",
    source: {
      kind: "creative-homepage",
      page: "https://blog.joshua.example/",
    },
  };

  assert.deepEqual(buildShowcaseItems([post], 10), []);
});

/**
 * Homepage-harvested single-segment product link.
 * @param {string} slug - Path segment, also used as the title.
 * @param {string} image - Poster URL.
 * @returns {Record<string, unknown>} Compact content item.
 */
function homepageProductLink(slug, image) {
  return {
    content_type: "project",
    page_role: "project",
    url: `https://joshua.example/${slug}`,
    site_origin: "https://joshua.example",
    title: slug.charAt(0).toUpperCase() + slug.slice(1),
    summary: "Building tools for focus and creative flow.",
    image,
    source: { kind: "creative-homepage", page: "https://joshua.example/" },
  };
}

test("buildShowcaseItems drops homepage links that share one site-wide image", () => {
  const siteCard = "https://joshua.example/_astro/site-social.jpeg";
  const items = buildShowcaseItems(
    [
      homepageProductLink("wallpapers", siteCard),
      homepageProductLink("content", siteCard),
    ],
    10,
  );

  assert.deepEqual(items, []);
});

test("buildShowcaseItems keeps a homepage link with its own poster", () => {
  const items = buildShowcaseItems(
    [
      homepageProductLink(
        "wallpapers",
        "https://joshua.example/_astro/wallpapers.webp",
      ),
      homepageProductLink(
        "content",
        "https://joshua.example/_astro/site-social.jpeg",
      ),
    ],
    10,
  );

  assert.deepEqual(
    items.map((item) => item.url),
    ["https://joshua.example/wallpapers", "https://joshua.example/content"],
  );
});

test("buildShowcaseItems only drops the homepage link when a poster is shared", () => {
  const poster = "https://joshua.example/assets/poster.webp";
  const items = buildShowcaseItems(
    [
      homepageProductLink("wallpapers", poster),
      {
        content_type: "project",
        page_role: "project",
        url: "https://joshua.example/projects/wallpapers-plugin",
        site_origin: "https://joshua.example",
        title: "Wallpapers plugin",
        summary: "A plugin that gives every note a wallpaper.",
        image: poster,
        published_at: "2026-12-01T00:00:00.000Z",
        source: {
          kind: "creative-index",
          page: "https://joshua.example/projects/",
        },
      },
    ],
    10,
    "2026-12-10T00:00:00.000Z",
  );

  assert.deepEqual(
    items.map((item) => item.url),
    ["https://joshua.example/projects/wallpapers-plugin"],
  );
});

test("buildShowcaseItems keeps .html index pages and design hubs out of Showcase", () => {
  const items = buildShowcaseItems(
    ["logs.html", "designs/"].map((page) => ({
      ...homepageProductLink(
        "placeholder",
        `https://joshua.example/screens/${page.replace(/\W/g, "")}.webp`,
      ),
      url: `https://joshua.example/${page}`,
      title: page.replace(/\W.*$/, ""),
    })),
    10,
  );

  assert.deepEqual(items, []);
});
