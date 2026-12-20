/**
 * Steam OpenID 2.0 helpers. Steam is the OpenID provider, the backend verifies the response.
 */

export const STEAM_OPENID_LOGIN_URL = "https://steamcommunity.com/openid/login";

const OPENID_NS = "http://specs.openid.net/auth/2.0";
const OPENID_IDENTIFIER_SELECT = "http://specs.openid.net/auth/2.0/identifier_select";

/** Path Steam redirects back to, on the same origin the login started from */
export const LOGIN_PAGE_PATH = "/login";

/**
 * Builds the Steam sign-in URL. `origin` is `window.location.origin`, so every environment
 * (localhost, dev, preview, Vercel previews) gets its own return address.
 */
export const buildSteamLoginUrl = (origin: string): string => {
  const cleanOrigin = origin.replace(/\/+$/, "");

  const params = new URLSearchParams({
    "openid.ns": OPENID_NS,
    "openid.mode": "checkid_setup",
    "openid.return_to": `${cleanOrigin}${LOGIN_PAGE_PATH}`,
    "openid.realm": cleanOrigin,
    "openid.identity": OPENID_IDENTIFIER_SELECT,
    "openid.claimed_id": OPENID_IDENTIFIER_SELECT,
  });

  return `${STEAM_OPENID_LOGIN_URL}?${params.toString()}`;
};

type QueryLike = Record<string, string | string[] | undefined | unknown>;

/**
 * Picks the `openid.*` params from a query object (Next router query or a request body).
 * Array values (repeated params) use the first value, non-string values are dropped.
 */
export const pickOpenIdParams = (query: QueryLike | null | undefined): Record<string, string> => {
  const result: Record<string, string> = {};
  if (!query || typeof query !== "object") return result;

  for (const [key, rawValue] of Object.entries(query)) {
    if (!key.startsWith("openid.")) continue;
    const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    if (typeof value === "string") {
      result[key] = value;
    }
  }

  return result;
};

export const hasOpenIdParams = (query: QueryLike | null | undefined): boolean =>
  Object.keys(pickOpenIdParams(query)).length > 0;
