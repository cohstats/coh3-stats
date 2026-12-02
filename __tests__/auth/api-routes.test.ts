import loginHandler from "../../pages/api/auth/login";
import refreshHandler from "../../pages/api/auth/refresh";
import logoutHandler from "../../pages/api/auth/logout";
import { createMockReq, createMockRes, jsonResponse } from "../test-assets/auth-helpers";

const BACKEND = "https://cache.coh3stats.com/sharedAPIGen2Http/auth";

const OPENID_BODY = {
  "openid.ns": "http://specs.openid.net/auth/2.0",
  "openid.mode": "id_res",
  "openid.op_endpoint": "https://steamcommunity.com/openid/login",
  "openid.claimed_id": "https://steamcommunity.com/openid/id/76561198000000000",
  "openid.identity": "https://steamcommunity.com/openid/id/76561198000000000",
  "openid.return_to": "https://coh3stats.com/login",
  "openid.response_nonce": "nonce",
  "openid.assoc_handle": "1234567890",
  "openid.signed": "signed",
  "openid.sig": "sig",
};

const BACKEND_LOGIN_OK = {
  success: true,
  user: { steamID: "76561198000000000", profileID: 12345 },
  accessToken: "access-token",
  refreshToken: "refresh-token",
  tokenType: "Bearer",
  expiresIn: 10800,
  refreshExpiresIn: 7776000,
};

const getCookies = (res: ReturnType<typeof createMockRes>): string[] =>
  (res.headers["set-cookie"] as string[]) ?? [];

const findCookie = (res: ReturnType<typeof createMockRes>, name: string) =>
  getCookies(res).find((cookie) => cookie.startsWith(`${name}=`));

describe("/api/auth routes", () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as any;
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe.each([
    ["login", loginHandler],
    ["refresh", refreshHandler],
    ["logout", logoutHandler],
  ])("%s", (_, handler) => {
    test.each(["GET", "PUT", "DELETE"])("answers 405 to %s", async (method) => {
      const res = createMockRes();
      await handler(createMockReq({ method }), res);

      expect(res.statusCode).toBe(405);
      expect(res.headers["allow"]).toBe("POST");
      expect(res.headers["cache-control"]).toBe("private, no-store");
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("login", () => {
    test("relays openid params and sets both cookies", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse(200, BACKEND_LOGIN_OK));
      const res = createMockRes();

      await loginHandler(createMockReq({ body: { ...OPENID_BODY, extra: "dropped" } }), res);

      expect(fetchMock).toHaveBeenCalledWith(
        `${BACKEND}/login`,
        expect.objectContaining({ method: "POST" }),
      );
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(OPENID_BODY);

      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual({ accessToken: "access-token", expiresIn: 10800 });
      expect(res.headers["cache-control"]).toBe("private, no-store");

      expect(findCookie(res, "coh3stats_refresh")).toBe(
        "coh3stats_refresh=refresh-token; Path=/api/auth; Max-Age=7776000; HttpOnly; Secure; SameSite=Lax",
      );
      expect(findCookie(res, "coh3stats_auth")).toBe(
        "coh3stats_auth=1; Path=/; Max-Age=7776000; Secure; SameSite=Lax",
      );
    });

    test("omits Secure on localhost", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse(200, BACKEND_LOGIN_OK));
      const res = createMockRes();

      await loginHandler(
        createMockReq({ body: OPENID_BODY, headers: { host: "localhost:3000" } }),
        res,
      );

      expect(getCookies(res)).toHaveLength(2);
      getCookies(res).forEach((cookie) => expect(cookie).not.toContain("Secure"));
      expect(findCookie(res, "coh3stats_refresh")).toContain("HttpOnly");
    });

    test("never returns the refresh token to the browser", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse(200, BACKEND_LOGIN_OK));
      const res = createMockRes();

      await loginHandler(createMockReq({ body: OPENID_BODY }), res);

      expect(JSON.stringify(res.body)).not.toContain("refresh-token");
    });

    test.each([
      [403, { code: "PROFILE_NOT_FOUND", message: "Play at least one match", success: false }],
      [
        401,
        { code: "AUTHENTICATION_FAILED", message: "Invalid", error: "Authentication failed" },
      ],
    ])("passes backend %s errors through without cookies", async (status, body) => {
      fetchMock.mockResolvedValueOnce(jsonResponse(status, body));
      const res = createMockRes();

      await loginHandler(createMockReq({ body: OPENID_BODY }), res);

      expect(res.statusCode).toBe(status);
      expect(res.body).toEqual({ code: body.code, message: body.message });
      expect(res.headers["set-cookie"]).toBeUndefined();
    });

    test("rejects a body without openid params", async () => {
      const res = createMockRes();
      await loginHandler(createMockReq({ body: { foo: "bar" } }), res);

      expect(res.statusCode).toBe(400);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    test("answers 502 when the backend is unreachable", async () => {
      fetchMock.mockRejectedValueOnce(new Error("network"));
      const res = createMockRes();

      await loginHandler(createMockReq({ body: OPENID_BODY }), res);

      expect(res.statusCode).toBe(502);
      expect(res.headers["set-cookie"]).toBeUndefined();
    });
  });

  describe("refresh", () => {
    test("without cookie answers 401 NO_SESSION and clears the hint cookie", async () => {
      const res = createMockRes();
      await refreshHandler(createMockReq(), res);

      expect(res.statusCode).toBe(401);
      expect(res.body).toEqual({ code: "NO_SESSION" });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(findCookie(res, "coh3stats_auth")).toContain("Max-Age=0");
      expect(findCookie(res, "coh3stats_refresh")).toBeUndefined();
    });

    test("exchanges the cookie for an access token and leaves cookies alone", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          accessToken: "new-access",
          refreshToken: "refresh-token",
          expiresIn: 10800,
          refreshExpiresIn: 7776000,
        }),
      );
      const res = createMockRes();

      await refreshHandler(
        createMockReq({ cookies: { coh3stats_refresh: "refresh-token" } }),
        res,
      );

      expect(fetchMock).toHaveBeenCalledWith(`${BACKEND}/refresh`, expect.anything());
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
        refreshToken: "refresh-token",
      });
      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual({ accessToken: "new-access", expiresIn: 10800 });
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect(res.headers["cache-control"]).toBe("private, no-store");
    });

    test.each(["INVALID_TOKEN", "TOKEN_EXPIRED", "SESSION_NOT_FOUND", "SESSION_EXPIRED"])(
      "backend 401 %s clears both cookies",
      async (code) => {
        fetchMock.mockResolvedValueOnce(jsonResponse(401, { success: false, code }));
        const res = createMockRes();

        await refreshHandler(createMockReq({ cookies: { coh3stats_refresh: "old" } }), res);

        expect(res.statusCode).toBe(401);
        expect(res.body).toEqual({ code });
        expect(findCookie(res, "coh3stats_refresh")).toBe(
          "coh3stats_refresh=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
        );
        expect(findCookie(res, "coh3stats_auth")).toBe(
          "coh3stats_auth=; Path=/; Max-Age=0; Secure; SameSite=Lax",
        );
      },
    );

    test("backend 5xx keeps the cookies", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse(500, { error: "boom" }));
      const res = createMockRes();

      await refreshHandler(createMockReq({ cookies: { coh3stats_refresh: "token" } }), res);

      expect(res.statusCode).toBe(500);
      expect(res.headers["set-cookie"]).toBeUndefined();
    });
  });

  describe("logout", () => {
    test("calls the backend and clears both cookies", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      const res = createMockRes();

      await logoutHandler(createMockReq({ cookies: { coh3stats_refresh: "token" } }), res);

      expect(fetchMock).toHaveBeenCalledWith(`${BACKEND}/logout`, expect.anything());
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ refreshToken: "token" });
      expect(res.statusCode).toBe(200);
      expect(findCookie(res, "coh3stats_refresh")).toContain("Max-Age=0");
      expect(findCookie(res, "coh3stats_auth")).toContain("Max-Age=0");
      expect(res.headers["cache-control"]).toBe("private, no-store");
    });

    test("ignores backend errors", async () => {
      fetchMock.mockRejectedValueOnce(new Error("network"));
      const res = createMockRes();

      await logoutHandler(createMockReq({ cookies: { coh3stats_refresh: "token" } }), res);

      expect(res.statusCode).toBe(200);
      expect(getCookies(res)).toHaveLength(2);
    });

    test("without cookie skips the backend and still clears cookies", async () => {
      const res = createMockRes();

      await logoutHandler(createMockReq(), res);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(res.statusCode).toBe(200);
      expect(getCookies(res)).toHaveLength(2);
    });
  });
});
