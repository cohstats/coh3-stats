/**
 * Access Token claim decoding. No signature check - the backend verifies the token on every
 * request, the frontend only reads the claims to show who is logged in and when to refresh.
 */

export interface AccessTokenClaims {
  steamID: string;
  profileID: string;
  avatarHash: string | null;
  /** Expiry in seconds since epoch (JWT `exp`) */
  exp: number;
}

const decodeBase64Url = (input: string): string => {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);

  if (typeof atob === "function") {
    const binary = atob(padded);
    // UTF-8 decode without TextDecoder (not available in every test environment)
    return decodeURIComponent(
      Array.from(binary, (char) => "%" + char.charCodeAt(0).toString(16).padStart(2, "0")).join(
        "",
      ),
    );
  }

  return Buffer.from(padded, "base64").toString("utf-8");
};

const isIdLike = (value: unknown): value is string | number =>
  (typeof value === "string" && value.length > 0) ||
  (typeof value === "number" && Number.isFinite(value));

/**
 * Returns the claims of an Access Token, or null if the token is malformed or is not an
 * access token.
 */
export const decodeAccessToken = (token: string): AccessTokenClaims | null => {
  if (typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(decodeBase64Url(parts[1]));
  } catch {
    return null;
  }

  if (!payload || typeof payload !== "object") return null;
  if (payload.typ !== undefined && payload.typ !== "access") return null;
  if (!isIdLike(payload.sub) || !isIdLike(payload.pid)) return null;
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) return null;

  return {
    steamID: String(payload.sub),
    profileID: String(payload.pid),
    avatarHash: typeof payload.ava === "string" && payload.ava ? payload.ava : null,
    exp: payload.exp,
  };
};
