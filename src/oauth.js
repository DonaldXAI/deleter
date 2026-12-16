import crypto from "node:crypto";
import OAuth from "oauth-1.0a";

/**
 * @typedef {object} OAuthCreds
 * @property {string} apiKey
 * @property {string} apiSecret
 * @property {string} accessToken
 * @property {string} accessTokenSecret
 */

/**
 * Load OAuth 1.0a credentials from environment.
 * @returns {OAuthCreds}
 */
export function loadCredentials() {
  const apiKey = process.env.X_API_KEY;
  const apiSecret = process.env.X_API_SECRET;
  const accessToken = process.env.X_ACCESS_TOKEN;
  const accessTokenSecret = process.env.X_ACCESS_TOKEN_SECRET;

  const missing = [];
  if (!apiKey) missing.push("X_API_KEY");
  if (!apiSecret) missing.push("X_API_SECRET");
  if (!accessToken) missing.push("X_ACCESS_TOKEN");
  if (!accessTokenSecret) missing.push("X_ACCESS_TOKEN_SECRET");

  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in your X Developer App credentials.",
    );
  }

  return { apiKey, apiSecret, accessToken, accessTokenSecret };
}

/**
 * @param {OAuthCreds} creds
 */
export function createOAuth(creds) {
  const oauth = new OAuth({
    consumer: { key: creds.apiKey, secret: creds.apiSecret },
    signature_method: "HMAC-SHA1",
    hash_function(baseString, key) {
      return crypto.createHmac("sha1", key).update(baseString).digest("base64");
    },
  });

  const token = {
    key: creds.accessToken,
    secret: creds.accessTokenSecret,
  };

  /**
   * @param {string} method
   * @param {string} url
   * @returns {Record<string, string>}
   */
  function authHeader(method, url) {
    const requestData = { url, method };
    return oauth.toHeader(oauth.authorize(requestData, token));
  }

  return { authHeader };
}
