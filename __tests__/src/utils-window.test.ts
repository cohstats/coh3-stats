/**
 * @jest-environment node
 *
 * These tests fake `window` / `document`. Since Jest 30 (jsdom 26) the jsdom `window`
 * is not configurable anymore, so we run them in the node environment and assign the globals.
 */
import { isBrowserEnv, buildOriginHeaderValue, getCookie } from "../../src/utils";

const globals = global as any;

const setWindow = (value: unknown) => {
  globals.window = value;
};

const setDocument = (value: unknown) => {
  globals.document = value;
};

afterEach(() => {
  delete globals.window;
  delete globals.document;
});

describe("isBrowserEnv", () => {
  it("should return true in a browser environment", () => {
    setWindow({
      location: {
        href: "https://example.com",
      },
    });

    expect(isBrowserEnv()).toBe(true);
  });

  it("should return false in a non-browser environment", () => {
    expect(isBrowserEnv()).toBe(false);
  });
});

describe("buildOriginHeaderValue", () => {
  test("should return the correctly formed origin header value", () => {
    setWindow({
      location: {
        protocol: "https:",
        hostname: "example.com",
        port: "443",
      },
    });

    expect(buildOriginHeaderValue()).toBe("https://example.com");
  });

  test("should handle non-standard HTTPS port correctly", () => {
    setWindow({
      location: {
        protocol: "https:",
        hostname: "example.com",
        port: "8443",
      },
    });

    expect(buildOriginHeaderValue()).toBe("https://example.com:8443");
  });

  test("should handle non-standard HTTP port correctly", () => {
    setWindow({
      location: {
        protocol: "http:",
        hostname: "example.com",
        port: "8080",
      },
    });

    expect(buildOriginHeaderValue()).toBe("http://example.com:8080");
  });

  test("should return an empty string when window is not available", () => {
    setWindow(undefined);

    expect(buildOriginHeaderValue()).toBe("");
  });
});

describe("getCookie", () => {
  test("should return null in non-browser environment", () => {
    expect(getCookie("NEXT_LOCALE")).toBe(null);
  });

  test("should return cookie value when cookie exists", () => {
    setWindow({});
    setDocument({ cookie: "NEXT_LOCALE=fr; other=value; another=test" });

    expect(getCookie("NEXT_LOCALE")).toBe("fr");
  });

  test("should return null when cookie does not exist", () => {
    setWindow({});
    setDocument({ cookie: "other=value; another=test" });

    expect(getCookie("NEXT_LOCALE")).toBe(null);
  });

  test("should handle empty cookie string", () => {
    setWindow({});
    setDocument({ cookie: "" });

    expect(getCookie("NEXT_LOCALE")).toBe(null);
  });

  test("should handle cookie with empty value", () => {
    setWindow({});
    setDocument({ cookie: "NEXT_LOCALE=; other=value" });

    expect(getCookie("NEXT_LOCALE")).toBe(null);
  });
});
