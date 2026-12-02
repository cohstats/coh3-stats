/**
 * In-memory auth state: the Access Token (never written to storage, ADR 0002), the user
 * derived from its claims, and a single in-flight refresh promise shared by all callers.
 *
 * Plain module state so it is usable outside React (authFetch); AuthProvider subscribes to it.
 */
import { clearHintCookieClient } from "./cookies";
import { decodeAccessToken } from "./token";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface AuthUser {
  steamID: string;
  profileID: string;
  avatarHash: string | null;
}

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  accessToken: string | null;
  /** Access Token expiry in ms since epoch */
  expiresAt: number | null;
}

/** Thrown when there is no Session (refresh answered 401): the user has to log in again. */
export class AuthRequiredError extends Error {
  code: string;

  constructor(code = "AUTH_REQUIRED") {
    super("Authentication required");
    this.name = "AuthRequiredError";
    this.code = code;
    // Keep instanceof working when compiled to ES5
    Object.setPrototypeOf(this, AuthRequiredError.prototype);
  }
}

export const REFRESH_ENDPOINT = "/api/auth/refresh";
export const LOGOUT_ENDPOINT = "/api/auth/logout";

export const INITIAL_AUTH_STATE: AuthState = {
  status: "loading",
  user: null,
  accessToken: null,
  expiresAt: null,
};

let state: AuthState = INITIAL_AUTH_STATE;
let refreshPromise: Promise<string> | null = null;
const listeners = new Set<() => void>();

const setState = (next: AuthState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

export const getAuthState = (): AuthState => state;

export const subscribeAuth = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Stores a new Access Token. Returns false (and changes nothing) if the token can't be decoded.
 */
export const setSession = (accessToken: string, expiresInSeconds?: number): boolean => {
  const claims = decodeAccessToken(accessToken);
  if (!claims) return false;

  const expiresAt =
    typeof expiresInSeconds === "number" && Number.isFinite(expiresInSeconds)
      ? Math.min(claims.exp * 1000, Date.now() + expiresInSeconds * 1000)
      : claims.exp * 1000;

  setState({
    status: "authenticated",
    user: {
      steamID: claims.steamID,
      profileID: claims.profileID,
      avatarHash: claims.avatarHash,
    },
    accessToken,
    expiresAt,
  });
  return true;
};

/** Forgets the Access Token and the hint cookie, status becomes `unauthenticated`. */
export const clearSession = (): void => {
  clearHintCookieClient();
  setState({ status: "unauthenticated", user: null, accessToken: null, expiresAt: null });
};

/** Marks the visitor as anonymous without touching cookies (used when there is no hint cookie). */
export const setUnauthenticated = (): void => {
  setState({ status: "unauthenticated", user: null, accessToken: null, expiresAt: null });
};

const readJson = async (response: Response): Promise<any> => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

const doRefresh = async (): Promise<string> => {
  const response = await fetch(REFRESH_ENDPOINT, {
    method: "POST",
    credentials: "same-origin",
  });
  const data = await readJson(response);

  if (response.status === 401) {
    clearSession();
    throw new AuthRequiredError(data?.code);
  }

  if (!response.ok || !data?.accessToken || !setSession(data.accessToken, data.expiresIn)) {
    throw new Error(`Access token refresh failed with status ${response.status}`);
  }

  return data.accessToken;
};

/**
 * Gets a new Access Token from /api/auth/refresh. Concurrent callers share one request.
 * Rejects with AuthRequiredError when the Session is gone (state is reset), or with a plain
 * Error on network / server failures (state is kept).
 */
export const refreshAccessToken = (): Promise<string> => {
  if (!refreshPromise) {
    refreshPromise = doRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

/** Test helper: restores the initial state. */
export const resetAuthStore = (): void => {
  refreshPromise = null;
  setState(INITIAL_AUTH_STATE);
};
