import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  AuthRequiredError,
  AuthStatus,
  AuthUser,
  INITIAL_AUTH_STATE,
  LOGOUT_ENDPOINT,
  clearSession,
  getAuthState,
  refreshAccessToken,
  setUnauthenticated,
  subscribeAuth,
} from "./auth-store";
import { hasHintCookie } from "./cookies";
import { buildSteamLoginUrl } from "./steam-openid";

export interface AuthContextValue {
  status: AuthStatus;
  /** From the Access Token claims, no /auth/me call */
  user: AuthUser | null;
  /** Redirects to Steam */
  login: () => void;
  /** Ends the Session and resets the state (no UI uses it yet) */
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const getServerSnapshot = () => INITIAL_AUTH_STATE;

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const state = useSyncExternalStore(subscribeAuth, getAuthState, getServerSnapshot);

  useEffect(() => {
    // Somebody (e.g. the /login page) may have resolved the state already
    if (getAuthState().status !== "loading") return;

    // No hint cookie → anonymous visitor, no network call at all
    if (!hasHintCookie()) {
      setUnauthenticated();
      return;
    }

    refreshAccessToken().catch((error) => {
      // AuthRequiredError already reset the state. Other failures (network, 5xx) keep the
      // hint cookie so the next page load tries again.
      if (!(error instanceof AuthRequiredError) && getAuthState().status === "loading") {
        setUnauthenticated();
      }
    });
  }, []);

  const login = useCallback(() => {
    window.location.assign(buildSteamLoginUrl(window.location.origin));
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(LOGOUT_ENDPOINT, { method: "POST", credentials: "same-origin" });
    } catch {
      // The local state is reset anyway
    } finally {
      clearSession();
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status: state.status, user: state.user, login, logout }),
    [state.status, state.user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
