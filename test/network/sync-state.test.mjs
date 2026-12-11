import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  partitionPublicParticipants,
  screenshotPath,
} from "../../scripts/network/lib.mjs";

import {
  captureIsFresh,
  fallbackEntry,
  needsScreenshotCapture,
  registryNeedsSync,
  removeOrphanScreenshots,
  screenshotFileIsPresent,
  withFeeds,
} from "../../scripts/network/state.mjs";

function participating({
  origin = "https://example.com",
  identity = "undeclared",
} = {}) {
  const declaration = {
    version: 1,
  };

  if (identity === "affirmed") {
    declaration.josh = true;
  } else if (identity === "declined") {
    declaration.josh = false;
  }

  return {
    origin,
    domain: new URL(origin).host,
    identity,
    declaration,
    initial_declaration: {
      ...declaration,
    },
    first_participated_at: "2026-09-01T00:00:00.000Z",
    latest_declaration_check_at: "2026-09-15T00:00:00.000Z",
    latest_declaration_check_outcome: "valid",
  };
}

test("existing capture survives a refresh failure", () => {
  const participant = participating({
    identity: "declined",
  });

  const previous = {
    ...participating({
      identity: "affirmed",
    }),
    title: "Existing title",
    description: "Existing description",
    screenshot: screenshotPath("https://example.com"),
    embeddable: true,
    frame_reason: "allowed",
    captured_at: "2026-09-14T12:00:00Z",
    feeds: [
      {
        url: "https://example.com/rss.xml",
        type: "application/rss+xml",
        title: "Example RSS",
      },
    ],
    blogroll: "https://example.com/blogroll.opml",
    elsewhere: [
      {
        url: "https://github.com/example",
        network: "github",
        label: "GitHub",
      },
    ],
  };

  const result = fallbackEntry(participant, previous);

  assert.equal(result.identity, "declined");
  assert.equal(result.first_participated_at, participant.first_participated_at);
  assert.deepEqual(result.declaration, participant.declaration);
  assert.equal(result.title, "Existing title");
  assert.equal(result.description, "Existing description");
  assert.equal(result.screenshot, previous.screenshot);
  assert.equal(result.embeddable, true);
  assert.equal(result.frame_reason, "allowed");
  assert.equal(result.captured_at, previous.captured_at);
  assert.deepEqual(result.feeds, previous.feeds);
  assert.equal(result.blogroll, previous.blogroll);
  assert.deepEqual(result.elsewhere, previous.elsewhere);
});

test("fallback omits feeds when the previous entry had none", () => {
  const participant = participating();
  const previous = {
    ...participating(),
    title: "Existing title",
    description: "Existing description",
    screenshot: screenshotPath("https://example.com"),
    embeddable: true,
    frame_reason: "allowed",
    captured_at: "2026-09-14T12:00:00Z",
    feeds: [],
  };

  const result = fallbackEntry(participant, previous);

  assert.equal(Object.hasOwn(result, "feeds"), false);
});

test("withFeeds publishes feeds or omits the field", () => {
  const base = {
    origin: "https://example.com",
    domain: "example.com",
    feeds: [
      {
        url: "https://example.com/old.xml",
        type: "application/rss+xml",
      },
    ],
  };

  assert.deepEqual(
    withFeeds(base, [
      {
        url: "https://example.com/rss.xml",
        type: "application/rss+xml",
      },
    ]).feeds,
    [
      {
        url: "https://example.com/rss.xml",
        type: "application/rss+xml",
      },
    ],
  );

  assert.equal(Object.hasOwn(withFeeds(base, []), "feeds"), false);
  assert.equal(Object.hasOwn(withFeeds(base, null), "feeds"), false);
});

test("new participant survives a first capture failure", () => {
  const participant = participating({
    identity: "undeclared",
  });
  const result = fallbackEntry(participant);

  assert.deepEqual(result, {
    ...participant,
    title: "example.com",
    description: "",
    screenshot: "",
    embeddable: false,
    frame_reason: "unknown",
    captured_at: "",
  });
});

test("public participant remains eligible for fallback after boundary validation", async () => {
  const participant = participating({
    identity: "declined",
  });

  const previous = {
    ...participating({
      identity: "affirmed",
    }),
    title: "Existing title",
    description: "Existing description",
    screenshot: screenshotPath("https://example.com"),
    embeddable: true,
    frame_reason: "allowed",
    captured_at: "2026-09-14T12:00:00Z",
  };

  const { accepted, rejected } = await partitionPublicParticipants(
    [participant],
    {
      lookup: async () => {
        return [
          {
            address: "93.184.216.34",
            family: 4,
          },
        ];
      },
    },
  );

  assert.deepEqual(accepted, [participant]);
  assert.deepEqual(rejected, []);

  const result = fallbackEntry(accepted[0], previous);

  assert.equal(result.origin, participant.origin);
  assert.equal(result.identity, "declined");
  assert.equal(result.title, previous.title);
  assert.equal(result.screenshot, previous.screenshot);
  assert.equal(result.captured_at, previous.captured_at);
});

test("unsafe participant is removed from desired publication state", async () => {
  const participant = participating({
    identity: "affirmed",
  });

  const existing = [
    {
      ...participant,
      title: "Existing title",
      description: "Existing description",
      screenshot: screenshotPath(participant.origin),
      embeddable: true,
      frame_reason: "allowed",
      captured_at: new Date().toISOString(),
    },
  ];

  const { accepted, rejected } = await partitionPublicParticipants(
    [participant],
    {
      lookup: async () => {
        return [
          {
            address: "127.0.0.1",
            family: 4,
          },
        ];
      },
    },
  );

  assert.deepEqual(accepted, []);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].participant, participant);

  assert.equal(registryNeedsSync(accepted, existing), true);
});

test("removed participant screenshot is deleted as an orphan", async () => {
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "joshternet-network-state-"),
  );

  try {
    const kept = "kept.webp";
    const removed = "removed.webp";
    const unrelated = "notes.txt";

    await fs.writeFile(path.join(root, kept), "kept");
    await fs.writeFile(path.join(root, removed), "removed");
    await fs.writeFile(path.join(root, unrelated), "unrelated");

    await removeOrphanScreenshots(
      [
        {
          screenshot: `/assets/network/sites/${kept}`,
        },
      ],
      root,
    );

    const remaining = (await fs.readdir(root)).sort();

    assert.deepEqual(remaining, [kept, unrelated]);
  } finally {
    await fs.rm(root, {
      recursive: true,
      force: true,
    });
  }
});

test("missing screenshot directory is harmless", async () => {
  const root = path.join(
    os.tmpdir(),
    `joshternet-network-missing-${process.pid}-${Date.now()}`,
  );

  await assert.doesNotReject(removeOrphanScreenshots([], root));
});

test("matching fresh registry does not require sync", () => {
  const now = Date.parse("2026-09-15T20:00:00Z");

  const participants = [
    participating({
      identity: "affirmed",
    }),
  ];

  const existing = [
    {
      ...participants[0],
      captured_at: "2026-09-15T19:00:00Z",
    },
  ];

  assert.equal(registryNeedsSync(participants, existing, now), false);
});

test("identity change requires sync", () => {
  const participants = [
    participating({
      identity: "declined",
    }),
  ];

  const existing = [
    {
      ...participating({
        identity: "affirmed",
      }),
      captured_at: new Date().toISOString(),
    },
  ];

  assert.equal(registryNeedsSync(participants, existing), true);
});

test("participation timestamp change requires sync", () => {
  const participants = [
    participating({
      identity: "affirmed",
    }),
  ];

  const existing = [
    {
      ...participants[0],
      first_participated_at: "2026-08-01T00:00:00.000Z",
      captured_at: new Date().toISOString(),
    },
  ];

  assert.equal(registryNeedsSync(participants, existing), true);
});

test("participant removal requires sync", () => {
  const participants = [];

  const existing = [
    {
      ...participating({
        identity: "affirmed",
      }),
      captured_at: new Date().toISOString(),
    },
  ];

  assert.equal(registryNeedsSync(participants, existing), true);
});

test("stale capture requires sync", () => {
  const now = Date.parse("2026-09-15T20:00:00Z");

  const participants = [
    participating({
      identity: "undeclared",
    }),
  ];

  const existing = [
    {
      ...participants[0],
      captured_at: "2026-09-14T19:59:59Z",
    },
  ];

  assert.equal(registryNeedsSync(participants, existing, now), true);
});

// ─── captureIsFresh edge cases ────────────────────────────────────────────────

test("captureIsFresh: returns false when entry has no captured_at", () => {
  assert.equal(captureIsFresh({}), false);
  assert.equal(captureIsFresh(null), false);
});

test("captureIsFresh: returns false when captured_at is not a valid date string", () => {
  assert.equal(captureIsFresh({ captured_at: "not-a-date" }), false);
  assert.equal(captureIsFresh({ captured_at: "" }), false);
});

// ─── registryNeedsSync edge cases ────────────────────────────────────────────

test("registryNeedsSync: returns true when inputs are not arrays", () => {
  assert.equal(registryNeedsSync(null, []), true);
  assert.equal(registryNeedsSync([], null), true);
});

test("registryNeedsSync: returns true when existing entry has invalid origin", () => {
  const participants = [participating()];
  const existing = [{ captured_at: new Date().toISOString() }]; // no origin

  assert.equal(registryNeedsSync(participants, existing), true);
});

test("registryNeedsSync: returns true when existing has duplicate origins", () => {
  const a = participating({ origin: "https://a.example" });
  const b = participating({ origin: "https://b.example" });
  const entryA = { ...a, captured_at: new Date().toISOString() };

  // Same participant count (2) but both existing entries share the same origin
  // → existingByOrigin.size (1) !== existing.length (2) → returns true (lines 64-65)
  assert.equal(registryNeedsSync([a, b], [entryA, entryA]), true);
});

test("registryNeedsSync: returns true when participant not in existing", () => {
  const a = participating({ origin: "https://a.example" });
  const b = participating({ origin: "https://b.example" });
  const existing = [
    { ...a, captured_at: new Date().toISOString() },
    { ...b, captured_at: new Date().toISOString() },
  ];

  const c = participating({ origin: "https://c.example" });
  // 3 participants but only 2 in existing (length mismatch caught earlier)
  // Use same length but a participant missing from the map:
  const existingWithWrongOrigin = [
    { ...a, captured_at: new Date().toISOString() },
    {
      ...b,
      origin: "https://wrong.example",
      captured_at: new Date().toISOString(),
    },
  ];
  assert.equal(registryNeedsSync([a, c], existingWithWrongOrigin), true);
});

// ─── removeOrphanScreenshots non-ENOENT rethrow (lines 146-148) ──────────────

test("removeOrphanScreenshots: non-ENOENT readdir error is rethrown (lines 146-148)", async () => {
  // Create a regular FILE (not directory) so readdir throws ENOTDIR, not ENOENT.
  const file = path.join(
    os.tmpdir(),
    `joshternet-test-file-${process.pid}-${Date.now()}.webp`,
  );
  await fs.writeFile(file, "not-a-directory");

  try {
    // Should reject because ENOTDIR is not swallowed — only ENOENT is.
    await assert.rejects(
      removeOrphanScreenshots([], file),
      (error) => error?.code !== "ENOENT",
    );
  } finally {
    await fs.rm(file, { force: true });
  }
});

// ─── screenshot presence / self-heal refresh ─────────────────────────────────

test("screenshotFileIsPresent: false when path missing or empty", async () => {
  assert.equal(await screenshotFileIsPresent(null), false);
  assert.equal(await screenshotFileIsPresent({}), false);
  assert.equal(
    await screenshotFileIsPresent({
      screenshot: "/assets/network/sites/does-not-exist.webp",
    }),
    false,
  );

  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "joshternet-screenshot-present-"),
  );

  try {
    const emptyName = "empty.webp";
    const emptyPath = path.join(root, emptyName);
    await fs.writeFile(emptyPath, "");
    const cwdRelative = path.relative(process.cwd(), emptyPath);

    assert.equal(
      await screenshotFileIsPresent({
        screenshot: `/${cwdRelative}`,
      }),
      false,
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("needsScreenshotCapture: fresh captured_at with missing WebP still needs capture", async () => {
  const now = Date.parse("2026-09-15T20:00:00Z");
  const entry = {
    captured_at: "2026-09-15T19:00:00Z",
    screenshot: "/assets/network/sites/missing-on-disk.webp",
  };

  assert.equal(await needsScreenshotCapture(entry, { currentTime: now }), true);
});

test("needsScreenshotCapture: fresh captured_at with present WebP does not need capture", async () => {
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "joshternet-screenshot-fresh-"),
  );

  try {
    const name = "present.webp";
    const filePath = path.join(root, name);
    await fs.writeFile(filePath, "webp-bytes");
    const cwdRelative = path.relative(process.cwd(), filePath);
    const now = Date.now();
    const entry = {
      captured_at: new Date(now - 60_000).toISOString(),
      screenshot: `/${cwdRelative}`,
    };

    assert.equal(await screenshotFileIsPresent(entry), true);
    assert.equal(
      await needsScreenshotCapture(entry, { currentTime: now }),
      false,
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("needsScreenshotCapture: null entry and stale capture need capture", async () => {
  const now = Date.parse("2026-09-16T20:00:00Z");

  assert.equal(await needsScreenshotCapture(null, { currentTime: now }), true);
  assert.equal(
    await needsScreenshotCapture(
      {
        captured_at: "2026-09-14T19:00:00Z",
        screenshot: "/assets/network/sites/x.webp",
      },
      { currentTime: now },
    ),
    true,
  );
});

test("screenshotFileIsPresent: directory path is not a present screenshot", async () => {
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "joshternet-screenshot-dir-"),
  );

  try {
    const cwdRelative = path.relative(process.cwd(), root);

    assert.equal(
      await screenshotFileIsPresent({
        screenshot: `/${cwdRelative}`,
      }),
      false,
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("screenshotFileIsPresent: non-ENOENT stat errors are rethrown", async () => {
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "joshternet-screenshot-err-"),
  );

  try {
    const blocker = path.join(root, "not-a-dir");
    await fs.writeFile(blocker, "file");
    const nested = path.join(blocker, "shot.webp");
    const cwdRelative = path.relative(process.cwd(), nested);

    await assert.rejects(
      screenshotFileIsPresent({
        screenshot: `/${cwdRelative}`,
      }),
      (error) => error?.code !== "ENOENT",
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("needsScreenshotCapture: defaults currentTime when options omit it", async () => {
  assert.equal(
    await needsScreenshotCapture({
      captured_at: new Date().toISOString(),
      screenshot: "/assets/network/sites/missing-default-now.webp",
    }),
    true,
  );
});

test("registryNeedsSync ignores capture age for crawl-excluded origins", () => {
  const now = Date.parse("2026-09-15T20:00:00Z");
  const hub = participating({ origin: "https://joshternet.org" });
  const other = participating({ origin: "https://joshua.example" });
  const staleHub = { ...hub, captured_at: "2026-01-01T00:00:00Z" };
  const freshOther = { ...other, captured_at: "2026-09-15T19:00:00Z" };

  assert.equal(
    registryNeedsSync([hub, other], [staleHub, freshOther], now),
    false,
  );
  assert.equal(
    registryNeedsSync(
      [hub, other],
      [staleHub, { ...freshOther, captured_at: "2026-01-01T00:00:00Z" }],
      now,
    ),
    true,
  );
});

test("registryNeedsSync still tracks registry changes for crawl-excluded origins", () => {
  const now = Date.parse("2026-09-15T20:00:00Z");
  const hub = participating({
    origin: "https://joshternet.org",
    identity: "declined",
  });
  const staleHub = {
    ...participating({
      origin: "https://joshternet.org",
      identity: "affirmed",
    }),
    captured_at: "2026-01-01T00:00:00Z",
  };

  assert.equal(registryNeedsSync([hub], [staleHub], now), true);
});
