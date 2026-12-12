/**
 * Goal: Sitemap loc parsing and production URL guards for IndexNow.
 */
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  ORIGIN,
  parseSitemapUrls,
  productionUrl,
  sitemapUrlsFromFile,
} from "./indexnow.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

test("productionUrl accepts apex HTTPS and strips hashes", () => {
  assert.equal(
    productionUrl("https://joshternet.org/about/"),
    `${ORIGIN}/about/`,
  );
  assert.equal(
    productionUrl("https://joshternet.org/topics/agent/#section"),
    `${ORIGIN}/topics/agent/`,
  );
  assert.equal(productionUrl("/network/"), `${ORIGIN}/network/`);
});

test("productionUrl rejects non-production hosts and schemes", () => {
  assert.throws(
    () => productionUrl("https://example.com/"),
    /Refusing non-production URL/,
  );
  assert.throws(
    () => productionUrl("http://joshternet.org/"),
    /Refusing non-production URL/,
  );
  assert.throws(
    () => productionUrl("https://joshternet.org:8443/"),
    /Refusing non-production URL/,
  );
});

test("parseSitemapUrls reads locs and rejects empty or foreign hosts", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://joshternet.org/</loc></url>
  <url><loc>https://joshternet.org/about/</loc></url>
  <url><loc>https://joshternet.org/topics/agent/?q=1&amp;x=2</loc></url>
</urlset>`;

  const urls = parseSitemapUrls(xml);

  assert.equal(urls.size, 3);
  assert.ok(urls.has(`${ORIGIN}/`));
  assert.ok(urls.has(`${ORIGIN}/about/`));
  assert.ok(urls.has(`${ORIGIN}/topics/agent/?q=1&x=2`));

  assert.throws(() => parseSitemapUrls("<urlset></urlset>"), /did not contain/);
  assert.throws(
    () =>
      parseSitemapUrls(
        "<urlset><url><loc>https://evil.example/</loc></url></urlset>",
      ),
    /Refusing non-production URL/,
  );
});

test("sitemapUrlsFromFile reads a local sitemap path", async () => {
  const filePath = path.join(root, "test/fixtures/indexnow-sitemap.xml");
  const urls = await sitemapUrlsFromFile(filePath);

  assert.deepEqual([...urls], [`${ORIGIN}/privacy/`]);
});
