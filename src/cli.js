import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { config as loadDotenv } from "dotenv";
import { collectIds } from "./ids.js";
import { createOAuth, loadCredentials } from "./oauth.js";
import { deleteTweet } from "./delete.js";

const USAGE = `Usage: deleter [options] [tweetId ...]

Delete your own tweets by ID via X API v2 DELETE /2/tweets/:id.

Options:
  --file <path>   Read tweet IDs from a file (one ID per line; # comments OK)
  --dry-run       Print IDs that would be deleted; do not call the API
  --yes           Skip interactive confirmation (required for non-interactive deletes)
  -h, --help      Show this help

Environment (OAuth 1.0a user context):
  X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_TOKEN_SECRET

Exit codes:
  0  Success (all deletes OK, or dry-run completed)
  1  One or more deletes failed
  2  Usage / config / confirmation aborted
`;

/**
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {string[]} */
  const ids = [];
  let file;
  let dryRun = false;
  let yes = false;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      help = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--yes" || arg === "-y") {
      yes = true;
    } else if (arg === "--file" || arg === "-f") {
      const next = argv[++i];
      if (!next) {
        throw Object.assign(new Error("Missing path after --file"), { exitCode: 2 });
      }
      file = next;
    } else if (arg.startsWith("-")) {
      throw Object.assign(new Error(`Unknown option: ${arg}`), { exitCode: 2 });
    } else {
      ids.push(arg);
    }
  }

  return { ids, file, dryRun, yes, help };
}

/**
 * @param {string[]} ids
 */
async function confirmDelete(ids) {
  if (!input.isTTY) {
    console.error(
      "Refusing to delete without --yes when stdin is not a TTY. Pass --yes to confirm.",
    );
    return false;
  }

  const rl = createInterface({ input, output });
  try {
    const answer = await rl.question(
      `Permanently delete ${ids.length} tweet(s)? This cannot be undone. [y/N] `,
    );
    return /^y(es)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}

/**
 * @param {string[]} argv
 */
export async function main(argv) {
  loadDotenv();

  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(err.message);
    console.error(USAGE);
    process.exit(err.exitCode ?? 2);
  }

  if (opts.help) {
    console.log(USAGE);
    process.exit(0);
  }

  let collected;
  try {
    collected = await collectIds(opts.ids, opts.file);
  } catch (err) {
    console.error(`Failed to read IDs: ${err.message || err}`);
    process.exit(2);
  }

  const { ids, skipped } = collected;

  if (ids.length === 0) {
    console.error("No valid tweet IDs provided. Pass IDs as arguments and/or --file <path>.");
    if (skipped) console.error(`Skipped ${skipped} invalid line(s).`);
    console.error(USAGE);
    process.exit(2);
  }

  if (skipped) {
    console.warn(`Skipped ${skipped} invalid line(s).`);
  }

  console.log(`Loaded ${ids.length} tweet ID(s).`);

  if (opts.dryRun) {
    console.log("Dry run — no DELETE requests will be sent:\n");
    for (const id of ids) {
      console.log(`  would delete ${id}`);
    }
    console.log(`\nDry run complete (${ids.length} ID(s)).`);
    process.exit(0);
  }

  // Real deletes need credentials and confirmation
  let creds;
  try {
    creds = loadCredentials();
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }

  if (!opts.yes) {
    const ok = await confirmDelete(ids);
    if (!ok) {
      console.error("Aborted. No tweets were deleted.");
      process.exit(2);
    }
  }

  const oauth = createOAuth(creds);
  let failures = 0;

  for (const id of ids) {
    const result = await deleteTweet(oauth, id);
    if (result.ok) {
      console.log(`OK  ${id}`);
    } else {
      failures += 1;
      const detail = result.error || `status ${result.status}`;
      console.error(`FAIL ${id}: ${detail}`);
    }
  }

  const succeeded = ids.length - failures;
  console.log(`\nDone: ${succeeded} succeeded, ${failures} failed.`);
  process.exit(failures === 0 ? 0 : 1);
}
