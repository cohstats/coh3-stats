import { decodeAccessToken } from "../../src/auth/token";
import { makeAccessToken } from "../test-assets/auth-helpers";

describe("decodeAccessToken", () => {
  test("decodes the claims", () => {
    const token = makeAccessToken({
      sub: "76561198000000000",
      pid: 12345,
      sid: "s1",
      ava: "abcdef",
      typ: "access",
      exp: 1900000000,
    });

    expect(decodeAccessToken(token)).toEqual({
      steamID: "76561198000000000",
      profileID: "12345",
      avatarHash: "abcdef",
      exp: 1900000000,
    });
  });

  test("avatar hash is null when missing or null", () => {
    expect(
      decodeAccessToken(makeAccessToken({ sub: "1", pid: "2", ava: null, typ: "access", exp: 1 }))
        ?.avatarHash,
    ).toBeNull();
    expect(
      decodeAccessToken(makeAccessToken({ sub: "1", pid: "2", exp: 1 }))?.avatarHash,
    ).toBeNull();
  });

  test("handles base64url characters and UTF-8", () => {
    const token = makeAccessToken({ sub: "1", pid: "2", exp: 1, note: "ü?>>~~" });
    expect(decodeAccessToken(token)?.profileID).toBe("2");
  });

  test.each([
    ["empty string", ""],
    ["not a JWT", "abc"],
    ["two parts", "a.b"],
    ["invalid base64 payload", "a.!!!.c"],
    ["payload not JSON", `a.${Buffer.from("not json").toString("base64url")}.c`],
    ["payload is a JSON string", `a.${Buffer.from('"x"').toString("base64url")}.c`],
  ])("returns null for %s", (_, token) => {
    expect(decodeAccessToken(token)).toBeNull();
  });

  test("returns null when required claims are missing or wrong", () => {
    expect(decodeAccessToken(makeAccessToken({ pid: "2", exp: 1 }))).toBeNull();
    expect(decodeAccessToken(makeAccessToken({ sub: "1", exp: 1 }))).toBeNull();
    expect(decodeAccessToken(makeAccessToken({ sub: "1", pid: "2" }))).toBeNull();
    expect(decodeAccessToken(makeAccessToken({ sub: "1", pid: "2", exp: "soon" }))).toBeNull();
    expect(
      decodeAccessToken(makeAccessToken({ sub: "1", pid: "2", exp: 1, typ: "refresh" })),
    ).toBeNull();
  });
});
