import { LRUCache } from "lru-cache";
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
 * `maxHistorical` most recently used entries of older patches (an LRU from `lru-cache`).
 *
 * `patch` decides whether the entry is pinned, `key` identifies it (eg. `${patch}-${locale}`).
 */
export const createPatchCache = <V extends NonNullable<unknown>>(
  maxHistorical = MAX_HISTORICAL_PATCH_ENTRIES,
) => {
  const current = new Map<string, V>();
  const historical = new LRUCache<string, V>({ max: maxHistorical });
  const pick = (patch: string) => (isCurrentPatch(patch) ? current : historical);

  return {
    get: (patch: string, key: string = patch): V | undefined => pick(patch).get(key),
    set: (patch: string, key: string, value: V) => {
      pick(patch).set(key, value);
    },
    delete: (patch: string, key: string = patch) => {
      pick(patch).delete(key);
    },
    clear: () => {
      current.clear();
      historical.clear();
    },
  };
};

export type PatchCache<V extends NonNullable<unknown>> = ReturnType<typeof createPatchCache<V>>;
