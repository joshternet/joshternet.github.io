/**
 * Goal & Constraints: Render the real `home-welcome-eligible.html` and
 * `home-new-arrivals.html` includes with Jekyll against a fixture network
 * dataset and assert which members the homepage welcomes. Inputs: promoted and
 * unpromoted members, hub origins, missing/invalid/future join dates, ties.
 * Output: the three newest eligible members in a deterministic order,
 * regardless of how long ago they joined. Needs Ruby + the repo Gemfile
 * (installed in the `site-quality` workflow); without Jekyll the tests skip
 * locally with a reason instead of failing.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const FAR_FUTURE = "2999-01-01T00:00:00.000Z";

/**
 * Runs a Jekyll command through the repo Gemfile.
 * @param {string[]} args - Arguments after `bundle exec jekyll`.
 * @returns {import("node:child_process").SpawnSyncReturns<string>}
 */
function jekyll(args) {
  return spawnSync("bundle", ["exec", "jekyll", ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, BUNDLE_GEMFILE: path.join(root, "Gemfile") },
    timeout: 120_000,
  });
}

const jekyllProbe = jekyll(["--version"]);
const skipReason =
  jekyllProbe.status === 0
    ? false
    : "Jekyll is not installed (run `bundle install`)";

/**
 * Network member fixture shaped like the published short-key crawl data.
 * @param {string} domain - Hostname, also used to build the origin.
 * @param {Record<string, unknown>} [overrides] - Short-key fields to replace.
 * @returns {Record<string, unknown>}
 */
function member(domain, overrides = {}) {
  return {
    k1v: domain,
    k4b: `https://${domain}`,
    k31: "undeclared",
    k8j: true,
    k2j: "2020-01-01T00:00:00.000Z",
    ...overrides,
  };
}

/**
 * Builds a throwaway Jekyll site containing the real includes and a fixture
 * network dataset, then returns the rendered homepage fragments.
 * @param {Array<Record<string, unknown>>} network - Fixture `_data/network.json`.
 * @returns {{ domains: string, cardDomains: string[] }} Rendered domain list
 *   and the `data-domain` values of the rendered welcome cards, in order.
 */
function renderWelcome(network) {
  // Jekyll's safe mode refuses includes reached through a symlinked path, so
  // build under the real temp directory (macOS /tmp and runner temp can be links).
  const site = fs.mkdtempSync(
    path.join(fs.realpathSync(os.tmpdir()), "welcome-eligible-"),
  );

  try {
    fs.cpSync(path.join(root, "_includes"), path.join(site, "_includes"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(site, "_data"));
    fs.writeFileSync(
      path.join(site, "_data", "network.json"),
      JSON.stringify(network),
    );
    fs.writeFileSync(path.join(site, "_config.yml"), "title: Fixture\n");
    fs.writeFileSync(
      path.join(site, "index.html"),
      [
        "---",
        "---",
        "{% include home-welcome-eligible.html %}",
        '<p id="domains">{{ home_arrival_domains }}</p>',
        "{% include home-new-arrivals.html %}",
      ].join("\n"),
    );

    const result = jekyll([
      "build",
      "--source",
      site,
      "--destination",
      path.join(site, "_site"),
      "--config",
      path.join(site, "_config.yml"),
    ]);

    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);

    const html = fs.readFileSync(
      path.join(site, "_site", "index.html"),
      "utf8",
    );
    const domains = /<p id="domains">([^<]*)<\/p>/.exec(html)?.[1] ?? "";
    const cardDomains = [...html.matchAll(/data-domain="([^"]*)"/g)].map(
      (match) => match[1],
    );

    return { domains, cardDomains };
  } finally {
    fs.rmSync(site, { recursive: true, force: true });
  }
}

test(
  "welcome shows the three newest promoted members however old",
  { skip: skipReason },
  () => {
    const { domains, cardDomains } = renderWelcome([
      member("oldest.example", { k2j: "2018-01-01T00:00:00.000Z" }),
      member("older.example", { k2j: "2019-01-01T00:00:00.000Z" }),
      member("old.example", { k2j: "2020-06-01T00:00:00.000Z" }),
      member("newest.example", { k2j: "2021-03-01T00:00:00.000Z" }),
    ]);

    assert.equal(domains, "newest.example old.example older.example");
    assert.deepEqual(cardDomains, [
      "newest.example",
      "old.example",
      "older.example",
    ]);
  },
);

test(
  "welcome skips hub, unpromoted, undated, invalid, and future-dated members",
  { skip: skipReason },
  () => {
    const { domains } = renderWelcome([
      member("joshternet.org", { k2j: "2024-01-01T00:00:00.000Z" }),
      member("www.joshternet.org", {
        k4b: "https://www.joshternet.org",
        k2j: "2024-01-01T00:00:00.000Z",
      }),
      member("unpromoted.example", {
        k8j: false,
        k2j: "2024-01-01T00:00:00.000Z",
      }),
      member("undated.example", { k2j: undefined }),
      member("blank.example", { k2j: "" }),
      member("invalid.example", { k2j: "not-a-date" }),
      member("future.example", { k2j: FAR_FUTURE }),
      member("real.example", { k2j: "2019-05-01T00:00:00.000Z" }),
    ]);

    assert.equal(domains, "real.example");
  },
);

test(
  "welcome breaks identical join dates by origin, A to Z, deterministically",
  { skip: skipReason },
  () => {
    const sameDay = "2021-03-01T00:00:00.000Z";
    const { domains } = renderWelcome([
      member("charlie.example", { k2j: sameDay }),
      member("alpha.example", { k2j: sameDay }),
      member("delta.example", { k2j: sameDay }),
      member("bravo.example", { k2j: sameDay }),
    ]);

    assert.equal(domains, "alpha.example bravo.example charlie.example");
  },
);

test(
  "welcome orders by join instant across timezone offsets",
  { skip: skipReason },
  () => {
    const { domains } = renderWelcome([
      // 2021-03-01T23:00Z, written with a +10:00 offset as 2021-03-02.
      member("offset.example", { k2j: "2021-03-02T09:00:00+10:00" }),
      member("utc.example", { k2j: "2021-03-02T00:00:00.000Z" }),
      member("early.example", { k2j: "2021-03-01T12:00:00.000Z" }),
    ]);

    assert.equal(domains, "utc.example offset.example early.example");
  },
);

test(
  "welcome renders nothing when no member qualifies",
  { skip: skipReason },
  () => {
    const { domains, cardDomains } = renderWelcome([
      member("undated.example", { k2j: undefined }),
    ]);

    assert.equal(domains, "");
    assert.deepEqual(cardDomains, []);
  },
);
