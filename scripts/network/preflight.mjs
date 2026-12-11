import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import { readJSONIfExists, USER_AGENT } from "../nlp/lib.mjs";
import { isCrawlExcludedOrigin } from "./connections.mjs";
import { partitionPublicParticipants, projectRegistry } from "./lib.mjs";

import { registryNeedsSync, screenshotFileIsPresent } from "./state.mjs";

const DEFAULT_REGISTRY_URL =
  "https://raw.githubusercontent.com/joshternet/index-data/main/registry.json";

const DEFAULT_DATA_PATH = "_data/network.json";

const registrySource = process.env.NETWORK_REGISTRY_URL || DEFAULT_REGISTRY_URL;

async function loadRegistry(source) {
  if (source.startsWith("https://") || source.startsWith("http://")) {
    const response = await fetch(source, {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      throw new Error("registry request failed with " + response.status);
    }

    return response.json();
  }

  return JSON.parse(await fs.readFile(path.resolve(source), "utf8"));
}

function reportRejectedParticipants(rejected) {
  for (const { participant, error } of rejected) {
    const origin =
      participant && typeof participant.origin === "string"
        ? participant.origin
        : "<invalid origin>";

    process.stderr.write(
      `Network participant rejected before publication: ${origin}: ` +
        `${error.message}\n`,
    );
  }
}

const registry = await loadRegistry(registrySource);

const projected = projectRegistry(registry);

const { accepted: participants, rejected } =
  await partitionPublicParticipants(projected);

reportRejectedParticipants(rejected);

const existing = await readJSONIfExists(DEFAULT_DATA_PATH, []);

let needsSync = registryNeedsSync(participants, existing);

if (!needsSync) {
  for (const entry of existing) {
    // A crawl-excluded origin is never recaptured, so a missing file is not
    // something a sync can fix.
    if (isCrawlExcludedOrigin(entry.origin)) {
      continue;
    }

    if (!(await screenshotFileIsPresent(entry))) {
      needsSync = true;

      process.stderr.write(
        `Network sync required: screenshot missing for ${entry.origin}\n`,
      );

      break;
    }
  }
}

if (needsSync) {
  process.stderr.write(
    "Network sync required: registry or capture state is not current.\n",
  );
  process.stdout.write("true\n");
} else {
  process.stderr.write("Network registry and captures are current.\n");
  process.stdout.write("false\n");
}
