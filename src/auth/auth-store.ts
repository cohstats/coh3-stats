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
export const LOGIN_ENDPOINT = "/api/auth/login";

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
 * Bumped by every login and logout (not by a refresh's own write). A refresh that started
 * before the session changed must not overwrite or clear the newer session.
 */
let generation = 0;
/** Callback login in flight, a refresh started meanwhile waits for it (it needs the new cookie) */
let loginPromise: Promise<unknown> | null = null;

const applySession = (accessToken: string, expiresInSeconds?: number): boolean => {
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

const resetState = () => {
  setState({ status: "unauthenticated", user: null, accessToken: null, expiresAt: null });
};

/**
 * Stores the Access Token of a new Session (login). Returns false (and changes nothing) if the
 * token can't be decoded.
 */
export const setSession = (accessToken: string, expiresInSeconds?: number): boolean => {
  if (!applySession(accessToken, expiresInSeconds)) return false;
  generation++;
  return true;
};

/** Forgets the Access Token and the hint cookie (logout), status becomes `unauthenticated`. */
export const clearSession = (): void => {
  generation++;
  clearHintCookieClient();
  resetState();
};

/** Marks the visitor as anonymous without touching cookies (used when there is no hint cookie). */
export const setUnauthenticated = (): void => {
  resetState();
};

const readJson = async (response: Response): Promise<any> => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

/** Result of a refresh that lost a race with a login or logout: use whatever is current now */
const currentTokenOrThrow = (): string => {
  const { status, accessToken } = getAuthState();
  if (status === "authenticated" && accessToken) return accessToken;
  throw new AuthRequiredError("SESSION_CHANGED");
};

const doRefresh = async (): Promise<string> => {
  if (loginPromise) {
    await loginPromise.catch(() => undefined);
  }

  const startGeneration = generation;
  const response = await fetch(REFRESH_ENDPOINT, {
    method: "POST",
    credentials: "same-origin",
  });
  const data = await readJson(response);

  if (generation !== startGeneration) {
    return currentTokenOrThrow();
  }

  if (response.status === 401) {
    clearHintCookieClient();
    resetState();
    throw new AuthRequiredError(data?.code);
  }

  if (!response.ok || !data?.accessToken || !applySession(data.accessToken, data.expiresIn)) {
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

export interface LoginResult {
  /** true when the Session is stored and the state is `authenticated` */
  ok: boolean;
  status: number;
  data: any;
}

/**
 * Finishes the Steam login: POSTs the openid.* params to /api/auth/login and stores the new
 * Session. Waits for a refresh already in flight first, so its answer (which may clear the
 * cookies) can't land after the login. Rejects only on network errors.
 */
export const loginWithOpenId = (openIdParams: Record<string, string>): Promise<LoginResult> => {
  const pendingRefresh = refreshPromise;

  const run = async (): Promise<LoginResult> => {
    if (pendingRefresh) {
      await pendingRefresh.catch(() => undefined);
    }

    const response = await fetch(LOGIN_ENDPOINT, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(openIdParams),
    });
    const data = await readJson(response);
    const ok =
      response.ok &&
      typeof data?.accessToken === "string" &&
      setSession(data.accessToken, data.expiresIn);

    return { ok, status: response.status, data };
  };

  const promise = run();
  loginPromise = promise;
  const clear = () => {
    if (loginPromise === promise) loginPromise = null;
  };
  promise.then(clear, clear);
  return promise;
};

/** Test helper: restores the initial state. */
export const resetAuthStore = (): void => {
  refreshPromise = null;
  loginPromise = null;
  generation = 0;
  setState(INITIAL_AUTH_STATE);
};
