/**
 * Goal & Constraints:
 * Submit changed (or full) production URLs to IndexNow after a Pages build.
 * Sitemap locs come from a local Jekyll build (`_site/sitemap.xml`), not a live
 * edge fetch—CI runners sometimes get HTTP 403 on production `/sitemap.xml`.
 * Production HTTP is only used to verify the IndexNow key file. Inputs: env
 * GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_RUN_ID, CURRENT_SHA, INDEXNOW_KEY,
 * optional FORCE_FULL. Outputs: IndexNow POST batches.
 */
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const HOST = "joshternet.org";
export const ORIGIN = `https://${HOST}`;
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
const INDEXNOW_USER_AGENT = "Joshternet-IndexNow (+https://joshternet.org/)";
const DEFAULT_SITEMAP_PATH = path.join("_site", "sitemap.xml");

/** @type {string} */
let githubToken = "";
/** @type {string} */
let repository = "";
/** @type {string} */
let currentRunId = "";
/** @type {string} */
let currentSha = "";
/** @type {string} */
let indexNowKey = "";
/** @type {string} */
let keyLocation = "";

/**
 * Decode common XML character entities in a sitemap loc value.
 * @param {string} value - Encoded text from a `<loc>` element.
 * @returns {string} Decoded URL text.
 */
export function decodeXml(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

/**
 * Normalize a candidate URL to an absolute production joshternet.org href.
 * @param {string} value - Absolute or path-relative URL.
 * @returns {string} Canonical https://joshternet.org URL without a hash.
 * @throws {Error} When the URL is not production apex HTTPS.
 */
export function productionUrl(value) {
  const url = new URL(value, ORIGIN);

  if (url.protocol !== "https:" || url.hostname !== HOST || url.port !== "") {
    throw new Error(`Refusing non-production URL: ${url.href}`);
  }

  url.hash = "";

  return url.href;
}

/**
 * Parse `<loc>` entries from a sitemap XML document into production URLs.
 * @param {string} xml - Sitemap XML body.
 * @returns {Set<string>} Unique production page URLs.
 * @throws {Error} When no locs are present or a loc is non-production.
 */
export function parseSitemapUrls(xml) {
  const urls = new Set(
    Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/gs), (match) =>
      productionUrl(decodeXml(match[1].trim())),
    ),
  );

  if (urls.size === 0) {
    throw new Error("Sitemap did not contain any URLs");
  }

  return urls;
}

/**
 * Read a local sitemap file and return its production loc set.
 * @param {string} filePath - Path to `sitemap.xml`.
 * @returns {Promise<Set<string>>} Unique production page URLs.
 */
export async function sitemapUrlsFromFile(filePath) {
  const xml = await readFile(filePath, "utf8");

  return parseSitemapUrls(xml);
}

/**
 * @param {string} name
 * @param {string} value
 * @returns {void}
 */
function requireValue(name, value) {
  if (!value) {
    throw new Error(`${name} is required`);
  }
}

/**
 * @param {number} milliseconds
 * @returns {Promise<void>}
 */
function sleep(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

/**
 * Fetch a text response with retries; used for the production IndexNow key.
 * @param {string} url - Absolute URL to GET.
 * @param {string} description - Label for error messages.
 * @returns {Promise<string>} Response body text.
 */
async function fetchTextWithRetry(url, description) {
  const attempts = 6;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": INDEXNOW_USER_AGENT,
          Accept: "text/plain",
          "Cache-Control": "no-cache",
        },
      });

      const body = await response.text();

      if (response.ok) {
        return body;
      }

      if (attempt === attempts) {
        throw new Error(
          `${description} returned HTTP ${response.status}: ` +
            body.slice(0, 200),
        );
      }
    } catch (error) {
      if (attempt === attempts) {
        throw error;
      }
    }

    await sleep(attempt * 2000);
  }

  throw new Error(`${description} could not be fetched`);
}

/**
 * @param {string} apiPath
 * @returns {Promise<any>}
 */
async function github(apiPath) {
  const response = await fetch(
    `https://api.github.com/repos/${repository}${apiPath}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${githubToken}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );

  if (!response.ok) {
    const body = await response.text();

    throw new Error(
      `GitHub API returned HTTP ${response.status}: ` + body.slice(0, 500),
    );
  }

  return response.json();
}

/**
 * @returns {Promise<void>}
 */
async function verifyIndexNowKey() {
  const body = await fetchTextWithRetry(
    `${keyLocation}?indexnow=${currentSha.slice(0, 12)}`,
    "Production IndexNow key file",
  );

  if (body.trim() !== indexNowKey) {
    throw new Error(
      "Production IndexNow key file does not " + "match INDEXNOW_KEY",
    );
  }

  console.log("Verified IndexNow key on production.");
}

/**
 * @returns {Promise<object | null>}
 */
async function previousIndexNowRun() {
  const currentRun = await github(`/actions/runs/${currentRunId}`);

  const result = await github(
    `/actions/workflows/` + `${currentRun.workflow_id}/runs?per_page=20`,
  );

  return (
    result.workflow_runs.find((run) => {
      return String(run.id) !== String(currentRunId);
    }) ?? null
  );
}

/**
 * @param {...string} args
 * @returns {string}
 */
function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/**
 * @param {string} sha
 * @param {string} filePath
 * @returns {string | null}
 */
function fileAtRevision(sha, filePath) {
  try {
    return git("show", `${sha}:${filePath}`);
  } catch {
    return null;
  }
}

/**
 * @param {string} filePath
 * @param {string | null} content
 * @returns {string | null}
 */
function permalinkFromContent(filePath, content) {
  if (!content) {
    return null;
  }

  const frontMatter = content.match(/^---\s*\n([\s\S]*?)\n---(?:\s*\n|$)/);

  if (frontMatter) {
    const permalink = frontMatter[1].match(/^permalink:\s*(.+?)\s*$/m);

    if (permalink) {
      const value = permalink[1].trim().replace(/^["']|["']$/g, "");

      return productionUrl(value);
    }
  }

  const normalized = filePath.replaceAll("\\", "/");

  if (normalized === "index.md" || normalized === "index.html") {
    return `${ORIGIN}/`;
  }

  if (normalized.endsWith("/index.md") || normalized.endsWith("/index.html")) {
    return productionUrl("/" + normalized.replace(/index\.(md|html)$/, ""));
  }

  return productionUrl("/" + normalized.replace(/\.(md|html)$/, ".html"));
}

/**
 * @param {string} filePath
 * @returns {boolean}
 */
function ignoredSource(filePath) {
  return (
    filePath === "README.md" ||
    filePath === "package.json" ||
    filePath === "package-lock.json" ||
    filePath === "CNAME" ||
    filePath === "robots.txt" ||
    filePath === "site.webmanifest" ||
    filePath.startsWith(".github/") ||
    filePath.startsWith(".well-known/") ||
    filePath.startsWith("scripts/") ||
    filePath.startsWith("test/") ||
    filePath.startsWith("workers/")
  );
}

/**
 * @param {string} filePath
 * @returns {boolean}
 */
function affectsEveryPage(filePath) {
  return (
    filePath === "_config.yml" ||
    filePath === "Gemfile" ||
    filePath === "Gemfile.lock" ||
    filePath === "assets/css/main.css" ||
    filePath === "assets/images/joshternet-social.png" ||
    filePath.startsWith("_layouts/") ||
    filePath.startsWith("_includes/") ||
    filePath.startsWith("_plugins/")
  );
}

const routeDependencies = new Map([
  [
    "_data/network.json",
    ["/network/", "/wander/", "/connections/", "/topics/"],
  ],
  ["_data/connections.json", ["/connections/"]],
  ["_data/topics.json", ["/topics/"]],
  ["_data/site_signals.json", ["/topics/", "/connections/"]],
  ["_data/platforms_nav.yml", ["/implement/platforms/"]],
  ["_data/implement_nav.yml", ["/implement/"]],
  ["network-data.json", ["/wander/"]],
  ["connections-data.json", ["/connections/"]],
  ["assets/js/network.js", ["/network/"]],
  ["assets/js/wander.js", ["/wander/"]],
  ["assets/js/connections.js", ["/connections/"]],
  ["assets/js/nominate.js", ["/nominate/"]],
  ["topics/index.md", ["/topics/"]],
  ["implement/platforms.md", ["/implement/platforms/"]],
]);

/**
 * @param {Set<string>} urls
 * @param {string} filePath
 * @returns {boolean}
 */
function addRouteDependencies(urls, filePath) {
  if (filePath.startsWith("assets/network/sites/")) {
    urls.add(productionUrl("/network/"));
    urls.add(productionUrl("/wander/"));

    return true;
  }

  if (filePath.startsWith("topics/") && filePath.endsWith(".md")) {
    const slug = filePath.slice("topics/".length, -".md".length);

    if (slug && slug !== "index") {
      urls.add(productionUrl(`/topics/${slug}/`));
      urls.add(productionUrl("/topics/"));
      return true;
    }
  }

  if (filePath.startsWith("implement/platforms/") && filePath.endsWith(".md")) {
    const slug = filePath.slice("implement/platforms/".length, -".md".length);

    if (slug) {
      urls.add(productionUrl(`/implement/platforms/${slug}/`));
      urls.add(productionUrl("/implement/platforms/"));
      return true;
    }
  }

  const routes = routeDependencies.get(filePath);

  if (!routes) {
    return false;
  }

  for (const route of routes) {
    urls.add(productionUrl(route));
  }

  return true;
}

/**
 * @param {string} previousSha
 * @param {string} nextSha
 * @returns {string[][]}
 */
function diffRecords(previousSha, nextSha) {
  const output = git(
    "diff",
    "--name-status",
    "--find-renames",
    previousSha,
    nextSha,
  );

  if (!output) {
    return [];
  }

  return output
    .split("\n")
    .map((line) => line.split("\t"))
    .filter((parts) => parts.length >= 2);
}

/**
 * @param {string} previousSha
 * @param {string} nextSha
 * @returns {{ full: boolean, urls: Set<string> }}
 */
function changedUrls(previousSha, nextSha) {
  try {
    git("merge-base", "--is-ancestor", previousSha, nextSha);
  } catch {
    return {
      full: true,
      urls: new Set(),
    };
  }

  const urls = new Set();

  for (const parts of diffRecords(previousSha, nextSha)) {
    const status = parts[0];

    const paths = status.startsWith("R") ? [parts[1], parts[2]] : [parts[1]];

    if (
      paths.some((filePath) => {
        return filePath && affectsEveryPage(filePath);
      })
    ) {
      return {
        full: true,
        urls: new Set(),
      };
    }

    for (const filePath of paths) {
      if (!filePath || ignoredSource(filePath)) {
        continue;
      }

      if (addRouteDependencies(urls, filePath)) {
        continue;
      }

      if (filePath.startsWith("_data/") || filePath.startsWith("_")) {
        return {
          full: true,
          urls: new Set(),
        };
      }
    }

    if (status.startsWith("R")) {
      const oldPath = parts[1];
      const newPath = parts[2];

      if (/\.(md|html)$/.test(oldPath)) {
        const oldUrl = permalinkFromContent(
          oldPath,
          fileAtRevision(previousSha, oldPath),
        );

        if (oldUrl) {
          urls.add(oldUrl);
        }
      }

      if (/\.(md|html)$/.test(newPath)) {
        const newUrl = permalinkFromContent(
          newPath,
          fileAtRevision(nextSha, newPath),
        );

        if (newUrl) {
          urls.add(newUrl);
        }
      }

      continue;
    }

    const filePath = parts[1];

    if (!/\.(md|html)$/.test(filePath)) {
      continue;
    }

    if (status === "D") {
      const deletedUrl = permalinkFromContent(
        filePath,
        fileAtRevision(previousSha, filePath),
      );

      if (deletedUrl) {
        urls.add(deletedUrl);
      }

      continue;
    }

    const oldUrl = permalinkFromContent(
      filePath,
      fileAtRevision(previousSha, filePath),
    );

    const newUrl = permalinkFromContent(
      filePath,
      fileAtRevision(nextSha, filePath),
    );

    if (oldUrl) {
      urls.add(oldUrl);
    }

    if (newUrl) {
      urls.add(newUrl);
    }
  }

  return {
    full: false,
    urls,
  };
}

/**
 * @param {string[]} urlList
 * @returns {Promise<void>}
 */
async function submitBatch(urlList) {
  const attempts = 3;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; " + "charset=utf-8",
        "User-Agent": INDEXNOW_USER_AGENT,
      },
      body: JSON.stringify({
        host: HOST,
        key: indexNowKey,
        keyLocation,
        urlList,
      }),
    });

    if (response.status === 200 || response.status === 202) {
      return;
    }

    const body = await response.text();

    const retryable = response.status === 429 || response.status >= 500;

    if (!retryable || attempt === attempts) {
      throw new Error(
        `IndexNow returned HTTP ` + `${response.status}: ` + body.slice(0, 500),
      );
    }

    const retryAfter = Number(response.headers.get("retry-after"));

    const delay = Number.isFinite(retryAfter)
      ? retryAfter * 1000
      : attempt * 3000;

    await sleep(delay);
  }
}

/**
 * @param {Iterable<string>} urls
 * @returns {Promise<void>}
 */
async function submit(urls) {
  const list = Array.from(urls).sort();

  if (list.length === 0) {
    console.log("No production page URLs changed. " + "Nothing to submit.");

    return;
  }

  console.log(
    `Submitting ${list.length} ` +
      `${list.length === 1 ? "URL" : "URLs"} ` +
      "to IndexNow:",
  );

  for (const url of list) {
    console.log(`  ${url}`);
  }

  for (let offset = 0; offset < list.length; offset += 10000) {
    const batch = list.slice(offset, offset + 10000);

    await submitBatch(batch);

    console.log(
      `IndexNow accepted ${batch.length} ` +
        `${batch.length === 1 ? "URL" : "URLs"}.`,
    );
  }
}

/**
 * Load `_site/sitemap.xml` only when a full submission is required.
 * @returns {Promise<Set<string>>}
 */
async function loadSitemapUrls() {
  const urls = await sitemapUrlsFromFile(DEFAULT_SITEMAP_PATH);

  console.log(`Loaded ${urls.size} URLs from ${DEFAULT_SITEMAP_PATH}.`);

  return urls;
}

/**
 * CLI entry: verify key, then submit incremental or full IndexNow batches.
 * @returns {Promise<void>}
 */
async function main() {
  githubToken = process.env.GITHUB_TOKEN ?? "";
  repository = process.env.GITHUB_REPOSITORY ?? "";
  currentRunId = process.env.GITHUB_RUN_ID ?? "";
  currentSha = process.env.CURRENT_SHA ?? "";
  indexNowKey = process.env.INDEXNOW_KEY ?? "";
  const forceFull = process.env.FORCE_FULL === "true";

  requireValue("GITHUB_TOKEN", githubToken);
  requireValue("GITHUB_REPOSITORY", repository);
  requireValue("GITHUB_RUN_ID", currentRunId);
  requireValue("CURRENT_SHA", currentSha);
  requireValue("INDEXNOW_KEY", indexNowKey);

  if (!/^[A-Za-z0-9-]{8,128}$/.test(indexNowKey)) {
    throw new Error(
      "INDEXNOW_KEY must contain 8-128 letters, numbers, or dashes",
    );
  }

  keyLocation = `${ORIGIN}/${indexNowKey}.txt`;

  await verifyIndexNowKey();

  if (forceFull) {
    console.log("Full submission requested.");

    await submit(await loadSitemapUrls());

    return;
  }

  const previousRun = await previousIndexNowRun();

  if (!previousRun) {
    console.log(
      "This is the first IndexNow run. " +
        "Submitting the complete production sitemap.",
    );

    await submit(await loadSitemapUrls());

    return;
  }

  if (previousRun.conclusion !== "success") {
    console.log(
      "The previous IndexNow run did not succeed. " +
        "Submitting the complete production sitemap.",
    );

    await submit(await loadSitemapUrls());

    return;
  }

  const previousSha = previousRun.head_sha;

  if (!previousSha) {
    console.log(
      "The previous IndexNow run has no commit SHA. " +
        "Submitting the complete production sitemap.",
    );

    await submit(await loadSitemapUrls());

    return;
  }

  if (previousSha === currentSha) {
    console.log("The deployed commit did not change. " + "Nothing to submit.");

    return;
  }

  const changes = changedUrls(previousSha, currentSha);

  if (changes.full) {
    console.log(
      "A site-wide source changed. " +
        "Submitting the complete production sitemap.",
    );

    await submit(await loadSitemapUrls());

    return;
  }

  await submit(changes.urls);
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  await main();
}
