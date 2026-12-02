/**
 * Cookie names and attribute builders, shared by the /api/auth routes and the client.
 * See docs/specs/steam-login.md section 4 and ADR 0002.
 */

/** httpOnly cookie holding the Refresh Token, only sent to /api/auth/* */
export const REFRESH_COOKIE_NAME = "coh3stats_refresh";
export const REFRESH_COOKIE_PATH = "/api/auth";

/** JS readable hint cookie, carries no secret, only says "a refresh is worth trying" */
export const HINT_COOKIE_NAME = "coh3stats_auth";
export const HINT_COOKIE_VALUE = "1";
export const HINT_COOKIE_PATH = "/";

/**
 * `Secure` cookies are not stored by browsers on plain http, so we drop the attribute
 * when running on localhost. Everywhere else the site is served over https.
 */
export const shouldUseSecureCookies = (host?: string | null): boolean => {
  if (!host) return true;
  return !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
};

interface CookieOptions {
  path: string;
  maxAge: number;
  httpOnly: boolean;
  secure: boolean;
}

const serializeCookie = (name: string, value: string, options: CookieOptions): string => {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path}`,
    `Max-Age=${Math.max(0, Math.floor(options.maxAge))}`,
  ];
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.secure) parts.push("Secure");
  parts.push("SameSite=Lax");
  return parts.join("; ");
};

export const buildRefreshCookie = (
  refreshToken: string,
  maxAgeSeconds: number,
  secure: boolean,
): string =>
  serializeCookie(REFRESH_COOKIE_NAME, refreshToken, {
    path: REFRESH_COOKIE_PATH,
    maxAge: maxAgeSeconds,
    httpOnly: true,
    secure,
  });

export const buildHintCookie = (maxAgeSeconds: number, secure: boolean): string =>
  serializeCookie(HINT_COOKIE_NAME, HINT_COOKIE_VALUE, {
    path: HINT_COOKIE_PATH,
    maxAge: maxAgeSeconds,
    httpOnly: false,
    secure,
  });

export const buildClearedRefreshCookie = (secure: boolean): string =>
  serializeCookie(REFRESH_COOKIE_NAME, "", {
    path: REFRESH_COOKIE_PATH,
    maxAge: 0,
    httpOnly: true,
    secure,
  });

export const buildClearedHintCookie = (secure: boolean): string =>
  serializeCookie(HINT_COOKIE_NAME, "", {
    path: HINT_COOKIE_PATH,
    maxAge: 0,
    httpOnly: false,
    secure,
  });

/** Client side: is the hint cookie present? */
export const hasHintCookie = (): boolean => {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((cookie) => cookie.trim() === `${HINT_COOKIE_NAME}=${HINT_COOKIE_VALUE}`);
};

/** Client side: remove the hint cookie (the refresh cookie is httpOnly and cleared by the server) */
export const clearHintCookieClient = (): void => {
  if (typeof document === "undefined") return;
  document.cookie = `${HINT_COOKIE_NAME}=; Path=${HINT_COOKIE_PATH}; Max-Age=0; SameSite=Lax`;
};
