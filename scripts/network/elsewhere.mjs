/**
 * Goal: Discover participant-published profile links (`rel="me"` and catalog
 * social hosts), classify them, and publish safe presentation data.
 * Inputs: raw elsewhere ads from homepage metadata. Outputs: `{url, network, label}[]`.
 * Errors: unsafe or non-http(s) URLs are skipped; they never drop the participant.
 * Acceptance: email ignored; rel=me kept (including web); host discovery limited to
 * catalog profile URLs; one icon per network.
 */
import dns from "node:dns/promises";

import { USER_AGENT } from "../nlp/lib.mjs";
import {
  assertPublicURL,
  chooseTitle,
  looksLikePersonName,
  normalizeText,
} from "./lib.mjs";

export const MAX_ELSEWHERE_PER_PARTICIPANT = 12;

/**
 * Stable English labels for known network ids.
 * @type {Record<string, string>}
 */
export const ELSEWHERE_LABELS = {
  x: "X",
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  reddit: "Reddit",
  discord: "Discord",
  twitch: "Twitch",
  github: "GitHub",
  gitlab: "GitLab",
  bluesky: "Bluesky",
  threads: "Threads",
  tumblr: "Tumblr",
  pinterest: "Pinterest",
  snapchat: "Snapchat",
  telegram: "Telegram",
  medium: "Medium",
  substack: "Substack",
  patreon: "Patreon",
  vimeo: "Vimeo",
  cssbattle: "CSS Battle",
  codepen: "CodePen",
  soundcloud: "SoundCloud",
  spotify: "Spotify",
  bandcamp: "Bandcamp",
  flickr: "Flickr",
  stackoverflow: "Stack Overflow",
  keybase: "Keybase",
  matrix: "Matrix",
  weibo: "Weibo",
  bilibili: "Bilibili",
  xiaohongshu: "Xiaohongshu",
  zhihu: "Zhihu",
  line: "LINE",
  kakao: "Kakao",
  naver: "Naver",
  pixiv: "Pixiv",
  vk: "VK",
  odnoklassniki: "Odnoklassniki",
  mastodon: "Mastodon",
  librefm: "Libre.fm",
  web: "Web",
};

/**
 * Newsletter-host platforms. These may appear as feeds or subscribe URLs, but
 * they are not Elsewhere social icons on Network cards.
 * @type {ReadonlySet<string>}
 */
export const NEWSLETTER_HOSTS = new Set([
  "buttondown.com",
  "www.buttondown.com",
]);

/**
 * Exact hostname → network id.
 * @type {Record<string, string>}
 */
const HOST_NETWORKS = {
  "x.com": "x",
  "twitter.com": "x",
  "mobile.twitter.com": "x",
  "www.twitter.com": "x",
  "facebook.com": "facebook",
  "www.facebook.com": "facebook",
  "fb.com": "facebook",
  "fb.me": "facebook",
  "m.facebook.com": "facebook",
  "instagram.com": "instagram",
  "www.instagram.com": "instagram",
  "youtube.com": "youtube",
  "www.youtube.com": "youtube",
  "m.youtube.com": "youtube",
  "youtu.be": "youtube",
  "linkedin.com": "linkedin",
  "www.linkedin.com": "linkedin",
  "tiktok.com": "tiktok",
  "www.tiktok.com": "tiktok",
  "vm.tiktok.com": "tiktok",
  "reddit.com": "reddit",
  "www.reddit.com": "reddit",
  "old.reddit.com": "reddit",
  "discord.com": "discord",
  "discord.gg": "discord",
  "discordapp.com": "discord",
  "www.discordapp.com": "discord",
  "twitch.tv": "twitch",
  "www.twitch.tv": "twitch",
  "github.com": "github",
  "www.github.com": "github",
  "gitlab.com": "gitlab",
  "www.gitlab.com": "gitlab",
  "bsky.app": "bluesky",
  "threads.net": "threads",
  "www.threads.net": "threads",
  "threads.com": "threads",
  "www.threads.com": "threads",
  "tumblr.com": "tumblr",
  "www.tumblr.com": "tumblr",
  "pinterest.com": "pinterest",
  "www.pinterest.com": "pinterest",
  "pin.it": "pinterest",
  "snapchat.com": "snapchat",
  "www.snapchat.com": "snapchat",
  "t.me": "telegram",
  "telegram.me": "telegram",
  "telegram.org": "telegram",
  "medium.com": "medium",
  "www.medium.com": "medium",
  "substack.com": "substack",
  "www.substack.com": "substack",
  "patreon.com": "patreon",
  "www.patreon.com": "patreon",
  "vimeo.com": "vimeo",
  "www.vimeo.com": "vimeo",
  "cssbattle.dev": "cssbattle",
  "www.cssbattle.dev": "cssbattle",
  "codepen.io": "codepen",
  "www.codepen.io": "codepen",
  "soundcloud.com": "soundcloud",
  "www.soundcloud.com": "soundcloud",
  "open.spotify.com": "spotify",
  "spotify.com": "spotify",
  "bandcamp.com": "bandcamp",
  "flickr.com": "flickr",
  "www.flickr.com": "flickr",
  "stackoverflow.com": "stackoverflow",
  "www.stackoverflow.com": "stackoverflow",
  "keybase.io": "keybase",
  "matrix.to": "matrix",
  "weibo.com": "weibo",
  "www.weibo.com": "weibo",
  "m.weibo.cn": "weibo",
  "bilibili.com": "bilibili",
  "www.bilibili.com": "bilibili",
  "space.bilibili.com": "bilibili",
  "xiaohongshu.com": "xiaohongshu",
  "www.xiaohongshu.com": "xiaohongshu",
  "xhslink.com": "xiaohongshu",
  "zhihu.com": "zhihu",
  "www.zhihu.com": "zhihu",
  "line.me": "line",
  "page.line.me": "line",
  "story.kakao.com": "kakao",
  "open.kakao.com": "kakao",
  "naver.com": "naver",
  "www.naver.com": "naver",
  "blog.naver.com": "naver",
  "pixiv.net": "pixiv",
  "www.pixiv.net": "pixiv",
  "vk.com": "vk",
  "www.vk.com": "vk",
  "vk.ru": "vk",
  "m.vk.com": "vk",
  "ok.ru": "odnoklassniki",
  "www.ok.ru": "odnoklassniki",
  "mastodon.social": "mastodon",
  "mastodon.online": "mastodon",
  "mastodon.world": "mastodon",
  "mstdn.social": "mastodon",
  "mstdn.jp": "mastodon",
  "fosstodon.org": "mastodon",
  "hachyderm.io": "mastodon",
  "infosec.exchange": "mastodon",
  "tech.lgbt": "mastodon",
  "indieweb.social": "mastodon",
  "mas.to": "mastodon",
  "chaos.social": "mastodon",
  "octodon.social": "mastodon",
  "pawoo.net": "mastodon",
  "m.cmx.im": "mastodon",
  "xoxo.zone": "mastodon",
  "www.xoxo.zone": "mastodon",
  "libre.fm": "librefm",
  "www.libre.fm": "librefm",
};

/**
 * True when the host is a newsletter platform (subscribe/host), not a social profile.
 * @param {string} hostname
 * @returns {boolean}
 */
export function isNewsletterHost(hostname) {
  const host = String(hostname || "")
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");

  if (!host) {
    return false;
  }

  if (NEWSLETTER_HOSTS.has(host)) {
    return true;
  }

  for (const known of NEWSLETTER_HOSTS) {
    if (known.startsWith("www.")) {
      continue;
    }

    if (host.endsWith(`.${known}`)) {
      return true;
    }
  }

  return false;
}

/**
 * Suffix patterns for multi-tenant hosts (checked after exact map).
 * @type {Array<{suffix: string, network: string}>}
 */
const HOST_SUFFIXES = [
  { suffix: ".substack.com", network: "substack" },
  { suffix: ".medium.com", network: "medium" },
  { suffix: ".bandcamp.com", network: "bandcamp" },
  { suffix: ".tumblr.com", network: "tumblr" },
  { suffix: ".github.io", network: "github" },
  { suffix: ".gitlab.io", network: "gitlab" },
];

/**
 * Catalog passed into the browser extractor for non-rel social discovery.
 * @returns {{
 *   hosts: Record<string, string>,
 *   suffixes: Array<{suffix: string, network: string}>,
 * }}
 */
export function elsewhereHostCatalog() {
  return {
    hosts: {
      ...HOST_NETWORKS,
    },
    suffixes: HOST_SUFFIXES.map((entry) => ({
      suffix: entry.suffix,
      network: entry.network,
    })),
  };
}

/**
 * Classifies a hostname into a catalog network id.
 * @param {string} hostname
 * @returns {string}
 */
export function classifyElsewhereHost(hostname) {
  const host = String(hostname || "")
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");

  if (!host) {
    return "web";
  }

  if (Object.hasOwn(HOST_NETWORKS, host)) {
    return HOST_NETWORKS[host];
  }

  for (const entry of HOST_SUFFIXES) {
    if (host.endsWith(entry.suffix)) {
      return entry.network;
    }
  }

  return "web";
}

/**
 * Resolves a display label for a classified elsewhere link.
 * @param {string} network
 * @param {string} hostname
 * @returns {string}
 */
export function elsewhereLabel(network, hostname) {
  if (network !== "web" && Object.hasOwn(ELSEWHERE_LABELS, network)) {
    return ELSEWHERE_LABELS[network];
  }

  const host = String(hostname || "")
    .trim()
    .toLowerCase();

  return host || ELSEWHERE_LABELS.web;
}

const GITHUB_RESERVED = new Set([
  "about",
  "account",
  "blog",
  "contact",
  "customer",
  "enterprise",
  "events",
  "explore",
  "features",
  "home",
  "issues",
  "join",
  "login",
  "logout",
  "marketplace",
  "new",
  "nonprofit",
  "notifications",
  "organizations",
  "pricing",
  "pulls",
  "search",
  "security",
  "settings",
  "site",
  "sponsors",
  "topics",
  "trending",
]);

const X_RESERVED = new Set([
  "compose",
  "explore",
  "hashtag",
  "home",
  "i",
  "intent",
  "login",
  "messages",
  "notifications",
  "search",
  "settings",
  "share",
  "signup",
  "tos",
]);

/**
 * Returns path segments without empties.
 * @param {URL} url
 * @returns {string[]}
 */
function pathSegments(url) {
  return url.pathname.split("/").filter(Boolean);
}

/**
 * Host-discovered social links must look like profiles, not repos or share intents.
 * `rel="me"` links skip this filter.
 * @param {URL} url
 * @param {string} network
 * @returns {boolean}
 */
export function isElsewhereProfileUrl(url, network) {
  const segments = pathSegments(url);
  const first = (segments[0] || "").toLowerCase();

  switch (network) {
    case "github":
    case "gitlab":
      return (
        segments.length === 1 && first !== "" && !GITHUB_RESERVED.has(first)
      );
    case "linkedin":
      return first === "in" && segments.length >= 2;
    case "x":
      return segments.length === 1 && first !== "" && !X_RESERVED.has(first);
    case "instagram":
    case "tiktok":
    case "pinterest":
    case "snapchat":
    case "twitch":
    case "patreon":
    case "keybase":
    case "vk":
    case "pixiv":
    case "zhihu":
    case "weibo":
    case "naver":
      return (
        segments.length >= 1 &&
        !["share", "intent", "login", "signup"].includes(first)
      );
    case "reddit":
      // Profiles only (/user/name, /u/name)—not /submit share buttons or /r/subs.
      return (
        (first === "user" || first === "u") &&
        segments.length >= 2 &&
        Boolean(segments[1])
      );
    case "threads":
      return (
        segments.length >= 1 && (first.startsWith("@") || segments.length >= 1)
      );
    case "bluesky":
      return first === "profile" && segments.length >= 2;
    case "youtube":
      return (
        first.startsWith("@") ||
        first === "channel" ||
        first === "c" ||
        first === "user" ||
        first === "watch"
      );
    case "cssbattle":
      return segments.length >= 1 && first !== "" && first !== "play";
    case "codepen":
      return segments.length >= 1 && first !== "" && first !== "pen";
    case "facebook":
      return (
        segments.length >= 1 &&
        !["share", "sharer", "dialog", "login", "watch"].includes(first)
      );
    case "mastodon":
      return (
        segments.length >= 1 && (first.startsWith("@") || segments.length === 1)
      );
    case "discord":
      return (
        first === "users" || first === "invite" || url.hostname === "discord.gg"
      );
    case "telegram":
      return (
        segments.length >= 1 &&
        !["share", "shareurl", "login", "signup"].includes(first)
      );
    case "medium":
    case "substack":
    case "tumblr":
    case "bandcamp":
    case "soundcloud":
    case "spotify":
    case "vimeo":
    case "flickr":
    case "bilibili":
    case "xiaohongshu":
    case "line":
    case "kakao":
    case "odnoklassniki":
    case "stackoverflow":
    case "matrix":
      return true;
    case "librefm":
      return first === "user" && segments.length >= 2;
    case "web":
      return false;
    default:
      return false;
  }
}

/**
 * Prefer YouTube channel/profile URLs over a lone /watch link for the
 * single Elsewhere YouTube slot.
 * @param {URL} url
 * @returns {number}
 */
export function youtubeElsewhereRank(url) {
  const first = (pathSegments(url)[0] || "").toLowerCase();

  if (
    first.startsWith("@") ||
    first === "channel" ||
    first === "c" ||
    first === "user"
  ) {
    return 2;
  }

  if (first === "watch") {
    return 1;
  }

  return 0;
}

/**
 * True when a non-me social URL is tagged as an outbound referral from this
 * participant (friends’ profiles linked with utm_source=this-site).
 * @param {URL} url
 * @param {string} participantOrigin
 * @returns {boolean}
 */
function isSelfReferralElsewhere(url, participantOrigin) {
  if (!participantOrigin || typeof participantOrigin !== "string") {
    return false;
  }

  const medium = String(url.searchParams.get("utm_medium") || "")
    .trim()
    .toLocaleLowerCase("en-US");

  if (medium !== "referral") {
    return false;
  }

  const source = String(url.searchParams.get("utm_source") || "")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/^www\./u, "");

  if (!source) {
    return false;
  }

  let host = "";

  try {
    host = new URL(participantOrigin).hostname
      .toLocaleLowerCase("en-US")
      .replace(/^www\./u, "");
  } catch {
    return false;
  }

  if (!host) {
    return false;
  }

  if (source === host) {
    return true;
  }

  const primary = host.split(".").filter(Boolean)[0];

  return Boolean(primary) && source === primary;
}

const SUBSTACK_FEED_PATH = /^\/(?:feed|rss)(?:\.xml)?\/?$/i;

/**
 * Elsewhere icons point at a profile page, not a machine-readable feed.
 * A Substack feed URL (`/feed`, `/rss`, `/feed.xml`) becomes the publication
 * home page on the same host.
 * @param {URL} url
 * @param {string} network
 * @returns {URL}
 */
export function elsewhereProfileUrl(url, network) {
  if (network !== "substack" || !SUBSTACK_FEED_PATH.test(url.pathname)) {
    return url;
  }

  return new URL("/", url.origin);
}

/**
 * Validates and classifies elsewhere links for publication.
 * Accepts `rel="me"` ads and catalog social profile links without rel.
 * Bad items are skipped; they do not reject the participant.
 * @param {unknown} rawElsewhere
 * @param {{
 *   lookup?: typeof dns.lookup,
 *   cache?: Map<string, unknown>,
 *   participantOrigin?: string,
 * }} [options]
 * @returns {Promise<Array<{url: string, network: string, label: string}>>}
 */
export async function sanitizeElsewhere(
  rawElsewhere,
  { lookup = dns.lookup, cache = new Map(), participantOrigin = "" } = {},
) {
  if (!Array.isArray(rawElsewhere)) {
    return [];
  }

  const elsewhere = [];
  const seenUrls = new Set();
  /** @type {Map<string, number>} */
  const networkIndex = new Map();

  for (const candidate of rawElsewhere) {
    if (elsewhere.length >= MAX_ELSEWHERE_PER_PARTICIPANT) {
      break;
    }

    if (!candidate || typeof candidate !== "object") {
      continue;
    }

    let href = "";

    if (typeof candidate.href === "string") {
      href = candidate.href;
    } else if (typeof candidate.url === "string") {
      href = candidate.url;
    }

    const trimmed = normalizeText(href);

    if (!trimmed) {
      continue;
    }

    const fromMe = candidate.me === true;

    let parsed;

    try {
      parsed = new URL(trimmed);
    } catch {
      continue;
    }

    if (parsed.protocol === "mailto:") {
      continue;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      continue;
    }

    try {
      const publicUrl = await assertPublicURL(parsed.href, {
        lookup,
        cache,
      });

      if (isNewsletterHost(publicUrl.hostname)) {
        continue;
      }

      const network = classifyElsewhereHost(publicUrl.hostname);
      const url = elsewhereProfileUrl(publicUrl, network);
      const normalized = url.href;

      if (seenUrls.has(normalized)) {
        continue;
      }

      // Share/submit chrome must never become a card icon—even with rel=me.
      if (
        (network === "reddit" ||
          network === "facebook" ||
          network === "telegram") &&
        !isElsewhereProfileUrl(url, network)
      ) {
        continue;
      }

      if (!fromMe) {
        if (network === "web") {
          continue;
        }

        if (!isElsewhereProfileUrl(url, network)) {
          continue;
        }

        if (isSelfReferralElsewhere(url, participantOrigin)) {
          continue;
        }
      }

      const label = elsewhereLabel(network, url.hostname);
      const entry = {
        url: normalized,
        network,
        label,
      };

      // One icon per network; YouTube prefers channel over /watch.
      if (network !== "web" && networkIndex.has(network)) {
        const existingAt = /** @type {number} */ (networkIndex.get(network));
        const existing = elsewhere[existingAt];

        if (
          network === "youtube" &&
          youtubeElsewhereRank(url) >
            youtubeElsewhereRank(new URL(existing.url))
        ) {
          seenUrls.delete(existing.url);
          seenUrls.add(normalized);
          elsewhere[existingAt] = entry;
        }

        continue;
      }

      seenUrls.add(normalized);

      if (network !== "web") {
        networkIndex.set(network, elsewhere.length);
      }

      elsewhere.push(entry);
    } catch {
      continue;
    }
  }

  return elsewhere;
}

/**
 * Headers for GitHub Users API calls.
 * Uses NETWORK_GITHUB_TOKEN or GITHUB_TOKEN when present so Actions stays
 * under authenticated rate limits as the network grows.
 * @param {{ token?: string }} [options]
 * @returns {Record<string, string>}
 */
export function githubApiHeaders(options = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": USER_AGENT,
  };
  const token =
    (typeof options.token === "string" && options.token) ||
    process.env.NETWORK_GITHUB_TOKEN ||
    process.env.GITHUB_TOKEN ||
    "";

  if (typeof token === "string" && token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  return headers;
}

/**
 * Reads the public display name from a GitHub profile URL via the API.
 * @param {string} profileUrl
 * @param {{ fetch?: typeof fetch, token?: string }} [options]
 * @returns {Promise<string>}
 */
export async function githubProfileDisplayName(profileUrl, options = {}) {
  const fetchImpl = options.fetch ?? globalThis.fetch;

  if (typeof fetchImpl !== "function" || typeof profileUrl !== "string") {
    return "";
  }

  let url;

  try {
    url = new URL(profileUrl);
  } catch {
    return "";
  }

  if (
    classifyElsewhereHost(url.hostname) !== "github" ||
    !isElsewhereProfileUrl(url, "github")
  ) {
    return "";
  }

  // isElsewhereProfileUrl(github) already requires a non-empty single path segment.
  const login = pathSegments(url)[0];

  try {
    const response = await fetchImpl(
      `https://api.github.com/users/${encodeURIComponent(login)}`,
      {
        headers: githubApiHeaders(options),
      },
    );

    if (!response.ok) {
      return "";
    }

    const body = await response.json();
    const name = normalizeText(typeof body?.name === "string" ? body.name : "");

    return looksLikePersonName(name) ? name : "";
  } catch {
    return "";
  }
}

/**
 * First person-shaped display name found on a linked elsewhere profile.
 * Currently uses GitHub profile `name` when present.
 * @param {unknown} elsewhere
 * @param {{ fetch?: typeof fetch, token?: string }} [options]
 * @returns {Promise<string>}
 */
export async function personNameFromElsewhere(elsewhere, options = {}) {
  if (!Array.isArray(elsewhere)) {
    return "";
  }

  for (const entry of elsewhere) {
    if (!entry || typeof entry !== "object" || entry.network !== "github") {
      continue;
    }

    const name = await githubProfileDisplayName(
      typeof entry.url === "string" ? entry.url : "",
      options,
    );

    if (name) {
      return name;
    }
  }

  return "";
}

/**
 * Resolves the published Network card title from page metadata and elsewhere.
 * Prefer person-shaped author / Person JSON-LD / host-matching names, then
 * GitHub profile names, then site brands.
 * @param {Record<string, unknown>} metadata
 * @param {string} domain
 * @param {{ fetch?: typeof fetch, token?: string }} [options]
 * @returns {Promise<string>}
 */
export async function resolveParticipantTitle(
  metadata = {},
  domain = "",
  options = {},
) {
  const elsewherePersonName = await personNameFromElsewhere(
    metadata.elsewhere,
    options,
  );
  const authorName = looksLikePersonName(metadata.authorName)
    ? normalizeText(metadata.authorName)
    : elsewherePersonName || metadata.authorName || "";

  return chooseTitle({
    ...metadata,
    authorName,
    domain,
  });
}

/**
 * Publishes elsewhere links when present; omits the field when there are none.
 * @param {Record<string, unknown>} entry
 * @param {unknown} elsewhere
 * @returns {Record<string, unknown>}
 */
export function withElsewhere(entry, elsewhere) {
  const next = {
    ...entry,
  };

  delete next.elsewhere;

  if (Array.isArray(elsewhere) && elsewhere.length > 0) {
    next.elsewhere = elsewhere;
  }

  return next;
}
