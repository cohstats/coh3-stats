import React from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { AuthContext, AuthContextValue } from "../../../src/auth/AuthProvider";
import { fetchOwnPlayerProfile } from "../../../src/apis/player-settings-api";
import { useOwnPlayerProfile } from "../../../src/players/use-own-player-profile";
import { ProcessedPlayerProfile } from "../../../src/coh3/coh3-types";

jest.mock("../../../src/apis/player-settings-api", () => ({
  fetchOwnPlayerProfile: jest.fn(),
}));

const mockedFetch = fetchOwnPlayerProfile as jest.MockedFunction<typeof fetchOwnPlayerProfile>;

const publicProfile = { settings: { socials: {} } } as unknown as ProcessedPlayerProfile;

const ownResponse = {
  playerProfile: { profile_id: 1234, alias: "me", alias_history: [] },
  playerSettings: { private: {}, socials: { twitch: "fresh" }, background: null },
  standingsSummary: { activityByDate: null, nemesis: null, statGroups: null },
} as any;

const wrapperFor =
  (value: Partial<AuthContextValue> | null) =>
  ({ children }: { children: React.ReactNode }) => (
    <AuthContext.Provider value={value as AuthContextValue}>{children}</AuthContext.Provider>
  );

const loggedInAs = (profileID: string) =>
  wrapperFor({ status: "authenticated", user: { profileID } as any });

beforeEach(() => {
  mockedFetch.mockReset();
});

test("on their own card the logged-in Player gets the uncached profile", async () => {
  mockedFetch.mockResolvedValue(ownResponse);
  const { result } = renderHook(() => useOwnPlayerProfile("1234", publicProfile), {
    wrapper: loggedInAs("1234"),
  });

  // The public one until the own one loads
  expect(result.current).toBe(publicProfile);
  await waitFor(() => expect(result.current?.settings.socials).toEqual({ twitch: "fresh" }));
  expect(mockedFetch).toHaveBeenCalledTimes(1);
});

test("another Player's card keeps the public profile and sends no request", () => {
  const { result } = renderHook(() => useOwnPlayerProfile("999", publicProfile), {
    wrapper: loggedInAs("1234"),
  });
  expect(result.current).toBe(publicProfile);
  expect(mockedFetch).not.toHaveBeenCalled();
});

test("a visitor who isn't logged in, or no AuthProvider, keeps the public profile", () => {
  for (const wrapper of [
    wrapperFor({ status: "unauthenticated", user: null }),
    wrapperFor(null),
  ]) {
    const { result } = renderHook(() => useOwnPlayerProfile("1234", publicProfile), { wrapper });
    expect(result.current).toBe(publicProfile);
  }
  expect(mockedFetch).not.toHaveBeenCalled();
});

test("a failed request keeps the public profile", async () => {
  mockedFetch.mockResolvedValue(null);
  const { result } = renderHook(() => useOwnPlayerProfile("1234", publicProfile), {
    wrapper: loggedInAs("1234"),
  });
  await waitFor(() => expect(mockedFetch).toHaveBeenCalled());
  expect(result.current).toBe(publicProfile);
});

describe("new page props", () => {
  const renderOwnCard = (initial: ProcessedPlayerProfile) =>
    renderHook(
      ({ profile }: { profile: ProcessedPlayerProfile }) => useOwnPlayerProfile("1234", profile),
      { wrapper: loggedInAs("1234"), initialProps: { profile: initial } },
    );

  test("load the own profile again", async () => {
    mockedFetch.mockResolvedValue(ownResponse);
    const { result, rerender } = renderOwnCard(publicProfile);
    await waitFor(() => expect(result.current?.settings.socials).toEqual({ twitch: "fresh" }));

    const newer = { settings: { socials: { twitch: "newer-public" } } } as any;
    mockedFetch.mockResolvedValue({
      ...ownResponse,
      playerSettings: { ...ownResponse.playerSettings, socials: { twitch: "newer-own" } },
    });
    rerender({ profile: newer });

    // The public one from the new props while the new request loads
    expect(result.current).toBe(newer);
    await waitFor(() =>
      expect(result.current?.settings.socials).toEqual({ twitch: "newer-own" }),
    );
    expect(mockedFetch).toHaveBeenCalledTimes(2);
  });

  test("keep the new public profile when the new request fails", async () => {
    mockedFetch.mockResolvedValue(ownResponse);
    const { result, rerender } = renderOwnCard(publicProfile);
    await waitFor(() => expect(result.current?.settings.socials).toEqual({ twitch: "fresh" }));

    const newer = { settings: { socials: { twitch: "newer-public" } } } as any;
    mockedFetch.mockResolvedValue(null);
    rerender({ profile: newer });

    await waitFor(() => expect(mockedFetch).toHaveBeenCalledTimes(2));
    expect(result.current).toBe(newer);
  });
});

test("coming back to the card after the own profile loaded doesn't reuse it when the new request fails", async () => {
  // The same (missing) public profile on both visits, so only the request ties the own one
  mockedFetch.mockResolvedValue(ownResponse);
  const { result, rerender } = renderHook(
    ({ playerID }: { playerID: string }) => useOwnPlayerProfile(playerID, null),
    { wrapper: loggedInAs("1234"), initialProps: { playerID: "1234" } },
  );
  await waitFor(() => expect(result.current?.settings.socials).toEqual({ twitch: "fresh" }));

  rerender({ playerID: "999" });
  expect(result.current).toBeNull();

  mockedFetch.mockResolvedValue(null);
  rerender({ playerID: "1234" });
  await waitFor(() => expect(mockedFetch).toHaveBeenCalledTimes(2));
  expect(result.current).toBeNull();
});
