import { AuthRequiredError, authFetch } from "../../src/auth/authFetch";
import {
  getAuthState,
  refreshAccessToken,
  resetAuthStore,
  setSession,
} from "../../src/auth/auth-store";
import { hasHintCookie } from "../../src/auth/cookies";
import { jsonResponse, makeValidAccessToken } from "../test-assets/auth-helpers";

const API_URL = "https://cache.coh3stats.com/sharedAPIGen2Http/something";

const getAuthHeader = (call: any[]) => new Headers(call[1]?.headers).get("Authorization");

describe("authFetch", () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    resetAuthStore();
    document.cookie = "coh3stats_auth=1; Path=/";
    fetchMock = jest.fn();
    global.fetch = fetchMock as any;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.cookie = "coh3stats_auth=; Path=/; Max-Age=0";
  });

  test("sends the Bearer header with a fresh token", async () => {
    const token = makeValidAccessToken();
    setSession(token, 3 * 60 * 60);
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    const response = await authFetch(API_URL, { method: "GET", headers: { "X-Test": "1" } });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(API_URL);
    expect(getAuthHeader(fetchMock.mock.calls[0])).toBe(`Bearer ${token}`);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("X-Test")).toBe("1");
  });

  test("refreshes first when there is no token", async () => {
    const newToken = makeValidAccessToken();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { accessToken: newToken, expiresIn: 10800 }))
      .mockResolvedValueOnce(jsonResponse(200, {}));

    await authFetch(API_URL);

    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/refresh");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
    expect(getAuthHeader(fetchMock.mock.calls[1])).toBe(`Bearer ${newToken}`);
    expect(getAuthState().status).toBe("authenticated");
    expect(getAuthState().user?.profileID).toBe("12345");
  });

  test("refreshes first when the token expires in under 60s", async () => {
    setSession(makeValidAccessToken(30), 30);
    const newToken = makeValidAccessToken();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { accessToken: newToken, expiresIn: 10800 }))
      .mockResolvedValueOnce(jsonResponse(200, {}));

    await authFetch(API_URL);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/refresh");
    expect(getAuthHeader(fetchMock.mock.calls[1])).toBe(`Bearer ${newToken}`);
  });

  test("refreshes and retries once on 401 TOKEN_EXPIRED", async () => {
    const oldToken = makeValidAccessToken();
    const newToken = makeValidAccessToken(10800, { sid: "other" });
    setSession(oldToken, 10800);
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { code: "TOKEN_EXPIRED" }))
      .mockResolvedValueOnce(jsonResponse(200, { accessToken: newToken, expiresIn: 10800 }))
      .mockResolvedValueOnce(jsonResponse(200, { data: 1 }));

    const response = await authFetch(API_URL);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(getAuthHeader(fetchMock.mock.calls[0])).toBe(`Bearer ${oldToken}`);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/refresh");
    expect(getAuthHeader(fetchMock.mock.calls[2])).toBe(`Bearer ${newToken}`);
  });

  test("retries only once", async () => {
    setSession(makeValidAccessToken(), 10800);
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { code: "TOKEN_EXPIRED" }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          accessToken: makeValidAccessToken(10800, { sid: "x" }),
          expiresIn: 10800,
        }),
      )
      .mockResolvedValueOnce(jsonResponse(401, { code: "TOKEN_EXPIRED" }));

    const response = await authFetch(API_URL);

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test("returns other responses unchanged, including other 401 codes", async () => {
    setSession(makeValidAccessToken(), 10800);
    const forbidden = jsonResponse(403, { code: "FORBIDDEN" });
    const invalid = jsonResponse(401, { code: "INVALID_TOKEN" });
    fetchMock.mockResolvedValueOnce(forbidden).mockResolvedValueOnce(invalid);

    expect(await authFetch(API_URL)).toBe(forbidden);
    expect(await authFetch(API_URL)).toBe(invalid);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("concurrent callers share one refresh", async () => {
    const newToken = makeValidAccessToken();
    fetchMock.mockImplementation(async (url: string) => {
      if (url === "/api/auth/refresh") {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return jsonResponse(200, { accessToken: newToken, expiresIn: 10800 });
      }
      return jsonResponse(200, {});
    });

    await Promise.all([authFetch(API_URL), authFetch(API_URL), authFetch(API_URL)]);

    const refreshCalls = fetchMock.mock.calls.filter((call) => call[0] === "/api/auth/refresh");
    expect(refreshCalls).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test("failed refresh throws AuthRequiredError and resets the state", async () => {
    setSession(makeValidAccessToken(10), 10);
    expect(hasHintCookie()).toBe(true);
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { code: "SESSION_NOT_FOUND" }));

    await expect(authFetch(API_URL)).rejects.toBeInstanceOf(AuthRequiredError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getAuthState()).toEqual(
      expect.objectContaining({ status: "unauthenticated", user: null, accessToken: null }),
    );
    expect(hasHintCookie()).toBe(false);
  });

  test("failed refresh during the TOKEN_EXPIRED retry throws AuthRequiredError", async () => {
    setSession(makeValidAccessToken(), 10800);
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { code: "TOKEN_EXPIRED" }))
      .mockResolvedValueOnce(jsonResponse(401, { code: "SESSION_EXPIRED" }));

    const error = await authFetch(API_URL).catch((e) => e);

    expect(error).toBeInstanceOf(AuthRequiredError);
    expect(error.code).toBe("SESSION_EXPIRED");
    expect(getAuthState().status).toBe("unauthenticated");
  });

  test("a refresh server error keeps the session", async () => {
    const token = makeValidAccessToken();
    setSession(token, 10800);
    fetchMock.mockResolvedValueOnce(jsonResponse(502, { code: "BACKEND_UNAVAILABLE" }));

    await expect(refreshAccessToken()).rejects.not.toBeInstanceOf(AuthRequiredError);

    expect(getAuthState().accessToken).toBe(token);
    expect(hasHintCookie()).toBe(true);
  });
});
