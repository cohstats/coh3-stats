import config from "../../../config";
import { createPatchCache } from "../../../src/unitStats/patch-cache";

describe("createPatchCache", () => {
  it("keeps the latest patch and evicts the least recently used older patch", () => {
    const cache = createPatchCache<number>(2);
    cache.set("latest", "latest-en", 0);
    cache.set(config.latestPatch, "latest-de", 1);
    cache.set("1.0.0", "1.0.0-en", 10);
    cache.set("1.1.0", "1.1.0-en", 11);
    // Touch 1.0.0 so 1.1.0 becomes the least recently used one.
    expect(cache.get("1.0.0", "1.0.0-en")).toBe(10);
    cache.set("1.2.0", "1.2.0-en", 12);

    expect(cache.get("1.1.0", "1.1.0-en")).toBeUndefined();
    expect(cache.get("1.0.0", "1.0.0-en")).toBe(10);
    expect(cache.get("1.2.0", "1.2.0-en")).toBe(12);
    expect(cache.get("latest", "latest-en")).toBe(0);
    expect(cache.get("latest", "latest-de")).toBe(1);
  });

  it("deletes and clears entries", () => {
    const cache = createPatchCache<number>();
    cache.set("1.0.0", "1.0.0", 1);
    cache.set("latest", "latest", 2);
    cache.delete("1.0.0");
    expect(cache.get("1.0.0")).toBeUndefined();
    cache.clear();
    expect(cache.get("latest")).toBeUndefined();
  });
});
