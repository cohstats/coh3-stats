/**
 * @jest-environment node
 */
// Node has Request, jsdom does not
import { resetAuthStore, setSession } from "../../src/auth/auth-store";
import { authFetch } from "../../src/auth/authFetch";
import { jsonResponse, makeValidAccessToken } from "../test-assets/auth-helpers";

describe("authFetch with a Request input", () => {
  test("retries with an unread body", async () => {
    resetAuthStore();
    const fetchMock = jest.fn();
    global.fetch = fetchMock as any;
    setSession(makeValidAccessToken(), 10800);

    const sentBodies: string[] = [];
    fetchMock.mockImplementation(async (input: any) => {
      if (input === "/api/auth/refresh") {
        return jsonResponse(200, {
          accessToken: makeValidAccessToken(10800, { sid: "new" }),
          expiresIn: 10800,
        });
      }
      sentBodies.push(await (input as Request).text());
      return sentBodies.length === 1
        ? jsonResponse(401, { code: "TOKEN_EXPIRED" })
        : jsonResponse(200, {});
    });

    const request = new Request("https://cache.coh3stats.com/x", {
      method: "POST",
      body: "payload",
    });
    const response = await authFetch(request);

    expect(response.status).toBe(200);
    expect(sentBodies).toEqual(["payload", "payload"]);
    expect(request.bodyUsed).toBe(false);
  });
});
