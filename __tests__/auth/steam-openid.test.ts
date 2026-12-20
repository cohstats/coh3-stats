import {
  STEAM_OPENID_LOGIN_URL,
  buildSteamLoginUrl,
  hasOpenIdParams,
  pickOpenIdParams,
} from "../../src/auth/steam-openid";

describe("buildSteamLoginUrl", () => {
  const parse = (url: string) => new URL(url);

  test.each([
    "https://coh3stats.com",
    "https://dev.coh3stats.com",
    "https://coh3-stats-abc123-cohstats.vercel.app",
    "http://localhost:3000",
    "http://127.0.0.1:8080",
  ])("builds the redirect for %s", (origin) => {
    const url = parse(buildSteamLoginUrl(origin));

    expect(`${url.origin}${url.pathname}`).toBe(STEAM_OPENID_LOGIN_URL);
    expect(url.searchParams.get("openid.ns")).toBe("http://specs.openid.net/auth/2.0");
    expect(url.searchParams.get("openid.mode")).toBe("checkid_setup");
    expect(url.searchParams.get("openid.return_to")).toBe(`${origin}/login`);
    expect(url.searchParams.get("openid.realm")).toBe(origin);
    expect(url.searchParams.get("openid.identity")).toBe(
      "http://specs.openid.net/auth/2.0/identifier_select",
    );
    expect(url.searchParams.get("openid.claimed_id")).toBe(
      "http://specs.openid.net/auth/2.0/identifier_select",
    );
  });

  test("ignores a trailing slash on the origin", () => {
    const url = new URL(buildSteamLoginUrl("https://coh3stats.com/"));
    expect(url.searchParams.get("openid.return_to")).toBe("https://coh3stats.com/login");
    expect(url.searchParams.get("openid.realm")).toBe("https://coh3stats.com");
  });
});

describe("pickOpenIdParams", () => {
  test("keeps only openid.* params", () => {
    expect(
      pickOpenIdParams({
        "openid.ns": "http://specs.openid.net/auth/2.0",
        "openid.sig": "abc",
        foo: "bar",
        openid: "nope",
      }),
    ).toEqual({ "openid.ns": "http://specs.openid.net/auth/2.0", "openid.sig": "abc" });
  });

  test("uses the first value of repeated params and drops non-strings", () => {
    expect(
      pickOpenIdParams({
        "openid.mode": ["id_res", "other"],
        "openid.signed": undefined,
        "openid.sig": 5,
      }),
    ).toEqual({ "openid.mode": "id_res" });
  });

  test("handles empty input", () => {
    expect(pickOpenIdParams(undefined)).toEqual({});
    expect(pickOpenIdParams(null)).toEqual({});
    expect(pickOpenIdParams({})).toEqual({});
    expect(hasOpenIdParams({ view: "x" })).toBe(false);
    expect(hasOpenIdParams({ "openid.mode": "id_res" })).toBe(true);
  });
});
