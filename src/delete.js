const API_BASE = "https://api.x.com/2/tweets";
const MAX_RETRIES = 5;

/**
 * @param {number} ms
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Compute wait time for a 429 response.
 * @param {Response} response
 * @param {number} attempt
 */
function rateLimitWaitMs(response, attempt) {
  const reset = response.headers.get("x-rate-limit-reset");
  if (reset) {
    const resetSec = Number(reset);
    if (Number.isFinite(resetSec)) {
      const wait = Math.max(0, resetSec * 1000 - Date.now()) + 250;
      return Math.min(wait, 15 * 60 * 1000);
    }
  }

  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const sec = Number(retryAfter);
    if (Number.isFinite(sec) && sec >= 0) {
      return Math.min(sec * 1000, 15 * 60 * 1000);
    }
  }

  // Exponential backoff fallback: 1s, 2s, 4s, 8s, 16s
  return Math.min(1000 * 2 ** attempt, 60_000);
}

/**
 * Delete a single tweet by ID. Retries on HTTP 429 with backoff.
 * @param {{ authHeader: (method: string, url: string) => Record<string, string> }} oauth
 * @param {string} tweetId
 * @returns {Promise<{ ok: boolean, status: number, body: unknown, error?: string }>}
 */
export async function deleteTweet(oauth, tweetId) {
  const url = `${API_BASE}/${tweetId}`;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const headers = {
      ...oauth.authHeader("DELETE", url),
      Accept: "application/json",
    };

    let response;
    try {
      response = await fetch(url, { method: "DELETE", headers });
    } catch (err) {
      return {
        ok: false,
        status: 0,
        body: null,
        error: err instanceof Error ? err.message : String(err),
      };
    }

    if (response.status === 429) {
      if (attempt === MAX_RETRIES) {
        let body = null;
        try {
          body = await response.json();
        } catch {
          body = await response.text().catch(() => null);
        }
        return {
          ok: false,
          status: 429,
          body,
          error: "Rate limited; max retries exceeded",
        };
      }
      const waitMs = rateLimitWaitMs(response, attempt);
      console.warn(
        `Rate limited (429) for ${tweetId}; waiting ${Math.ceil(waitMs / 1000)}s (attempt ${attempt + 1}/${MAX_RETRIES})…`,
      );
      await sleep(waitMs);
      continue;
    }

    let body = null;
    const text = await response.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }

    if (response.ok) {
      return { ok: true, status: response.status, body };
    }

    const detail =
      body && typeof body === "object" && "detail" in body
        ? String(/** @type {{ detail: unknown }} */ (body).detail)
        : body && typeof body === "object" && "title" in body
          ? String(/** @type {{ title: unknown }} */ (body).title)
          : `HTTP ${response.status}`;

    return { ok: false, status: response.status, body, error: detail };
  }

  return { ok: false, status: 429, body: null, error: "Rate limited; max retries exceeded" };
}
