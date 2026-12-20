import React from "react";
import "@testing-library/jest-dom";
import { screen, waitFor } from "@testing-library/react";
import { resetAuthStore, setSession, setUnauthenticated } from "../../src/auth/auth-store";
import { RETURN_PATH_STORAGE_KEY } from "../../src/auth/return-path";
import LoginPage from "../../pages/login";
import { jsonResponse, makeValidAccessToken } from "../test-assets/auth-helpers";
import { installBrowserMocks, renderWithProviders } from "../test-assets/settings-helpers";

const mockRouter = {
  isReady: true,
  pathname: "/login",
  asPath: "/login",
  query: {} as Record<string, string>,
  replace: jest.fn(),
  push: jest.fn(),
};

jest.mock("next/router", () => ({
  useRouter: () => mockRouter,
}));

jest.mock("next-i18next/pages/serverSideTranslations", () => ({
  serverSideTranslations: jest.fn().mockResolvedValue({}),
}));

jest.mock("@sentry/nextjs", () => ({ captureException: jest.fn() }));

const OPENID_QUERY = {
  "openid.mode": "id_res",
  "openid.claimed_id": "https://steamcommunity.com/openid/id/76561198000000000",
  "openid.sig": "sig",
};

const ACCOUNT_SETTINGS = "/settings/account";

const storePath = (value: string) =>
  window.sessionStorage.setItem(RETURN_PATH_STORAGE_KEY, value);

beforeAll(() => {
  installBrowserMocks();
});

beforeEach(() => {
  resetAuthStore();
  window.sessionStorage.clear();
  mockRouter.replace.mockReset().mockResolvedValue(true);
  mockRouter.query = {};
  global.fetch = jest.fn(async (input: RequestInfo | URL) => {
    if (String(input) === "/api/auth/login") {
      return jsonResponse(200, { accessToken: makeValidAccessToken(), expiresIn: 10800 });
    }
    throw new Error(`Unexpected fetch ${String(input)}`);
  }) as any;
});

const completeSteamLogin = async () => {
  setUnauthenticated();
  mockRouter.query = OPENID_QUERY;
  renderWithProviders(<LoginPage />);
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalled());
  return mockRouter.replace.mock.calls[0][0];
};

describe("/login return path", () => {
  test("a valid stored path is where the login ends, and it is cleared", async () => {
    storePath("/settings/privacy");

    expect(await completeSteamLogin()).toBe("/settings/privacy");
    expect(window.sessionStorage.getItem(RETURN_PATH_STORAGE_KEY)).toBeNull();
  });

  test.each(["//evil.com", "https://evil.com/settings", "/\\evil.com", "\\\\evil.com", ""])(
    "the stored value %p is ignored, the login ends on the account settings",
    async (value) => {
      storePath(value);

      expect(await completeSteamLogin()).toBe(ACCOUNT_SETTINGS);
      expect(window.sessionStorage.getItem(RETURN_PATH_STORAGE_KEY)).toBeNull();
    },
  );

  test("without a stored path the login ends on the account settings", async () => {
    expect(await completeSteamLogin()).toBe(ACCOUNT_SETTINGS);
  });

  test("an already logged-in User is sent to the stored path", async () => {
    setSession(makeValidAccessToken());
    storePath("/settings/socials");

    renderWithProviders(<LoginPage />);

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/settings/socials"));
    expect(window.sessionStorage.getItem(RETURN_PATH_STORAGE_KEY)).toBeNull();
  });

  test("Strict Mode's replayed Effect doesn't start a second redirect", async () => {
    setSession(makeValidAccessToken());
    storePath("/settings/socials");

    renderWithProviders(
      <React.StrictMode>
        <LoginPage />
      </React.StrictMode>,
    );

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/settings/socials"));
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  });

  test("an already logged-in User without a stored path goes to the account settings", async () => {
    setSession(makeValidAccessToken());

    renderWithProviders(<LoginPage />);

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ACCOUNT_SETTINGS));
  });
});

describe("/login legal notice", () => {
  test("the sign-in button comes with links to the Terms of Use and the Privacy Policy", async () => {
    setUnauthenticated();

    renderWithProviders(<LoginPage />);

    expect(await screen.findByRole("button", { name: /Sign in through Steam/ })).toBeVisible();
    expect(screen.getByRole("link", { name: "Terms of Use" })).toHaveAttribute(
      "href",
      "/legal/terms",
    );
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/legal/privacy",
    );
  });
});
