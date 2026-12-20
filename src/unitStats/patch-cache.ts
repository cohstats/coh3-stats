import config from "../../config";

/**
 * How many entries of patches other than the latest one a single cache keeps in memory.
 * A mapped old patch is large and the raw files are on the disk cache (see data-file-cache.server),
 * so rebuilding an evicted patch costs a disk read + mapping, never a download.
 */
export const MAX_HISTORICAL_PATCH_ENTRIES = 2;

export const isCurrentPatch = (patch: string) =>
  patch === "latest" || patch === config.latestPatch;

/**
 * In-memory cache which keeps the latest patch forever (every locale) and only the
 * `maxHistorical` most recently used entries of older patches.
 *
 * `patch` decides whether the entry is pinned, `key` identifies it (eg. `${patch}-${locale}`).
 */
export const createPatchCache = <V>(maxHistorical = MAX_HISTORICAL_PATCH_ENTRIES) => {
  const current = new Map<string, V>();
  // Map keeps insertion order - the first key is the least recently used one.
  const historical = new Map<string, V>();

  return {
    get(patch: string, key: string = patch): V | undefined {
      if (isCurrentPatch(patch)) return current.get(key);
      const value = historical.get(key);
      if (value !== undefined) {
        historical.delete(key);
        historical.set(key, value);
      }
      return value;
    },
    set(patch: string, key: string, value: V) {
      if (isCurrentPatch(patch)) {
        current.set(key, value);
        return;
      }
      historical.delete(key);
      historical.set(key, value);
      while (historical.size > maxHistorical) {
        historical.delete(historical.keys().next().value as string);
      }
    },
    delete(patch: string, key: string = patch) {
      (isCurrentPatch(patch) ? current : historical).delete(key);
    },
    clear() {
      current.clear();
      historical.clear();
    },
  };
};

export type PatchCache<V> = ReturnType<typeof createPatchCache<V>>;
