# deleter

Small Node.js CLI that deletes **your own** X (Twitter) posts by tweet ID using [X API v2](https://developer.x.com/en/docs/twitter-api) `DELETE /2/tweets/:id`.

**Deletes are permanent.** There is no undo. Always run with `--dry-run` first.

## Prerequisites

1. Create a [Developer App](https://developer.x.com/en/portal/dashboard) on the X Developer Portal.
2. Set app permissions to **Read and Write** (then regenerate Access Token & Secret if you changed permissions after creating tokens).
3. Create OAuth 1.0a user-context credentials for your account:
   - API Key / API Key Secret
   - Access Token / Access Token Secret

## Setup

```bash
git clone https://github.com/DonaldXAI/deleter.git
cd deleter
npm install
cp .env.example .env
# Edit .env with your credentials — never commit .env
```

Required environment variables (also loaded from `.env` via dotenv):

| Variable | Description |
| --- | --- |
| `X_API_KEY` | API Key (consumer key) |
| `X_API_SECRET` | API Key Secret |
| `X_ACCESS_TOKEN` | User access token |
| `X_ACCESS_TOKEN_SECRET` | User access token secret |

## Usage

IDs can come from CLI arguments, a file (`--file`, one ID per line), or both. Blank lines, `#` comments, and invalid lines are skipped.

### Dry run (recommended first)

```bash
node bin/deleter.js --dry-run 1234567890 9876543210
node bin/deleter.js --dry-run --file ids.txt
```

### Delete for real

Interactive confirmation:

```bash
node bin/deleter.js --file ids.txt
```

Skip the prompt with `--yes` (required when stdin is not a TTY):

```bash
node bin/deleter.js --yes --file ids.txt
node bin/deleter.js --yes 1234567890
```

## Behavior

- Uses OAuth 1.0a user context only (no bearer-token delete path).
- Reports success or failure **per ID**.
- On HTTP **429**, waits using `x-rate-limit-reset` / `Retry-After` (with exponential backoff fallback) and retries.
- Exit codes: `0` all OK (or dry-run), `1` one or more deletes failed, `2` usage/config/aborted.

## License

MIT
