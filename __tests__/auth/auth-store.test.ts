import {
  AuthRequiredError,
  clearSession,
  getAuthState,
  loginWithOpenId,
  refreshAccessToken,
  resetAuthStore,
  setSession,
} from "../../src/auth/auth-store";
import { jsonResponse, makeValidAccessToken } from "../test-assets/auth-helpers";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const OPENID = { "openid.mode": "id_res", "openid.sig": "sig" };

describe("auth store races", () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    resetAuthStore();
    fetchMock = jest.fn();
    global.fetch = fetchMock as any;
  });

  test("login waits for a refresh in flight, whose 401 then can't clear the new session", async () => {
    const refreshResponse = deferred<Response>();
    const newToken = makeValidAccessToken(10800, { pid: 999 });
    fetchMock.mockImplementation((url: string) =>
      url === "/api/auth/refresh"
        ? refreshResponse.promise
        : Promise.resolve(jsonResponse(200, { accessToken: newToken, expiresIn: 10800 })),
    );

    const refresh = refreshAccessToken().catch((e) => e);
    const login = loginWithOpenId(OPENID);
    await flush();

    // The login request is not sent before the old refresh has answered
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual(["/api/auth/refresh"]);

    refreshResponse.resolve(jsonResponse(401, { code: "SESSION_NOT_FOUND" }));
    expect(await refresh).toBeInstanceOf(AuthRequiredError);

    const result = await login;
    expect(result.ok).toBe(true);
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "/api/auth/refresh",
      "/api/auth/login",
    ]);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual(OPENID);
    expect(getAuthState().status).toBe("authenticated");
    expect(getAuthState().user?.profileID).toBe("999");
  });

  test("a refresh started during a login waits for it and uses the new session", async () => {
    const loginResponse = deferred<Response>();
    const loginToken = makeValidAccessToken(10800, { pid: 999 });
    const refreshedToken = makeValidAccessToken(10800, { pid: 999, sid: "same-session" });
    fetchMock.mockImplementation((url: string) =>
      url === "/api/auth/login"
        ? loginResponse.promise
        : Promise.resolve(jsonResponse(200, { accessToken: refreshedToken, expiresIn: 10800 })),
    );

    const login = loginWithOpenId(OPENID);
    const refresh = refreshAccessToken();
    await flush();

    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual(["/api/auth/login"]);

    loginResponse.resolve(jsonResponse(200, { accessToken: loginToken, expiresIn: 10800 }));
    await login;

    expect(await refresh).toBe(refreshedToken);
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "/api/auth/login",
      "/api/auth/refresh",
    ]);
    expect(getAuthState().user?.profileID).toBe("999");
  });

  test("a refresh answering after logout does not restore the session", async () => {
    const refreshResponse = deferred<Response>();
    fetchMock.mockReturnValue(refreshResponse.promise);

    const refresh = refreshAccessToken().catch((e) => e);
    await flush();
    clearSession();

    refreshResponse.resolve(
      jsonResponse(200, { accessToken: makeValidAccessToken(), expiresIn: 10800 }),
    );

    const error = await refresh;
    expect(error).toBeInstanceOf(AuthRequiredError);
    expect(error.code).toBe("SESSION_CHANGED");
    expect(getAuthState()).toEqual(
      expect.objectContaining({ status: "unauthenticated", accessToken: null }),
    );
  });

  test("a refresh answering after a login returns the login's token instead of its own", async () => {
    const refreshResponse = deferred<Response>();
    const loginToken = makeValidAccessToken(10800, { pid: 999 });
    fetchMock.mockImplementation((url: string) =>
      url === "/api/auth/refresh"
        ? refreshResponse.promise
        : Promise.resolve(jsonResponse(200, { accessToken: loginToken, expiresIn: 10800 })),
    );

    const refresh = refreshAccessToken();
    await flush();
    // Simulates a session change the refresh did not wait for
    setSession(loginToken, 10800);

    refreshResponse.resolve(
      jsonResponse(200, { accessToken: makeValidAccessToken(10800, { pid: 1 }), expiresIn: 1 }),
    );

    expect(await refresh).toBe(loginToken);
    expect(getAuthState().accessToken).toBe(loginToken);
  });

  test("loginWithOpenId reports failures without touching the state", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, { code: "PROFILE_NOT_FOUND", message: "Play a match" }),
    );

    const result = await loginWithOpenId(OPENID);

    expect(result).toEqual({
      ok: false,
      status: 403,
      data: { code: "PROFILE_NOT_FOUND", message: "Play a match" },
    });
    expect(getAuthState().status).toBe("loading");
  });
});
