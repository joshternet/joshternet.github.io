/**
 * Goal: Button docs and embed contract for the official GIF faces.
 */
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

/**
 * @param {string} relativePath
 * @returns {Promise<string>}
 */
async function read(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

test("button page documents all four states and the one-line embed", async () => {
  const page = await read("implement/buttons.md");
  const nav = await read("_data/implement_nav.yml");
  const config = await read("_config.yml");
  const guide = await read("implement.md");
  const layout = await read("_layouts/default.html");
  const wrangler = await read("workers/joshternet-button/wrangler.jsonc");

  assert.match(page, /permalink: \/implement\/buttons\//);
  assert.match(page, /^title: Joshternet Buttons$/m);
  assert.match(page, /## What the button shows/);
  assert.match(page, /isn't required to participate/);
  assert.match(
    page,
    /doesn't mean Joshternet has verified the person's legal identity/,
  );
  assert.match(page, /must never be treated as Join/);
  assert.match(page, /window\.location\.origin/);
  assert.match(page, /Verified Josh/);
  assert.match(page, /Verified Non-Josh/);
  assert.match(page, /Undeclared/);
  assert.match(page, /Join the Joshternet/);
  assert.match(page, /joshternet-button\.js/);
  assert.match(page, /20261212/);
  assert.match(page, /script-src https:\/\/joshternet\.org/);
  assert.match(page, /connect-src https:\/\/joshternet\.org/);
  assert.match(page, /img-src https:\/\/joshternet\.org/);
  assert.match(page, /assets\/buttons/);
  assert.doesNotMatch(page, /\.png/);
  assert.doesNotMatch(page, /imageURL/);
  assert.match(
    page,
    /src="https:\/\/joshternet\.org\/embed\/joshternet-button\.js"/,
  );
  assert.doesNotMatch(page, /127\.0\.0\.1:8790/);
  assert.doesNotMatch(page, /jekyll\.environment == "development"/);

  const preview = page.split("## Preview")[1]?.split("## Install")[0] ?? "";
  assert.match(preview, /join-the-joshternet\.gif/);
  assert.doesNotMatch(preview, /joshternet-button\.js/);
  assert.match(page, /GET https:\/\/joshternet\.org\/api\/button-state/);
  assert.match(page, /joshua\.example/);
  assert.doesNotMatch(page, /badge/i);
  assert.doesNotMatch(page, /banner/i);
  assert.match(nav, /title: Buttons/);
  assert.match(nav, /path: \/implement\/buttons\//);
  assert.match(config, /joshternet_button:/);
  assert.match(config, /embed_src: "https:\/\/joshternet\.org\/embed\//);
  assert.match(guide, /\/implement\/buttons\//);
  assert.match(layout, /site-footer__button/);
  assert.match(layout, /assets\/buttons\/undeclared\.gif/);
  assert.match(layout, /width="88"/);
  assert.match(layout, /height="31"/);
  assert.doesNotMatch(layout, /joshternet-button\.js/);
  assert.match(wrangler, /joshternet\.org\/embed\/\*/);
  assert.match(wrangler, /joshternet\.org\/api\/button-state\*/);
  assert.doesNotMatch(wrangler, /joshternet\.org\/button\*/);
  assert.doesNotMatch(wrangler, /assets:\s*\{/);
  assert.doesNotMatch(wrangler, /"directory": "\.\/public"/);
  assert.match(wrangler, /www\.joshternet\.org\/embed\/\*/);
  assert.match(wrangler, /EMBED_VERSION": "20261212"/);
});

test("official button GIF files are published under assets/buttons", async () => {
  for (const relativePath of [
    "assets/buttons/verified-josh.gif",
    "assets/buttons/verified-non-josh.gif",
    "assets/buttons/undeclared.gif",
    "assets/buttons/join-the-joshternet.gif",
  ]) {
    await access(path.join(root, relativePath));
  }
});

test("official button PNG files are not published", async () => {
  for (const relativePath of [
    "assets/buttons/verified-josh.png",
    "assets/buttons/verified-non-josh.png",
    "assets/buttons/undeclared.png",
    "assets/buttons/join-the-joshternet.png",
    "workers/joshternet-button/public/buttons/verified-josh.png",
    "workers/joshternet-button/public/buttons/verified-non-josh.png",
    "workers/joshternet-button/public/buttons/undeclared.png",
    "workers/joshternet-button/public/buttons/join-the-joshternet.png",
  ]) {
    await assert.rejects(
      () => access(path.join(root, relativePath)),
      (error) => {
        assert.equal(
          /** @type {NodeJS.ErrnoException} */ (error).code,
          "ENOENT",
        );
        return true;
      },
      `${relativePath} must not be published`,
    );
  }
});
