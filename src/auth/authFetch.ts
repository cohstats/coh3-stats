/**
 * Authorized `fetch` wrapper. Plain function, usable outside React (e.g. src/apis/*).
 * See docs/specs/steam-login.md section 6.
 */
import { AuthRequiredError, getAuthState, refreshAccessToken } from "./auth-store";

export { AuthRequiredError };

/** Refresh the Access Token when it expires in less than this */
export const REFRESH_MARGIN_MS = 60 * 1000;

const isTokenFresh = (accessToken: string | null, expiresAt: number | null): boolean =>
  !!accessToken && !!expiresAt && expiresAt - Date.now() >= REFRESH_MARGIN_MS;

const getValidAccessToken = async (): Promise<string> => {
  const { accessToken, expiresAt } = getAuthState();
  if (accessToken && isTokenFresh(accessToken, expiresAt)) return accessToken;
  return refreshAccessToken();
};

const isTokenExpiredResponse = async (response: Response): Promise<boolean> => {
  if (response.status !== 401) return false;
  try {
    const data = await response.clone().json();
    return data?.code === "TOKEN_EXPIRED";
  } catch {
    return false;
  }
};

/**
 * Sends the request with `Authorization: Bearer <accessToken>`.
 *
 * - No token, or it expires in under 60s → refresh first.
 * - `401 TOKEN_EXPIRED` → refresh once and retry once.
 * - Failed refresh (401) → state is reset and AuthRequiredError is thrown.
 * - Any other response is returned unchanged.
 */
export const authFetch = async (
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> => {
  const send = (accessToken: string) => {
    const baseHeaders =
      init?.headers ??
      (typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
    const headers = new Headers(baseHeaders);
    headers.set("Authorization", `Bearer ${accessToken}`);
    return fetch(input, { ...init, headers });
  };

  const accessToken = await getValidAccessToken();
  const response = await send(accessToken);

  if (!(await isTokenExpiredResponse(response))) {
    return response;
  }

  // Another caller may have refreshed already while this request was in flight.
  const current = getAuthState();
  const retryToken =
    current.accessToken !== accessToken && isTokenFresh(current.accessToken, current.expiresAt)
      ? (current.accessToken as string)
      : await refreshAccessToken();

  return send(retryToken);
};

export default authFetch;
