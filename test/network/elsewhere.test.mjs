/**
 * Goal: Cover elsewhere host classification, sanitize rules, and withElsewhere.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_ELSEWHERE_PER_PARTICIPANT,
  classifyElsewhereHost,
  elsewhereHostCatalog,
  elsewhereLabel,
  elsewhereProfileUrl,
  githubApiHeaders,
  githubProfileDisplayName,
  isElsewhereProfileUrl,
  isNewsletterHost,
  personNameFromElsewhere,
  resolveParticipantTitle,
  sanitizeElsewhere,
  withElsewhere,
  youtubeElsewhereRank,
} from "../../scripts/network/elsewhere.mjs";

/**
 * @param {string} hostname
 * @param {string} address
 * @returns {(hostname: string, options?: object) => Promise<object[]>}
 */
function fakeLookup(hostname, address = "93.184.216.34") {
  return async () => [{ address, family: 4 }];
}

test("classifyElsewhereHost maps international catalog hosts", () => {
  assert.equal(classifyElsewhereHost("github.com"), "github");
  assert.equal(classifyElsewhereHost("bsky.app"), "bluesky");
  assert.equal(classifyElsewhereHost("x.com"), "x");
  assert.equal(classifyElsewhereHost("twitter.com"), "x");
  assert.equal(classifyElsewhereHost("weibo.com"), "weibo");
  assert.equal(classifyElsewhereHost("vk.com"), "vk");
  assert.equal(classifyElsewhereHost("xiaohongshu.com"), "xiaohongshu");
  assert.equal(classifyElsewhereHost("mastodon.social"), "mastodon");
  assert.equal(classifyElsewhereHost("josh.substack.com"), "substack");
  assert.equal(classifyElsewhereHost("threads.net"), "threads");
  assert.equal(classifyElsewhereHost("www.threads.com"), "threads");
  assert.equal(classifyElsewhereHost("threads.com"), "threads");
  assert.equal(classifyElsewhereHost("discordapp.com"), "discord");
  assert.equal(classifyElsewhereHost("www.discordapp.com"), "discord");
  assert.equal(classifyElsewhereHost("buttondown.com"), "web");
  assert.equal(classifyElsewhereHost("www.buttondown.com"), "web");
  assert.equal(classifyElsewhereHost("libre.fm"), "librefm");
  assert.equal(classifyElsewhereHost("www.libre.fm"), "librefm");
  assert.equal(classifyElsewhereHost("xoxo.zone"), "mastodon");
  assert.equal(classifyElsewhereHost("www.xoxo.zone"), "mastodon");
  assert.equal(classifyElsewhereHost("personal.example"), "web");
  assert.equal(classifyElsewhereHost("social.joshuapsteele.com"), "web");
});

test("elsewhereLabel maps librefm and threads catalog names", () => {
  assert.equal(elsewhereLabel("librefm", "libre.fm"), "Libre.fm");
  assert.equal(elsewhereLabel("threads", "www.threads.com"), "Threads");
});

test("elsewhereLabel uses catalog names or hostname for web", () => {
  assert.equal(elsewhereLabel("github", "github.com"), "GitHub");
  assert.equal(elsewhereLabel("web", "notes.example"), "notes.example");
});

test("sanitizeElsewhere keeps classified public http(s) links", async () => {
  const result = await sanitizeElsewhere(
    [
      { href: "https://github.com/somejosh", me: true },
      {
        href: "https://bsky.app/profile/example.com",
        text: "Bluesky",
        me: true,
      },
      { href: "https://weibo.com/u/123", me: true },
      { href: "https://notes.example/about", me: true },
    ],
    {
      lookup: fakeLookup(),
    },
  );

  assert.deepEqual(result, [
    {
      url: "https://github.com/somejosh",
      network: "github",
      label: "GitHub",
    },
    {
      url: "https://bsky.app/profile/example.com",
      network: "bluesky",
      label: "Bluesky",
    },
    {
      url: "https://weibo.com/u/123",
      network: "weibo",
      label: "Weibo",
    },
    {
      url: "https://notes.example/about",
      network: "web",
      label: "notes.example",
    },
  ]);
});

test("sanitizeElsewhere keeps host-discovered social profiles without rel=me", async () => {
  const result = await sanitizeElsewhere(
    [
      { href: "https://github.com/joshuabaker", me: false },
      { href: "https://github.com/joshuabaker/some-repo", me: false },
      { href: "https://www.linkedin.com/in/thejoshuabaker", me: false },
      { href: "https://x.com/joshuabaker", me: false },
      { href: "https://notes.example/about", me: false },
    ],
    {
      lookup: fakeLookup(),
    },
  );

  assert.deepEqual(result, [
    {
      url: "https://github.com/joshuabaker",
      network: "github",
      label: "GitHub",
    },
    {
      url: "https://www.linkedin.com/in/thejoshuabaker",
      network: "linkedin",
      label: "LinkedIn",
    },
    {
      url: "https://x.com/joshuabaker",
      network: "x",
      label: "X",
    },
  ]);
});

test("sanitizeElsewhere points Substack icons at the publication, not its feed", async () => {
  const result = await sanitizeElsewhere(
    [
      { href: "https://chrisminnick.substack.com/feed", me: false },
      { href: "https://chrisminnick.substack.com/", me: false },
    ],
    { lookup: fakeLookup() },
  );

  assert.deepEqual(result, [
    {
      url: "https://chrisminnick.substack.com/",
      network: "substack",
      label: "Substack",
    },
  ]);
});

test("elsewhereProfileUrl rewrites Substack feed paths only", () => {
  for (const feedPath of ["/feed", "/feed/", "/rss", "/feed.xml"]) {
    assert.equal(
      elsewhereProfileUrl(
        new URL(`https://chrisminnick.substack.com${feedPath}?x=1`),
        "substack",
      ).href,
      "https://chrisminnick.substack.com/",
    );
  }

  const post = new URL("https://chrisminnick.substack.com/p/feed");
  assert.equal(elsewhereProfileUrl(post, "substack"), post);

  const other = new URL("https://example.tumblr.com/feed");
  assert.equal(elsewhereProfileUrl(other, "tumblr"), other);
});

test("sanitizeElsewhere drops non-me self-referral friend social links", async () => {
  const result = await sanitizeElsewhere(
    [
      {
        href: "https://github.com/JoshuaMorris",
        me: true,
      },
      {
        href: "https://www.twitch.tv/lilpeeeweee?utm_source=joshuamorris.info&utm_medium=referral",
        me: false,
      },
      {
        href: "https://medium.com/@hartsman?utm_source=joshuamorris.info&utm_medium=referral",
        me: false,
      },
      {
        href: "https://www.twitch.tv/ownchannel",
        me: false,
      },
    ],
    {
      lookup: fakeLookup(),
      participantOrigin: "https://joshuamorris.info",
    },
  );

  assert.deepEqual(
    result.map((entry) => entry.network),
    ["github", "twitch"],
  );
  assert.equal(result[1].url, "https://www.twitch.tv/ownchannel");
});

test("sanitizeElsewhere keeps rel=me even when referral UTMs are present", async () => {
  const result = await sanitizeElsewhere(
    [
      {
        href: "https://www.twitch.tv/me?utm_source=joshuamorris.info&utm_medium=referral",
        me: true,
      },
    ],
    {
      lookup: fakeLookup(),
      participantOrigin: "https://joshuamorris.info",
    },
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].network, "twitch");
});

test("sanitizeElsewhere referral filter covers primary label and invalid origins", async () => {
  const byPrimary = await sanitizeElsewhere(
    [
      {
        href: "https://medium.com/@friend?utm_source=joshuamorris&utm_medium=referral",
        me: false,
      },
    ],
    {
      lookup: fakeLookup(),
      participantOrigin: "https://joshuamorris.info",
    },
  );
  assert.deepEqual(byPrimary, []);

  const emptySource = await sanitizeElsewhere(
    [
      {
        href: "https://medium.com/@friend?utm_medium=referral",
        me: false,
      },
    ],
    {
      lookup: fakeLookup(),
      participantOrigin: "https://joshuamorris.info",
    },
  );
  assert.equal(emptySource.length, 1);

  const badOrigin = await sanitizeElsewhere(
    [
      {
        href: "https://medium.com/@friend?utm_source=joshuamorris.info&utm_medium=referral",
        me: false,
      },
    ],
    {
      lookup: fakeLookup(),
      participantOrigin: "not a url",
    },
  );
  assert.equal(badOrigin.length, 1);

  const emptyHost = await sanitizeElsewhere(
    [
      {
        href: "https://medium.com/@friend?utm_source=joshuamorris.info&utm_medium=referral",
        me: false,
      },
    ],
    {
      lookup: fakeLookup(),
      participantOrigin: "https://www.",
    },
  );
  assert.equal(emptyHost.length, 1);

  const noOrigin = await sanitizeElsewhere(
    [
      {
        href: "https://medium.com/@friend?utm_source=joshuamorris.info&utm_medium=referral",
        me: false,
      },
    ],
    {
      lookup: fakeLookup(),
    },
  );
  assert.equal(noOrigin.length, 1);
});

test("sanitizeElsewhere drops email, unsafe URLs, and duplicates", async () => {
  const result = await sanitizeElsewhere(
    [
      { href: "mailto:josh@example.com" },
      { href: "javascript:alert(1)" },
      { href: "ftp://files.example/me" },
      { href: "https://user:pass@github.com/x" },
      { href: "https://github.com/somejosh" },
      { href: "https://github.com/somejosh" },
      { href: "http://127.0.0.1/me" },
      { href: "https://localhost/me" },
      { url: "https://mastodon.social/@josh" },
    ],
    {
      lookup: async (hostname) => {
        if (hostname === "127.0.0.1" || hostname === "localhost") {
          return [{ address: "127.0.0.1", family: 4 }];
        }

        return [{ address: "93.184.216.34", family: 4 }];
      },
    },
  );

  assert.deepEqual(result, [
    {
      url: "https://github.com/somejosh",
      network: "github",
      label: "GitHub",
    },
    {
      url: "https://mastodon.social/@josh",
      network: "mastodon",
      label: "Mastodon",
    },
  ]);
});

test("sanitizeElsewhere enforces the per-participant cap", async () => {
  const raw = Array.from(
    { length: MAX_ELSEWHERE_PER_PARTICIPANT + 3 },
    (_, i) => ({
      href: `https://example.test/u/${i}`,
      me: true,
    }),
  );

  const result = await sanitizeElsewhere(raw, {
    lookup: fakeLookup(),
  });

  assert.equal(result.length, MAX_ELSEWHERE_PER_PARTICIPANT);
});

test("sanitizeElsewhere returns empty for non-arrays and isolates bad items", async () => {
  assert.deepEqual(await sanitizeElsewhere(null), []);
  assert.deepEqual(await sanitizeElsewhere(undefined), []);

  const result = await sanitizeElsewhere(
    [null, "nope", { href: "https://github.com/ok" }, { href: "" }],
    {
      lookup: fakeLookup(),
    },
  );

  assert.deepEqual(result, [
    {
      url: "https://github.com/ok",
      network: "github",
      label: "GitHub",
    },
  ]);
});

test("withElsewhere publishes elsewhere or omits the field", () => {
  const base = {
    origin: "https://example.com",
    elsewhere: [{ url: "https://old.example", network: "web", label: "old" }],
  };

  assert.deepEqual(
    withElsewhere(base, [
      {
        url: "https://github.com/x",
        network: "github",
        label: "GitHub",
      },
    ]).elsewhere,
    [
      {
        url: "https://github.com/x",
        network: "github",
        label: "GitHub",
      },
    ],
  );
  assert.equal(Object.hasOwn(withElsewhere(base, []), "elsewhere"), false);
  assert.equal(Object.hasOwn(withElsewhere(base, null), "elsewhere"), false);
});

// ─── elsewhereHostCatalog (lines 194-203) ────────────────────────────────────

test("elsewhereHostCatalog returns hosts and suffixes catalog (lines 194-203)", () => {
  const catalog = elsewhereHostCatalog();
  assert.ok(typeof catalog === "object");
  assert.ok(typeof catalog.hosts === "object");
  assert.ok(Array.isArray(catalog.suffixes));
  assert.ok(catalog.hosts["github.com"] === "github");
  assert.ok(catalog.suffixes.every((e) => e.suffix && e.network));
});

// ─── classifyElsewhereHost empty hostname (lines 217-218) ────────────────────

test("classifyElsewhereHost: empty or falsy hostname returns 'web' (lines 217-218)", () => {
  assert.equal(classifyElsewhereHost(""), "web");
  assert.equal(classifyElsewhereHost(null), "web");
  assert.equal(classifyElsewhereHost("  "), "web");
});

// ─── isElsewhereProfileUrl — uncovered switch cases ──────────────────────────

test("isElsewhereProfileUrl: instagram/tiktok/other social (lines 342-345)", () => {
  const make = (href) => new URL(href);
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.instagram.com/joshjosh"),
      "instagram",
    ),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://www.tiktok.com/@joshjosh"), "tiktok"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.instagram.com/share/"),
      "instagram",
    ),
    false,
  );
});

test("isElsewhereProfileUrl: threads (lines 347-349)", () => {
  const make = (href) => new URL(href);
  assert.equal(
    isElsewhereProfileUrl(make("https://www.threads.net/@joshjosh"), "threads"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://www.threads.com/@joshjosh"), "threads"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://www.threads.net/joshjosh"), "threads"),
    true,
  );
});

test("isElsewhereProfileUrl: bluesky (line 351)", () => {
  const url = new URL("https://bsky.app/profile/joshjosh.bsky.social");
  assert.equal(isElsewhereProfileUrl(url, "bluesky"), true);
  const bad = new URL("https://bsky.app/notprofile/joshjosh");
  assert.equal(isElsewhereProfileUrl(bad, "bluesky"), false);
});

test("isElsewhereProfileUrl: youtube (lines 353-359)", () => {
  const make = (href) => new URL(href);
  assert.equal(
    isElsewhereProfileUrl(make("https://www.youtube.com/@joshjosh"), "youtube"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.youtube.com/channel/UC123"),
      "youtube",
    ),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.youtube.com/c/joshjosh"),
      "youtube",
    ),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.youtube.com/user/joshjosh"),
      "youtube",
    ),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.youtube.com/watch?v=123"),
      "youtube",
    ),
    true,
  );
});

test("isElsewhereProfileUrl: facebook (lines 361-364)", () => {
  const make = (href) => new URL(href);
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.facebook.com/joshjosh"),
      "facebook",
    ),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.facebook.com/share/link"),
      "facebook",
    ),
    false,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://www.facebook.com/login"), "facebook"),
    false,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make(
        "https://facebook.com/sharer/sharer.php?u=https%3A%2F%2Fexample.com%2F",
      ),
      "facebook",
    ),
    false,
  );
});

test("isElsewhereProfileUrl: reddit profiles only, not submit buttons", () => {
  const make = (href) => new URL(href);
  assert.equal(
    isElsewhereProfileUrl(
      make("https://www.reddit.com/user/joshjosh"),
      "reddit",
    ),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://reddit.com/u/joshjosh"), "reddit"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make(
        "https://reddit.com/submit?url=https%3A%2F%2Fjoshuapsteele.com%2Fabout%2F&title=About",
      ),
      "reddit",
    ),
    false,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://www.reddit.com/r/webdev"), "reddit"),
    false,
  );
});

test("sanitizeElsewhere drops reddit submit and other share buttons even with rel=me", async () => {
  const result = await sanitizeElsewhere(
    [
      {
        href: "https://reddit.com/submit?url=https%3A%2F%2Fexample.com%2F&title=About",
        me: true,
      },
      {
        href: "https://facebook.com/sharer/sharer.php?u=https%3A%2F%2Fexample.com%2F",
        me: true,
      },
      {
        href: "https://telegram.me/share/url?url=https%3A%2F%2Fexample.com%2F",
        me: true,
      },
      { href: "https://www.reddit.com/user/joshjosh", me: true },
    ],
    { lookup: fakeLookup("example.com") },
  );

  assert.deepEqual(
    result.map((item) => item.url),
    ["https://www.reddit.com/user/joshjosh"],
  );
});

test("isElsewhereProfileUrl: discord (lines 370-372)", () => {
  const make = (href) => new URL(href);
  assert.equal(
    isElsewhereProfileUrl(make("https://discord.com/users/12345"), "discord"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://discordapp.com/users/thejoshmuller"),
      "discord",
    ),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://discord.gg/invite/abc"), "discord"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://discord.com/invite/abc"), "discord"),
    true,
  );
});

test("isElsewhereProfileUrl: telegram (line 374)", () => {
  const make = (href) => new URL(href);
  assert.equal(
    isElsewhereProfileUrl(make("https://t.me/joshjosh"), "telegram"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://telegram.me/share/url?url=https%3A%2F%2Fexample.com%2F"),
      "telegram",
    ),
    false,
  );
});

test("isElsewhereProfileUrl: medium/substack/bandcamp and similar return true (line 390)", () => {
  const make = (href) => new URL(href);
  assert.equal(
    isElsewhereProfileUrl(make("https://joshjosh.medium.com/"), "medium"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://joshjosh.substack.com/"), "substack"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://libre.fm/user/artlung"), "librefm"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://libre.fm/"), "librefm"),
    false,
  );
  assert.equal(
    isElsewhereProfileUrl(make("https://joshjosh.bandcamp.com/"), "bandcamp"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(
      make("https://stackoverflow.com/users/123"),
      "stackoverflow",
    ),
    true,
  );
});

test("isNewsletterHost recognizes Buttondown and skips it in sanitizeElsewhere", async () => {
  assert.equal(isNewsletterHost(""), false);
  assert.equal(isNewsletterHost(null), false);
  assert.equal(isNewsletterHost("   "), false);
  assert.equal(isNewsletterHost("buttondown.com"), true);
  assert.equal(isNewsletterHost("www.buttondown.com"), true);
  assert.equal(isNewsletterHost("example.buttondown.com"), true);
  assert.equal(isNewsletterHost("libre.fm"), false);

  const result = await sanitizeElsewhere(
    [
      { href: "https://buttondown.com/joshuapsteele/", me: true },
      { href: "https://buttondown.com/", me: true },
      { href: "https://libre.fm/user/artlung", me: true },
      { href: "https://xoxo.zone/@artlung", me: true },
    ],
    { lookup: fakeLookup("example.com") },
  );

  assert.deepEqual(
    result.map((item) => ({ network: item.network, url: item.url })),
    [
      {
        network: "librefm",
        url: "https://libre.fm/user/artlung",
      },
      {
        network: "mastodon",
        url: "https://xoxo.zone/@artlung",
      },
    ],
  );
});

test("isElsewhereProfileUrl: web returns false (line 392)", () => {
  const url = new URL("https://notes.example/about");
  assert.equal(isElsewhereProfileUrl(url, "web"), false);
});

test("isElsewhereProfileUrl: unknown network returns false (line 394)", () => {
  const url = new URL("https://unknown-platform.example/user");
  assert.equal(isElsewhereProfileUrl(url, "unknown-platform"), false);
});

// ─── sanitizeElsewhere invalid URL catch (lines 451-452) ─────────────────────

test("sanitizeElsewhere: invalid href that passes normalizeText but fails new URL() is skipped (lines 451-452)", async () => {
  const result = await sanitizeElsewhere([{ href: ":::invalid-url:::" }], {
    lookup: fakeLookup(),
  });
  assert.deepEqual(result, []);
});

// ─── sanitizeElsewhere duplicate network dedup (lines 487-488) ───────────────

test("sanitizeElsewhere: second link for same network is deduplicated (lines 487-488)", async () => {
  // Two different GitHub URLs for the same network — second fires seenNetworks guard.
  const result = await sanitizeElsewhere(
    [
      { href: "https://github.com/user1", me: false },
      { href: "https://github.com/user2", me: false },
    ],
    { lookup: fakeLookup() },
  );
  // Only the first github profile is kept
  assert.equal(result.length, 1);
  assert.equal(result[0].url, "https://github.com/user1");
});

test("isElsewhereProfileUrl accepts cssbattle and codepen profile paths", () => {
  assert.equal(
    isElsewhereProfileUrl(
      new URL("https://cssbattle.dev/player/a"),
      "cssbattle",
    ),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(new URL("https://cssbattle.dev/play"), "cssbattle"),
    false,
  );
  assert.equal(
    isElsewhereProfileUrl(new URL("https://codepen.io/someone"), "codepen"),
    true,
  );
  assert.equal(
    isElsewhereProfileUrl(new URL("https://codepen.io/pen/abc"), "codepen"),
    false,
  );
  assert.equal(youtubeElsewhereRank(new URL("https://youtube.com/feed")), 0);
  assert.equal(youtubeElsewhereRank(new URL("https://www.youtube.com/")), 0);
});

test("classifyElsewhereHost maps cssbattle and codepen", () => {
  assert.equal(classifyElsewhereHost("cssbattle.dev"), "cssbattle");
  assert.equal(classifyElsewhereHost("www.cssbattle.dev"), "cssbattle");
  assert.equal(classifyElsewhereHost("codepen.io"), "codepen");
  assert.equal(elsewhereLabel("cssbattle"), "CSS Battle");
  assert.equal(elsewhereLabel("codepen"), "CodePen");
});

test("sanitizeElsewhere prefers YouTube channel over watch", async () => {
  assert.equal(youtubeElsewhereRank(new URL("https://youtube.com/@maker")), 2);
  assert.equal(
    youtubeElsewhereRank(new URL("https://youtube.com/watch?v=1")),
    1,
  );
  const result = await sanitizeElsewhere(
    [
      { href: "https://www.youtube.com/watch?v=abc", me: false },
      { href: "https://www.youtube.com/@maker", me: false },
    ],
    { lookup: fakeLookup() },
  );
  assert.equal(result.length, 1);
  assert.match(result[0].url, /@maker/);
});

// ─── Phase-3 branch gap closers ───────────────────────────────────────────────

// elsewhereLabel: unknown network + null hostname fires || "" and || web (L244, L248)
test("elsewhereLabel: unknown network with null hostname falls back to ELSEWHERE_LABELS.web (L244, L248)", () => {
  // network not in ELSEWHERE_LABELS → goes to L244
  // null hostname → String(null || "") = "" → L244 fires
  // "" is falsy → falls back to ELSEWHERE_LABELS.web → L248 fires
  const label = elsewhereLabel("custom-network", null);
  assert.ok(typeof label === "string" && label.length > 0);
});

// isElsewhereProfileUrl: mastodon with 1 segment, no @ fires segments.length === 1 (L367)
test("isElsewhereProfileUrl: mastodon single-segment path without @ fires length === 1 branch (L367)", () => {
  const url = new URL("https://mastodon.social/somepath");
  // first = "somepath" (no @), segments.length = 1 → L367 second operand fires
  assert.equal(isElsewhereProfileUrl(url, "mastodon"), true);
});

// isElsewhereProfileUrl: discord.gg with non-users/invite first segment fires hostname check (L371)
test("isElsewhereProfileUrl: discord.gg non-invite URL fires hostname === 'discord.gg' branch (L371)", () => {
  const url = new URL("https://discord.gg/server-name");
  // first = "server-name" (not "users" nor "invite") → L371: url.hostname === "discord.gg" fires
  assert.equal(isElsewhereProfileUrl(url, "discord"), true);
});

test("githubProfileDisplayName reads person-shaped API name", async () => {
  // External boundary: GitHub Users API.
  const fetchMock = async (url) => {
    assert.equal(String(url), "https://api.github.com/users/joshcanhelp");
    return {
      ok: true,
      async json() {
        return { name: "Josh Cunningham", login: "joshcanhelp" };
      },
    };
  };

  assert.equal(
    await githubProfileDisplayName("https://github.com/joshcanhelp", {
      fetch: fetchMock,
    }),
    "Josh Cunningham",
  );
});

test("githubProfileDisplayName ignores non-person API names and failures", async () => {
  assert.equal(
    await githubProfileDisplayName("https://github.com/joshcanhelp", {
      fetch: async () => ({
        ok: true,
        async json() {
          return { name: null };
        },
      }),
    }),
    "",
  );
  assert.equal(
    await githubProfileDisplayName("https://github.com/joshcanhelp", {
      fetch: async () => ({
        ok: true,
        async json() {
          return { name: "joshcanhelp" };
        },
      }),
    }),
    "",
  );
  assert.equal(
    await githubProfileDisplayName("https://github.com/joshcanhelp/repo", {
      fetch: async () => {
        throw new Error("should not fetch repos");
      },
    }),
    "",
  );
  assert.equal(
    await githubProfileDisplayName("https://github.com/joshcanhelp", {
      fetch: async () => ({
        ok: false,
        async json() {
          return {};
        },
      }),
    }),
    "",
  );
});

test("githubProfileDisplayName returns empty for bad inputs and fetch errors", async () => {
  // nullish `fetch` falls through to globalThis.fetch via ?? — use a non-function.
  assert.equal(
    await githubProfileDisplayName("https://github.com/joshcanhelp", {
      fetch: 123,
    }),
    "",
  );
  assert.equal(
    await githubProfileDisplayName(42, { fetch: async () => ({}) }),
    "",
  );
  assert.equal(
    await githubProfileDisplayName("not a url", {
      fetch: async () => {
        throw new Error("should not fetch");
      },
    }),
    "",
  );
  assert.equal(
    await githubProfileDisplayName("https://github.com/joshcanhelp", {
      fetch: async () => {
        throw new Error("network down");
      },
    }),
    "",
  );

  // Cover options.fetch ?? globalThis.fetch without hitting the network.
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    async json() {
      return {};
    },
  });
  try {
    assert.equal(
      await githubProfileDisplayName("https://github.com/joshcanhelp"),
      "",
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("personNameFromElsewhere uses the first GitHub profile name", async () => {
  // External boundary: GitHub Users API.
  const fetchMock = async () => ({
    ok: true,
    async json() {
      return { name: "Josh Cunningham" };
    },
  });

  assert.equal(
    await personNameFromElsewhere(
      [
        {
          url: "https://x.com/joshcanhelp",
          network: "x",
          label: "X",
        },
        {
          url: "https://github.com/joshcanhelp",
          network: "github",
          label: "GitHub",
        },
      ],
      { fetch: fetchMock },
    ),
    "Josh Cunningham",
  );
});

test("personNameFromElsewhere returns empty without usable GitHub profiles", async () => {
  assert.equal(await personNameFromElsewhere(null), "");
  assert.equal(await personNameFromElsewhere("github"), "");
  assert.equal(await personNameFromElsewhere([]), "");
  assert.equal(
    await personNameFromElsewhere(
      [
        null,
        { network: "x", url: "https://x.com/josh" },
        { network: "github", url: "https://github.com/joshcanhelp/repo" },
        { network: "github", url: 42 },
      ],
      {
        fetch: async () => {
          throw new Error("should not fetch non-profile");
        },
      },
    ),
    "",
  );
});

test("resolveParticipantTitle falls back through author and elsewhere", async () => {
  assert.equal(
    await resolveParticipantTitle(
      { authorName: "Josh Cunningham", elsewhere: [] },
      "example.com",
    ),
    "Josh Cunningham",
  );
  assert.equal(
    await resolveParticipantTitle({ elsewhere: [] }, "example.com"),
    "example.com",
  );
  assert.equal(
    await resolveParticipantTitle(
      {
        authorName: "Staff",
        ogSiteName: "Example Garden",
        elsewhere: [],
      },
      "example.com",
    ),
    "Example Garden",
  );
  assert.equal(
    await resolveParticipantTitle(
      {
        authorName: "Josh Can Help",
        elsewhere: [
          {
            url: "https://github.com/joshcanhelp",
            network: "github",
            label: "GitHub",
          },
        ],
      },
      "www.joshcanhelp.com",
      {
        fetch: async () => ({
          ok: true,
          async json() {
            return { name: "Josh Cunningham" };
          },
        }),
      },
    ),
    "Josh Cunningham",
  );
});

test("githubApiHeaders includes bearer token from options or env", () => {
  const previous = process.env.GITHUB_TOKEN;
  delete process.env.GITHUB_TOKEN;
  delete process.env.NETWORK_GITHUB_TOKEN;

  try {
    assert.deepEqual(githubApiHeaders(), {
      Accept: "application/vnd.github+json",
      "User-Agent": "Joshternet-Joshbot (+https://joshternet.org/joshbot)",
    });
    assert.equal(
      githubApiHeaders({ token: " test-token " }).Authorization,
      "Bearer test-token",
    );
    process.env.GITHUB_TOKEN = "env-token";
    assert.equal(githubApiHeaders().Authorization, "Bearer env-token");
  } finally {
    if (previous === undefined) {
      delete process.env.GITHUB_TOKEN;
    } else {
      process.env.GITHUB_TOKEN = previous;
    }
    delete process.env.NETWORK_GITHUB_TOKEN;
  }
});

test("resolveParticipantTitle prefers GitHub name over slogan site name", async () => {
  // External boundary: GitHub Users API.
  const fetchMock = async () => ({
    ok: true,
    async json() {
      return { name: "Josh Cunningham" };
    },
  });

  assert.equal(
    await resolveParticipantTitle(
      {
        ogSiteName: "Josh Can Help",
        documentTitle: "Josh Can Help - Software",
        elsewhere: [
          {
            url: "https://github.com/joshcanhelp",
            network: "github",
            label: "GitHub",
          },
        ],
      },
      "www.joshcanhelp.com",
      { fetch: fetchMock },
    ),
    "Josh Cunningham",
  );
});
