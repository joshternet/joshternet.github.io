/**
 * Goal & Constraints:
 * Sit in front of GitHub Pages HTML and mint a per-request CSP nonce.
 * Cloudflare JavaScript Detections copies that nonce from the CSP response
 * header onto injected scripts. Meta CSP is rewritten to the same nonce so
 * the browser does not keep a stricter policy. Non-HTML responses pass
 * through. Do not enable global_fetch_strictly_public: same-zone fetch must
 * reach the Pages origin instead of looping back into this Worker.
 */

import { createNonce, rewriteHtmlCsp, shouldNonceResponse } from "./csp.js";

const STRIP_HEADERS = [
  "content-length",
  "content-encoding",
  "transfer-encoding",
  "etag",
  "content-md5",
  "digest",
  "content-digest",
  "repr-digest",
];

/**
 * Fetches the Pages origin and applies a request-scoped CSP nonce to HTML.
 * @param {Request} request - Incoming visitor request.
 * @returns {Promise<Response>} Origin response, rewritten when it is HTML.
 */
async function handleRequest(request) {
  const originResponse = await fetch(request);

  if (!shouldNonceResponse(request, originResponse)) {
    return originResponse;
  }

  const nonce = createNonce();
  const html = await originResponse.text();
  const rewritten = rewriteHtmlCsp(html, nonce);
  const headers = new Headers(originResponse.headers);

  for (const name of STRIP_HEADERS) {
    headers.delete(name);
  }

  if (rewritten.csp) {
    headers.set("Content-Security-Policy", rewritten.csp);
  }

  headers.set("Cache-Control", "private, no-store");

  return new Response(request.method === "HEAD" ? null : rewritten.html, {
    status: originResponse.status,
    statusText: originResponse.statusText,
    headers,
  });
}

export default {
  /**
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  fetch(request) {
    return handleRequest(request);
  },
};
