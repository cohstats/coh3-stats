/**
 * Local disk cache of the coh3-data files, used ONLY on the server (build / SSR).
 *
 * The latest patch is downloaded before the build by `scripts/prefetch-data.ts` (yarn prebuild).
 * Any other file (older patches, ...) is written here after its first download, see
 * `writeCachedJson`, so the heavy files (ebps.json has ~90MB) are downloaded at most once per disk.
 * That lets the server drop older patches from memory and re-read them from here instead.
 *
 * This module ends up in the client bundle too (fetch-mappings-withLogs is used in the browser),
 * that's why we don't `import fs from "fs"` - Turbopack can't resolve `fs` for the browser.
 * `process.getBuiltinModule` is invisible to the bundler. Never call these functions in the browser.
 */

import type * as FS from "fs";
import type * as Path from "path";

const getNodeModules = () => {
  return {
    fs: process.getBuiltinModule("fs") as typeof FS,
    path: process.getBuiltinModule("path") as typeof Path,
  };
};

/**
 * https://data.coh3stats.com/cohstats/coh3-data/v2.5.3-3/data/weapon.json
 * -> <cwd>/.next/cache/coh3-data/cohstats/coh3-data/v2.5.3-3/data/weapon.json
 */
const getCachePath = (url: string): string => {
  const { path } = getNodeModules();
  const { pathname } = new URL(url);

  return path.join(
    process.cwd(),
    ".next",
    "cache",
    "coh3-data",
    ...pathname.split("/").filter(Boolean),
  );
};

/**
 * Returns the parsed JSON from the disk cache, or undefined when the file is not cached.
 */
const readCachedJson = (url: string): any | undefined => {
  const { fs } = getNodeModules();
  const filePath = getCachePath(url);
  if (!fs.existsSync(filePath)) return undefined;

  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
};

/**
 * Stores (or replaces) a downloaded data file in the disk cache. Never throws - the cache is only an optimisation,
 * a read-only or full disk just means the file will be downloaded again next time.
 *
 * The data is serialised synchronously, before the caller can mutate the parsed object.
 */
const writeCachedJson = (url: string, data: unknown): Promise<void> => {
  const { fs, path } = getNodeModules();
  let filePath: string;
  let json: string;
  try {
    filePath = getCachePath(url);
    // No existence check: we only get here after a download, which means the cached file was
    // missing or invalid. The rename below replaces an invalid one.
    json = JSON.stringify(data);
  } catch (error) {
    console.warn(`[Disk Cache] Failed to prepare ${url} for the disk cache`, error);
    return Promise.resolve();
  }

  // Temp file + rename, so a crash or a concurrent reader never sees a half written file.
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  return fs.promises
    .mkdir(path.dirname(filePath), { recursive: true })
    .then(() => fs.promises.writeFile(tmpPath, json))
    .then(() => fs.promises.rename(tmpPath, filePath))
    .catch((error) => {
      console.warn(
        `[Disk Cache] Failed to write ${url}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return fs.promises.rm(tmpPath, { force: true }).catch(() => undefined);
    });
};

export { getCachePath, readCachedJson, writeCachedJson };
