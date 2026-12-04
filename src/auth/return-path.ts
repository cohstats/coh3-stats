/**
 * Where to go after the Steam login. Kept in `sessionStorage` (per tab, survives the round trip
 * to Steam): it can't travel in the OpenID `return_to`, the backend only checks its origin and
 * /login reads the Steam params from it.
 */

export const RETURN_PATH_STORAGE_KEY = "coh3stats.auth.returnPath";

/**
 * Same-site paths only, so the login can't redirect to another website: starts with exactly
 * one `/`, no `\`, no scheme.
 */
export const isSafeReturnPath = (value: unknown): value is string =>
  typeof value === "string" &&
  value.startsWith("/") &&
  !value.startsWith("//") &&
  !value.includes("\\") &&
  !/^\/*[a-z][a-z0-9+.-]*:/i.test(value) &&
  // Control characters (e.g. a tab or newline) are dropped by URL parsers and could turn the
  // value into `//`
  !/[\u0000-\u001f\u007f]/.test(value);

const getStorage = (): Storage | null => {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    // Blocked storage (privacy settings)
    return null;
  }
};

/** Remembers the path to come back to after the login. Invalid paths are ignored. */
export const storeReturnPath = (path: string): void => {
  if (!isSafeReturnPath(path)) return;
  try {
    getStorage()?.setItem(RETURN_PATH_STORAGE_KEY, path);
  } catch {
    // Storage full or blocked, the login still works, it just lands on the player card
  }
};

/** Reads and removes the stored path. Returns `null` when there is none or it is not valid. */
export const consumeReturnPath = (): string | null => {
  const storage = getStorage();
  if (!storage) return null;

  let value: string | null = null;
  try {
    value = storage.getItem(RETURN_PATH_STORAGE_KEY);
    storage.removeItem(RETURN_PATH_STORAGE_KEY);
  } catch {
    return null;
  }

  return isSafeReturnPath(value) ? value : null;
};
