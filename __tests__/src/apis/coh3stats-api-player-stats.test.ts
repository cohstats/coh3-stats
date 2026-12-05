/**
 * @jest-environment node
 */

import {
  getPlayerActivityStats,
  getPlayerDetailedStats,
  getPlayerNemesisStats,
  getPlayerProfileOrNull,
} from "../../../src/apis/coh3stats-api";
import config from "../../../config";

const BASE = `${config.BASE_CLOUD_FUNCTIONS_PROXY_URL}/sharedAPIGen2Http/players`;

const mockFetch = (data: unknown, status = 200) =>
  jest.spyOn(global, "fetch").mockImplementation(
    // @ts-ignore
    () => Promise.resolve({ json: () => Promise.resolve(data), ok: status < 400, status }),
  );

describe("player card stats endpoints", () => {
  beforeAll(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  test("on the server it sends the visitor IP and uses the Next.js data cache", async () => {
    const fetchSpy = mockFetch({ playerProfile: { alias: "a" } });

    const result = await getPlayerProfileOrNull(12345, "1.2.3.4");

    expect(fetchSpy).toHaveBeenCalledWith(`${BASE}/12345/profile`, {
      headers: { "X-Forwarded-For": "1.2.3.4", "c-edge-ip": "1.2.3.4" },
      cache: "force-cache",
      next: { revalidate: 240 },
    });
    expect(result).toEqual({ playerProfile: { alias: "a" } });
  });

  test("in the browser it relies on the normal HTTP cache", async () => {
    const fetchSpy = mockFetch({ hidden: false, nemesis: [] });

    await getPlayerNemesisStats(12345);

    expect(fetchSpy).toHaveBeenCalledWith(`${BASE}/12345/stats/nemesis`, {});
  });

  test("builds the detailed stats and activity URLs", async () => {
    const fetchSpy = mockFetch({});

    await getPlayerDetailedStats(12345, "2v2", "dak");
    await getPlayerActivityStats(12345);

    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      `${BASE}/12345/stats/detailed?mode=2v2&faction=dak`,
      {},
    );
    expect(fetchSpy).toHaveBeenNthCalledWith(2, `${BASE}/12345/stats/activity`, {});
  });

  test("returns null for an unknown player", async () => {
    mockFetch({ error: "Player not found" }, 404);

    expect(await getPlayerActivityStats(12345)).toBeNull();
    expect(await getPlayerProfileOrNull(12345)).toBeNull();
  });

  test("tab endpoints throw on server errors", async () => {
    mockFetch({ error: "boom" }, 500);

    await expect(getPlayerNemesisStats(12345)).rejects.toThrow("500 boom");
  });

  test("the profile never throws, the card renders without it", async () => {
    mockFetch({ error: "boom" }, 500);

    expect(await getPlayerProfileOrNull(12345, "")).toBeNull();
  });
});
