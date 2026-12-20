import { LRUCache } from "lru-cache";
import config from "../../config";

/**
 * How many entries of patches other than the latest one a single cache keeps in memory.
 * A mapped old patch is large and the raw files are on the disk cache (see data-file-cache.server),
 * so rebuilding an evicted patch costs a disk read + mapping, never a download.
 */
export const MAX_HISTORICAL_PATCH_ENTRIES = 2;

const isPromiseLike = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as PromiseLike<unknown> | null)?.then === "function";

export const isCurrentPatch = (patch: string) =>
  patch === "latest" || patch === config.latestPatch;

/**
 * In-memory cache which keeps the latest patch forever (every locale) and only the
 * `maxHistorical` most recently used entries of older patches (an LRU from `lru-cache`).
 *
 * `patch` decides whether the entry is pinned, `key` identifies it (eg. `${patch}-${locale}`).
 *
 * A promise of an older patch is kept outside the LRU until it settles, so a pending request is
 * never evicted (which would start the same heavy work twice). Only a fulfilled one enters the LRU.
 */
export const createPatchCache = <V extends NonNullable<unknown>>(
  maxHistorical = MAX_HISTORICAL_PATCH_ENTRIES,
) => {
  const current = new Map<string, V>();
  const historical = new LRUCache<string, V>({ max: maxHistorical });
  const pending = new Map<string, V>();

  const setHistorical = (key: string, value: V) => {
    historical.delete(key);
    pending.delete(key);
    if (!isPromiseLike(value)) {
      historical.set(key, value);
      return;
    }
    pending.set(key, value);
    const settle = (fulfilled: boolean) => {
      // Replaced or deleted meanwhile.
      if (pending.get(key) !== value) return;
      pending.delete(key);
      if (fulfilled) historical.set(key, value);
    };
    Promise.resolve(value).then(
      () => settle(true),
      () => settle(false),
    );
  };

  return {
    get: (patch: string, key: string = patch): V | undefined =>
      isCurrentPatch(patch) ? current.get(key) : (pending.get(key) ?? historical.get(key)),
    set: (patch: string, key: string, value: V) => {
      if (isCurrentPatch(patch)) current.set(key, value);
      else setHistorical(key, value);
    },
    delete: (patch: string, key: string = patch) => {
      if (isCurrentPatch(patch)) {
        current.delete(key);
        return;
      }
      pending.delete(key);
      historical.delete(key);
    },
    clear: () => {
      current.clear();
      historical.clear();
      pending.clear();
    },
  };
};

export type PatchCache<V extends NonNullable<unknown>> = ReturnType<typeof createPatchCache<V>>;
