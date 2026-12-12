/**
 * Goal & Constraints:
 * Map registry button states to the official 88×31 GIF faces published on the
 * hub under `/assets/buttons/`. The embed loads those files; this Worker does
 * not serve the binaries itself.
 */

export const BUTTON_ARTWORK_WIDTH = 88;
export const BUTTON_ARTWORK_HEIGHT = 31;

/** @typedef {"verified-josh" | "verified-non-josh" | "undeclared" | "join"} ButtonArtworkState */

/**
 * State token → GIF filename under `/assets/buttons/`.
 * @type {Readonly<Record<ButtonArtworkState, string>>}
 */
export const BUTTON_ARTWORK_FILES = Object.freeze({
  "verified-josh": "verified-josh.gif",
  "verified-non-josh": "verified-non-josh.gif",
  undeclared: "undeclared.gif",
  join: "join-the-joshternet.gif",
});

/**
 * Whether a token has official button artwork.
 * @param {string} state - Registry button state token.
 * @returns {state is ButtonArtworkState}
 */
export function isButtonArtworkState(state) {
  return Object.hasOwn(BUTTON_ARTWORK_FILES, state);
}

/**
 * Absolute URL for a state's GIF on the hub origin.
 * @param {string} siteOrigin - Hub origin (`https://joshternet.org`).
 * @param {string} state - Registry button state token.
 * @returns {string} Absolute GIF URL, or "" when the state is unknown.
 */
export function buttonArtworkUrl(siteOrigin, state) {
  if (!isButtonArtworkState(state)) {
    return "";
  }

  try {
    const base = new URL(siteOrigin);
    return new URL(`/assets/buttons/${BUTTON_ARTWORK_FILES[state]}`, base).href;
  } catch {
    return "";
  }
}
