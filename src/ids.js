import { readFile } from "node:fs/promises";

/** Snowflake tweet IDs are unsigned 64-bit integers as decimal strings. */
const TWEET_ID_RE = /^\d{1,19}$/;

/**
 * @param {string} value
 * @returns {boolean}
 */
export function isValidTweetId(value) {
  return TWEET_ID_RE.test(value);
}

/**
 * Collect tweet IDs from CLI args and optional file. Skips blanks and invalid lines.
 * @param {string[]} cliIds
 * @param {string | undefined} filePath
 * @returns {Promise<{ ids: string[], skipped: number }>}
 */
export async function collectIds(cliIds, filePath) {
  const raw = [...cliIds];

  if (filePath) {
    const text = await readFile(filePath, "utf8");
    for (const line of text.split(/\r?\n/)) {
      raw.push(line);
    }
  }

  const ids = [];
  let skipped = 0;

  for (const entry of raw) {
    const trimmed = entry.trim();
    // Skip blanks and # comments quietly
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (!isValidTweetId(trimmed)) {
      console.warn(`Skipping invalid ID: ${JSON.stringify(trimmed)}`);
      skipped += 1;
      continue;
    }
    ids.push(trimmed);
  }

  // Deduplicate while preserving order
  const seen = new Set();
  const unique = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }

  return { ids: unique, skipped };
}
