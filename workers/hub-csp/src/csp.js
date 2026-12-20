/**
 * Goal & Constraints: Mint a per-request CSP nonce and attach it to the hub
 * policy. Cloudflare copies a nonce from the CSP response header onto the
 * scripts it injects. Meta-tag nonces are ignored by that injector, so the
 * Worker rewrites both. Do not stamp nonce onto arbitrary inline scripts.
 */

const NONCE_BYTES = 16;

/**
 * Collapses CSP whitespace so the policy is safe as an HTTP header value.
 * Wander frame-src lists can contain Liquid newlines, which `Headers.set`
 * rejects.
 * @param {string} csp - Content Security Policy value.
 * @returns {string} Single-line policy.
 */
export function normalizeCsp(csp) {
  return String(csp || "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Creates a CSP nonce from CSPRNG bytes.
 * @returns {string} Base64 nonce token without the `nonce-` prefix.
 */
export function createNonce() {
  const bytes = new Uint8Array(NONCE_BYTES);
  crypto.getRandomValues(bytes);

  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

/**
 * Inserts a nonce source into `script-src` when it is not already present.
 * @param {string} csp - Content Security Policy value.
 * @param {string} nonce - Base64 nonce token.
 * @returns {string} Policy with `'nonce-…'` on `script-src`.
 */
export function addNonceToCsp(csp, nonce) {
  const policy = normalizeCsp(csp);
  const token = `'nonce-${nonce}'`;

  if (!policy || !nonce) {
    return policy;
  }

  if (policy.includes(token)) {
    return policy;
  }

  if (!/(?:^|;)\s*script-src\b/i.test(policy)) {
    return policy;
  }

  return policy.replace(/script-src\b/i, `script-src ${token}`);
}

/**
 * Reads the first CSP meta tag from HTML.
 * @param {string} html - Origin HTML.
 * @returns {string} Policy value, or empty when missing.
 */
export function cspFromHtml(html) {
  const match = String(html || "").match(
    /<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/i,
  );

  if (!match) {
    return "";
  }

  const content = match[0].match(/\bcontent=(["'])([\s\S]*?)\1/i);

  return content ? normalizeCsp(content[2]) : "";
}

/**
 * Rewrites the CSP meta tag so it carries the same nonce as the header.
 * @param {string} html - Origin HTML.
 * @param {string} nonce - Base64 nonce token.
 * @returns {{ html: string, csp: string }} Rewritten HTML and policy.
 */
export function rewriteHtmlCsp(html, nonce) {
  const source = String(html || "");
  const current = cspFromHtml(source);
  const csp = addNonceToCsp(current, nonce);

  if (!current || current === csp) {
    return { html: source, csp };
  }

  const rewritten = source.replace(
    /(<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*\bcontent=)(["'])([\s\S]*?)\2/i,
    `$1$2${csp}$2`,
  );

  return { html: rewritten, csp };
}

/**
 * True when a response should receive a per-request CSP nonce.
 * @param {Request} request - Incoming request.
 * @param {Response} response - Origin response.
 * @returns {boolean}
 */
export function shouldNonceResponse(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return false;
  }

  if (!response.ok) {
    return false;
  }

  const contentType = response.headers.get("content-type") || "";

  return /\btext\/html\b/i.test(contentType);
}
