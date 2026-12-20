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

  it("never evicts a pending promise, and only keeps it once fulfilled", async () => {
    const cache = createPatchCache<Promise<number>>(1);
    let resolveA!: (value: number) => void;
    const a = new Promise<number>((resolve) => (resolveA = resolve));
    cache.set("1.0.0", "a", a);
    cache.set("1.1.0", "b", Promise.resolve(1));
    cache.set("1.2.0", "c", Promise.resolve(2));
    await Promise.resolve();
    await Promise.resolve();
    // Still running, so the limit of 1 completed entry does not apply to it.
    expect(cache.get("1.0.0", "a")).toBe(a);

    resolveA(0);
    await a;
    await Promise.resolve();
    expect(cache.get("1.0.0", "a")).toBe(a);
    // a entered the LRU last, the older completed entries were evicted.
    expect(cache.get("1.1.0", "b")).toBeUndefined();
    expect(cache.get("1.2.0", "c")).toBeUndefined();
  });

  it("drops a rejected promise", async () => {
    const cache = createPatchCache<Promise<number>>();
    const failed = Promise.reject(new Error("download failed"));
    cache.set("1.0.0", "1.0.0", failed);
    await expect(failed).rejects.toThrow("download failed");
    await Promise.resolve();
    expect(cache.get("1.0.0")).toBeUndefined();
  });
});
