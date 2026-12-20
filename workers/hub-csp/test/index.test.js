/**
 * Goal: Lock nonce minting, CSP rewrite, and HTML pass-through. Origin fetch
 * is the GitHub Pages boundary, so tests stub global fetch.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  addNonceToCsp,
  createNonce,
  cspFromHtml,
  normalizeCsp,
  rewriteHtmlCsp,
  shouldNonceResponse,
} from "../src/csp.js";
import worker from "../src/index.js";

const ORIGIN_CSP =
  "default-src 'self'; script-src 'self' https://cloud.umami.is https://static.cloudflareinsights.com; connect-src 'self' https://gateway.umami.is https://cloudflareinsights.com; frame-src 'none'";

const ORIGIN_HTML = `<!doctype html><html><head>
    <meta
      http-equiv="Content-Security-Policy"
      content="${ORIGIN_CSP}"
    >
  </head><body><p>hub</p></body></html>`;

test("createNonce returns unique base64 tokens", () => {
  const first = createNonce();
  const second = createNonce();

  assert.match(first, /^[A-Za-z0-9+/]+=*$/);
  assert.notEqual(first, second);
});

test("normalizeCsp flattens multiline frame-src policies", () => {
  const multiline =
    "default-src 'self'; script-src 'self'; frame-src https://one.example\nhttps://two.example";

  assert.equal(
    normalizeCsp(multiline),
    "default-src 'self'; script-src 'self'; frame-src https://one.example https://two.example",
  );
});

test("addNonceToCsp inserts a nonce on script-src only", () => {
  const nonce = "abc123";
  const next = addNonceToCsp(ORIGIN_CSP, nonce);

  assert.match(next, /script-src 'nonce-abc123' 'self'/);
  assert.equal(next.includes("'unsafe-inline'"), false);
  assert.equal(addNonceToCsp(next, nonce), next);
  assert.equal(
    addNonceToCsp("default-src 'self'", nonce),
    "default-src 'self'",
  );
});

test("rewriteHtmlCsp updates the meta policy and leaves other markup", () => {
  const nonce = "xyz789";
  const rewritten = rewriteHtmlCsp(ORIGIN_HTML, nonce);

  assert.equal(cspFromHtml(rewritten.html).includes(`'nonce-${nonce}'`), true);
  assert.match(rewritten.html, /<p>hub<\/p>/);
  assert.equal(rewritten.csp.includes("'unsafe-inline'"), false);
});

test("shouldNonceResponse accepts successful HTML GET only", () => {
  const html = new Response("<html></html>", {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
  const css = new Response("body{}", {
    headers: { "content-type": "text/css" },
  });

  assert.equal(
    shouldNonceResponse(new Request("https://joshternet.org/"), html),
    true,
  );
  assert.equal(
    shouldNonceResponse(new Request("https://joshternet.org/app.css"), css),
    false,
  );
  assert.equal(
    shouldNonceResponse(
      new Request("https://joshternet.org/", { method: "POST" }),
      html,
    ),
    false,
  );
});

test("worker stamps HTML with a matching header and meta nonce", async () => {
  const originalFetch = globalThis.fetch;

  // GitHub Pages is an external origin this Worker does not own.
  globalThis.fetch = async () =>
    new Response(ORIGIN_HTML, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        etag: '"abc"',
        "content-encoding": "gzip",
        "cache-control": "max-age=600",
      },
    });

  try {
    const response = await worker.fetch(new Request("https://joshternet.org/"));
    const html = await response.text();
    const header = response.headers.get("Content-Security-Policy") || "";
    const nonce = header.match(/'nonce-([^']+)'/)?.[1];

    assert.equal(response.status, 200);
    assert.ok(nonce);
    assert.equal(cspFromHtml(html).includes(`'nonce-${nonce}'`), true);
    assert.equal(header.includes("'unsafe-inline'"), false);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.equal(response.headers.get("etag"), null);
    assert.equal(response.headers.get("content-encoding"), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("worker sets a header-safe CSP when origin frame-src is multiline", async () => {
  const originalFetch = globalThis.fetch;
  const html = `<!doctype html><html><head>
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self'; frame-src https://one.example
https://two.example"
    >
  </head><body><p>wander</p></body></html>`;

  // GitHub Pages is an external origin this Worker does not own.
  globalThis.fetch = async () =>
    new Response(html, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });

  try {
    const response = await worker.fetch(
      new Request("https://joshternet.org/wander/"),
    );
    const header = response.headers.get("Content-Security-Policy") || "";

    assert.equal(response.status, 200);
    assert.equal(header.includes("\n"), false);
    assert.match(
      header,
      /frame-src https:\/\/one\.example https:\/\/two\.example/,
    );
    assert.match(header, /'nonce-[^']+'/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("worker leaves non-HTML origin responses unchanged", async () => {
  const originalFetch = globalThis.fetch;
  const css = "body{color:black}";

  // GitHub Pages is an external origin this Worker does not own.
  globalThis.fetch = async () =>
    new Response(css, {
      headers: { "content-type": "text/css" },
    });

  try {
    const response = await worker.fetch(
      new Request("https://joshternet.org/assets/css/main.css"),
    );

    assert.equal(await response.text(), css);
    assert.equal(response.headers.get("Content-Security-Policy"), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
