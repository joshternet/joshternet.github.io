/**
 * Goal & Constraints:
 * Async embed that reads window.location.origin, asks Joshternet for the
 * registry-backed button state, and inserts a linked official GIF from the
 * hub `/assets/buttons/` set. Renders nothing when the registry is unavailable.
 */

import { BUTTON_STATES } from "./button-state.js";
import {
  BUTTON_ARTWORK_HEIGHT,
  BUTTON_ARTWORK_WIDTH,
  buttonArtworkUrl,
} from "./button-artwork.js";

/**
 * @param {{
 *   version: string,
 *   siteOrigin: string,
 * }} options
 * @returns {string}
 */
export function buildEmbedScript({ version, siteOrigin }) {
  const site = JSON.stringify(siteOrigin);
  const ver = JSON.stringify(version);
  /** @type {Record<string, string>} */
  const artwork = {};

  for (const state of Object.keys(BUTTON_STATES)) {
    const href = buttonArtworkUrl(siteOrigin, state);

    if (href) {
      artwork[state] = href;
    }
  }

  const artworkLiteral = JSON.stringify(artwork);
  const width = JSON.stringify(BUTTON_ARTWORK_WIDTH);
  const height = JSON.stringify(BUTTON_ARTWORK_HEIGHT);

  return `/*! Joshternet button embed ${version} */
(function () {
  "use strict";

  var script = document.currentScript;
  if (!script || !script.parentNode) {
    return;
  }

  var siteOrigin = ${site};
  var version = ${ver};
  var artwork = ${artworkLiteral};
  var artWidth = ${width};
  var artHeight = ${height};
  var apiBase = new URL(script.src).origin;
  var origin = window.location.origin;
  var url =
    apiBase +
    "/api/button-state?origin=" +
    encodeURIComponent(origin) +
    "&v=" +
    encodeURIComponent(version);

  fetch(url, {
    credentials: "omit",
    cache: "default",
  })
    .then(function (response) {
      if (!response.ok) {
        return null;
      }
      return response.json();
    })
    .then(function (payload) {
      if (
        !payload ||
        payload.ok !== true ||
        typeof payload.state !== "string" ||
        payload.state === "unavailable" ||
        typeof payload.href !== "string" ||
        typeof payload.alt !== "string" ||
        typeof artwork[payload.state] !== "string"
      ) {
        return;
      }

      var dest;
      var expectedOrigin;
      var imageUrl;

      try {
        dest = new URL(payload.href);
        expectedOrigin = new URL(siteOrigin).origin;
        imageUrl = new URL(artwork[payload.state]);
      } catch {
        return;
      }

      if (dest.origin !== expectedOrigin) {
        return;
      }

      if (imageUrl.origin !== expectedOrigin) {
        return;
      }

      var link = document.createElement("a");
      link.href = dest.href;
      link.rel = "noopener";
      link.referrerPolicy = "origin";
      link.setAttribute(
        "aria-label",
        typeof payload.linkLabel === "string" && payload.linkLabel
          ? payload.linkLabel
          : payload.alt,
      );

      var image = document.createElement("img");
      image.src = imageUrl.href;
      image.width = artWidth;
      image.height = artHeight;
      image.alt = payload.alt;
      image.decoding = "async";

      link.appendChild(image);
      script.parentNode.insertBefore(link, script.nextSibling);
    })
    .catch(function () {});
})();
`;
}
