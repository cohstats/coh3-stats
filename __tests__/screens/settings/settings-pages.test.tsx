import React from "react";
import "@testing-library/jest-dom";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { resetAuthStore, setSession, setUnauthenticated } from "../../../src/auth/auth-store";
import { RETURN_PATH_STORAGE_KEY } from "../../../src/auth/return-path";
import { HINT_COOKIE_NAME } from "../../../src/auth/cookies";
import { OwnPlayerSettingsResponse } from "../../../src/players/player-settings";
import SettingsIndexPage from "../../../pages/settings/index";
import AccountSettingsPage from "../../../pages/settings/account";
import PrivacySettingsPage from "../../../pages/settings/privacy";
import SocialsSettingsPage from "../../../pages/settings/socials";
import BackgroundSettingsPage from "../../../pages/settings/background";
import { BACKGROUND_PRESETS } from "../../../src/players/player-backgrounds";
import { notifications } from "@mantine/notifications";
import { jsonResponse, makeValidAccessToken } from "../../test-assets/auth-helpers";
import { installBrowserMocks, pageTree, renderPage } from "../../test-assets/settings-helpers";

const mockRouter = {
  pathname: "/settings/privacy",
  asPath: "/settings/privacy",
  locale: "en",
  query: {},
  replace: jest.fn(),
  push: jest.fn(),
};

jest.mock("next/router", () => ({
  useRouter: () => mockRouter,
}));

jest.mock("next-i18next/pages", () => ({
  useTranslation: (namespace: string) => ({
    t: jest.requireActual("../../test-assets/settings-helpers").makeT(namespace),
  }),
}));

jest.mock("next-i18next/pages/serverSideTranslations", () => ({
  serverSideTranslations: jest.fn().mockResolvedValue({}),
}));

jest.mock("next/link", () => {
  const Link = React.forwardRef<HTMLAnchorElement, React.ComponentProps<"a">>((props, ref) => (
    <a ref={ref} {...props} />
  ));
  Link.displayName = "Link";
  return Link;
});

const SETTINGS_URL = "https://cache.coh3stats.com/sharedAPIGen2Http/players/me/settings";

const ALL_SHOWN = {
  activity: false,
  nemesis: false,
  detailedStats: false,
  teamStandings: false,
  customMatches: false,
  lastMatchTime: false,
};

const makeSettings = (
  overrides: Partial<OwnPlayerSettingsResponse["settings"]> = {},
  canEdit = true,
): OwnPlayerSettingsResponse => ({
  profileID: "12345",
  canEdit,
  settings: {
    private: { ...ALL_SHOWN, ...(overrides.private ?? {}) },
    socials: overrides.socials ?? {},
    ...("background" in overrides ? { background: overrides.background } : {}),
  },
  updatedAt: 1764000000000,
});

type Handler = (body?: any) => Response | Promise<Response>;

let getSettings: Handler;
let patchSettings: jest.Mock<Response | Promise<Response>, [any]>;
let playerProfile: Handler;
let refresh: Handler;
let fetchMock: jest.Mock;

const patchBodies = () => patchSettings.mock.calls.map(([body]) => body);

const goTo = (path: string) => {
  mockRouter.pathname = path;
  mockRouter.asPath = path;
};

const login = () => setSession(makeValidAccessToken());

// The switch label wraps its description too, so the accessible name starts with the label
const switchName = (label: string) => new RegExp(`^${label}`);
const switchFor = (label: string) =>
  screen.getByRole("switch", { name: switchName(label) }) as HTMLInputElement;
const inputFor = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const saveButton = () => screen.getByRole("button", { name: "Save" });

beforeAll(() => {
  installBrowserMocks();
});

beforeEach(() => {
  act(() => notifications.clean());
  resetAuthStore();
  window.sessionStorage.clear();
  document.cookie = `${HINT_COOKIE_NAME}=; Path=/; Max-Age=0`;
  mockRouter.replace.mockReset().mockResolvedValue(true);
  mockRouter.push.mockReset().mockResolvedValue(true);
  goTo("/settings/privacy");

  getSettings = () => jsonResponse(200, makeSettings());
  patchSettings = jest.fn((body) => {
    const response = makeSettings({ private: { ...ALL_SHOWN, ...(body.private ?? {}) } });
    return jsonResponse(200, response);
  });
  playerProfile = () => jsonResponse(200, { playerProfile: { alias: "MrTester" } });
  refresh = () => new Promise<Response>(() => undefined);

  fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === SETTINGS_URL) {
      return init?.method === "PATCH"
        ? patchSettings(JSON.parse(String(init.body)))
        : getSettings();
    }
    if (url.endsWith("/players/12345/profile")) return playerProfile();
    if (url === "/api/auth/logout") return jsonResponse(200, {});
    if (url === "/api/auth/refresh") return refresh();
    throw new Error(`Unexpected fetch ${url}`);
  });
  global.fetch = fetchMock as any;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("settings guard", () => {
  test("an anonymous visitor goes to the login and the settings path is kept for later", async () => {
    setUnauthenticated();
    renderPage(PrivacySettingsPage);

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/login"));
    expect(window.sessionStorage.getItem(RETURN_PATH_STORAGE_KEY)).toBe("/settings/privacy");
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith(SETTINGS_URL, expect.anything());
  });

  test("shows the layout skeleton and no form while the login state is checked", async () => {
    // Hint cookie → the provider refreshes the Session, the refresh never answers here
    document.cookie = `${HINT_COOKIE_NAME}=1; Path=/`;
    renderPage(PrivacySettingsPage);

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/auth/refresh", expect.anything()),
    );
    expect(screen.getByTestId("settings-skeleton")).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  test("bare /settings opens the Account section", async () => {
    login();
    goTo("/settings");
    renderPage(SettingsIndexPage);

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/settings/account"));
  });

  test("a Session that ends on save sends the user to the login and back", async () => {
    login();
    patchSettings.mockImplementation(() => jsonResponse(401, { code: "TOKEN_EXPIRED" }));
    refresh = () => jsonResponse(401, { code: "SESSION_EXPIRED" });
    renderPage(PrivacySettingsPage);

    fireEvent.click(await screen.findByRole("switch", { name: switchName("Show nemesis") }));
    fireEvent.click(saveButton());

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/login"));
    expect(window.sessionStorage.getItem(RETURN_PATH_STORAGE_KEY)).toBe("/settings/privacy");
  });
});

describe("settings menu", () => {
  test("highlights the current section", async () => {
    login();
    goTo("/settings/socials");
    renderPage(SocialsSettingsPage);

    await screen.findAllByRole("link", { name: "Social links" });
    const current = document.querySelectorAll('[aria-current="page"]');
    expect(current.length).toBeGreaterThan(0);
    current.forEach((link) => expect(link).toHaveAttribute("href", "/settings/socials"));
  });

  test("shows the alias and links to the player card", async () => {
    login();
    renderPage(PrivacySettingsPage);

    const userLinks = await screen.findAllByTestId("settings-menu-user");
    await waitFor(() => expect(userLinks[0]).toHaveTextContent("MrTester"));
    expect(userLinks[0]).toHaveAttribute("href", "/players/12345");
    expect(userLinks[0].querySelector("img")).toHaveAttribute(
      "src",
      "https://avatars.steamstatic.com/abcdef_medium.jpg",
    );
  });

  test("falls back to the Profile ID when the alias can't be loaded", async () => {
    login();
    playerProfile = () => jsonResponse(500, { error: "boom" });
    renderPage(PrivacySettingsPage);

    await screen.findByRole("switch", { name: switchName("Show nemesis") });
    expect(screen.getAllByTestId("settings-menu-user")[0]).toHaveTextContent("Profile 12345");
  });

  test("the settings are loaded once and reused when switching sections", async () => {
    login();
    const view = renderPage(PrivacySettingsPage);
    await screen.findByRole("switch", { name: switchName("Show nemesis") });

    // _app keeps the layout mounted: same tree, another page inside the layout
    goTo("/settings/socials");
    view.rerender(pageTree(SocialsSettingsPage));

    expect(screen.getByRole("textbox", { name: "Twitch" })).toBeInTheDocument();
    const settingsLoads = fetchMock.mock.calls.filter(([url]) => url === SETTINGS_URL);
    expect(settingsLoads).toHaveLength(1);
  });
});

describe("privacy section", () => {
  test("shows one Show switch per Privacy Setting, inverted from the stored value", async () => {
    login();
    getSettings = () =>
      jsonResponse(200, makeSettings({ private: { ...ALL_SHOWN, nemesis: true } }));
    renderPage(PrivacySettingsPage);

    expect(
      await screen.findByRole("switch", { name: switchName("Show nemesis") }),
    ).not.toBeChecked();
    for (const name of [
      "Show activity charts",
      "Show detailed stats",
      "Show team standings",
      "Show custom matches",
    ]) {
      expect(switchFor(name)).toBeChecked();
    }
    // The last match time is always shown for now, it is not offered as a setting
    expect(screen.queryByTestId("privacy-switch-lastMatchTime")).not.toBeInTheDocument();
    expect(screen.getAllByRole("switch")).toHaveLength(5);
    expect(screen.getByText(/shows on your player card, for everyone\./)).toBeInTheDocument();
    expect(screen.getByText(/within 15 minutes/)).toBeInTheDocument();
  });

  test("groups the switches into Player Card & Stats and Matches", async () => {
    login();
    getSettings = () => jsonResponse(200, makeSettings({ private: ALL_SHOWN }));
    renderPage(PrivacySettingsPage);

    const playerCard = await screen.findByTestId("privacy-group-playerCard");
    const matches = screen.getByTestId("privacy-group-matches");
    expect(within(playerCard).getByText("Player Card & Stats")).toBeInTheDocument();
    expect(within(playerCard).getAllByRole("switch")).toHaveLength(4);
    expect(within(matches).getByText("Matches")).toBeInTheDocument();
    expect(within(matches).getAllByRole("switch")).toHaveLength(1);
    expect(
      within(matches).getByRole("switch", { name: switchName("Show custom matches") }),
    ).toBeInTheDocument();
    expect(within(matches).getByTestId("privacy-key-note-customMatches")).toHaveTextContent(
      "Disable this if you need to hide the results in tournaments.",
    );
  });

  test("Save is disabled until something changes", async () => {
    login();
    renderPage(PrivacySettingsPage);

    const nemesis = await screen.findByRole("switch", { name: switchName("Show nemesis") });
    expect(saveButton()).toBeDisabled();
    fireEvent.click(nemesis);
    expect(saveButton()).toBeEnabled();
    fireEvent.click(nemesis);
    expect(saveButton()).toBeDisabled();
  });

  test("saves only the changed switches and shows what the server stored", async () => {
    login();
    renderPage(PrivacySettingsPage);

    fireEvent.click(
      await screen.findByRole("switch", { name: switchName("Show activity charts") }),
    );
    fireEvent.click(saveButton());

    expect(await screen.findByText("Settings saved")).toBeInTheDocument();
    expect(patchBodies()).toEqual([{ private: { activity: true } }]);
    expect(switchFor("Show activity charts")).not.toBeChecked();
    expect(saveButton()).toBeDisabled();
  });

  test("a Player that is not indexed yet sees a notice and a disabled form", async () => {
    login();
    getSettings = () => jsonResponse(200, makeSettings({}, false));
    renderPage(PrivacySettingsPage);

    expect(await screen.findByText(/hasn't been indexed yet/)).toBeInTheDocument();
    expect(switchFor("Show nemesis")).toBeDisabled();
    expect(saveButton()).toBeDisabled();
  });

  test("a 404 on load is treated as not indexed", async () => {
    login();
    getSettings = () => jsonResponse(404, { code: "PLAYER_NOT_FOUND" });
    renderPage(PrivacySettingsPage);

    expect(await screen.findByText(/hasn't been indexed yet/)).toBeInTheDocument();
    expect(switchFor("Show nemesis")).toBeDisabled();
  });

  test("a 404 on save is treated as not indexed", async () => {
    login();
    patchSettings.mockImplementation(() => jsonResponse(404, { code: "PLAYER_NOT_FOUND" }));
    renderPage(PrivacySettingsPage);

    fireEvent.click(await screen.findByRole("switch", { name: switchName("Show nemesis") }));
    fireEvent.click(saveButton());

    expect(await screen.findByText(/hasn't been indexed yet/)).toBeInTheDocument();
    expect(switchFor("Show nemesis")).toBeDisabled();
  });

  test("a 404 that is not the backend's PLAYER_NOT_FOUND is a load failure", async () => {
    login();
    // e.g. an HTML 404 page of the proxy
    getSettings = () => jsonResponse(404, null);
    renderPage(PrivacySettingsPage);

    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByText(/hasn't been indexed yet/)).not.toBeInTheDocument();
  });

  test("a save that finishes after leaving the section keeps the draft of the next one", async () => {
    login();
    let answerSave: (response: Response) => void = () => undefined;
    patchSettings.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          answerSave = resolve;
        }),
    );
    jest.spyOn(window, "confirm").mockReturnValue(true);
    const view = renderPage(PrivacySettingsPage);

    fireEvent.click(await screen.findByRole("switch", { name: switchName("Show nemesis") }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(patchSettings).toHaveBeenCalled());

    goTo("/settings/socials");
    view.rerender(pageTree(SocialsSettingsPage));
    fireEvent.change(inputFor("Twitch"), { target: { value: "some_streamer" } });

    await act(async () => {
      answerSave(jsonResponse(200, makeSettings({ private: { ...ALL_SHOWN, nemesis: true } })));
    });

    expect(await screen.findByText("Settings saved")).toBeInTheDocument();
    expect(inputFor("Twitch")).toHaveValue("some_streamer");
    expect(saveButton()).toBeEnabled();

    // Back on Privacy the form shows what the server stored
    goTo("/settings/privacy");
    view.rerender(pageTree(PrivacySettingsPage));
    expect(switchFor("Show nemesis")).not.toBeChecked();
  });

  test("a save that finishes after coming back updates the switches that weren't edited", async () => {
    login();
    let answerSave: (response: Response) => void = () => undefined;
    patchSettings.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          answerSave = resolve;
        }),
    );
    jest.spyOn(window, "confirm").mockReturnValue(true);
    const view = renderPage(PrivacySettingsPage);

    fireEvent.click(await screen.findByRole("switch", { name: switchName("Show nemesis") }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(patchSettings).toHaveBeenCalled());

    goTo("/settings/socials");
    view.rerender(pageTree(SocialsSettingsPage));
    goTo("/settings/privacy");
    view.rerender(pageTree(PrivacySettingsPage));
    fireEvent.click(switchFor("Show activity charts"));

    await act(async () => {
      answerSave(jsonResponse(200, makeSettings({ private: { ...ALL_SHOWN, nemesis: true } })));
    });

    expect(await screen.findByText("Settings saved")).toBeInTheDocument();
    expect(switchFor("Show nemesis")).not.toBeChecked();
    expect(switchFor("Show activity charts")).not.toBeChecked();

    // Only the edit made after coming back is saved
    fireEvent.click(saveButton());
    await waitFor(() => expect(patchBodies()).toHaveLength(2));
    expect(patchBodies()[1]).toEqual({ private: { activity: true } });
  });

  test("saves of different sections are sent one after another", async () => {
    login();
    // The server merges each PATCH into what it stores when it processes it
    let stored = makeSettings();
    const store = (body: any) => {
      stored = {
        ...stored,
        settings: {
          private: { ...stored.settings.private, ...(body.private ?? {}) },
          socials: { ...stored.settings.socials, ...(body.socials ?? {}) },
        },
      };
      return jsonResponse(200, stored);
    };
    let processPrivacy: () => void = () => undefined;
    patchSettings.mockImplementation((body) =>
      body.private
        ? new Promise<Response>((resolve) => {
            processPrivacy = () => resolve(store(body));
          })
        : store(body),
    );
    jest.spyOn(window, "confirm").mockReturnValue(true);
    const view = renderPage(PrivacySettingsPage);

    fireEvent.click(await screen.findByRole("switch", { name: switchName("Show nemesis") }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(patchSettings).toHaveBeenCalled());

    goTo("/settings/socials");
    view.rerender(pageTree(SocialsSettingsPage));
    fireEvent.change(inputFor("Twitch"), { target: { value: "some_streamer" } });
    fireEvent.click(saveButton());

    // The Social links save waits for the Privacy one, so the server can't process them reversed
    await act(async () => undefined);
    expect(patchBodies()).toHaveLength(1);

    await act(async () => processPrivacy());

    await waitFor(() => expect(patchBodies()).toHaveLength(2));
    await waitFor(() => expect(saveButton()).toBeDisabled());
    expect(inputFor("Twitch")).toHaveValue("some_streamer");

    goTo("/settings/privacy");
    view.rerender(pageTree(PrivacySettingsPage));
    expect(switchFor("Show nemesis")).not.toBeChecked();
  });

  test("a failed load can be retried", async () => {
    login();
    getSettings = () => jsonResponse(500, { error: "boom" });
    renderPage(PrivacySettingsPage);

    const retry = await screen.findByRole("button", { name: "Try again" });
    getSettings = () => jsonResponse(200, makeSettings());
    fireEvent.click(retry);

    expect(await screen.findByRole("switch", { name: switchName("Show nemesis") })).toBeChecked();
  });

  test("asks before leaving with unsaved changes", async () => {
    login();
    renderPage(PrivacySettingsPage);
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
    await screen.findByRole("switch", { name: switchName("Show nemesis") });

    const accountLink = (await screen.findAllByRole("link", { name: "Account" }))[0];
    // No changes, no question
    accountLink.addEventListener("click", (event) => event.preventDefault(), { once: true });
    fireEvent.click(accountLink);
    expect(confirm).not.toHaveBeenCalled();

    fireEvent.click(switchFor("Show nemesis"));
    const notCancelled = fireEvent.click(accountLink);
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/unsaved changes/));
    expect(notCancelled).toBe(false);

    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});

describe("social links section", () => {
  test("shows one field per platform with its prefix", async () => {
    login();
    goTo("/settings/socials");
    getSettings = () => jsonResponse(200, makeSettings({ socials: { twitch: "some_streamer" } }));
    renderPage(SocialsSettingsPage);

    expect(await screen.findByRole("textbox", { name: "Twitch" })).toHaveValue("some_streamer");
    for (const name of ["YouTube", "X", "Reddit", "TikTok", "Instagram", "Bluesky"]) {
      expect(inputFor(name)).toHaveValue("");
    }
    expect(screen.getByText("twitch.tv/")).toBeInTheDocument();
    expect(screen.getByText("bsky.app/profile/")).toBeInTheDocument();
    expect(screen.getByText("Username, shown as text")).toBeInTheDocument();
  });

  test("the profile button opens the profile and is disabled while the field is empty", async () => {
    login();
    goTo("/settings/socials");
    getSettings = () => jsonResponse(200, makeSettings({ socials: { twitch: "some_streamer" } }));
    renderPage(SocialsSettingsPage);

    await screen.findByRole("textbox", { name: "Twitch" });
    const twitchButton = screen.getByTestId("social-open-twitch");
    expect(twitchButton).toHaveAttribute("href", "https://twitch.tv/some_streamer");
    expect(twitchButton).toHaveAttribute("target", "_blank");

    const youtubeButton = screen.getByTestId("social-open-youtube");
    expect(youtubeButton).toHaveAttribute("data-disabled", "true");
    expect(youtubeButton).not.toHaveAttribute("href");

    fireEvent.change(inputFor("YouTube"), { target: { value: "MyChannel" } });
    expect(screen.getByTestId("social-open-youtube")).toHaveAttribute(
      "href",
      "https://youtube.com/@MyChannel",
    );

    // An invalid handle has no profile to open
    fireEvent.change(inputFor("Twitch"), { target: { value: "abc" } });
    expect(screen.getByTestId("social-open-twitch")).not.toHaveAttribute("href");

    // Discord is shown as text, no profile link
    expect(screen.queryByTestId("social-open-discord")).not.toBeInTheDocument();
  });

  test("a pasted profile URL becomes the handle and is saved", async () => {
    login();
    goTo("/settings/socials");
    patchSettings.mockImplementation((body) =>
      jsonResponse(200, makeSettings({ socials: body.socials })),
    );
    renderPage(SocialsSettingsPage);

    const twitch = await screen.findByRole("textbox", { name: "Twitch" });
    fireEvent.change(twitch, { target: { value: "https://www.twitch.tv/some_streamer/" } });
    expect(twitch).toHaveValue("some_streamer");

    fireEvent.change(inputFor("YouTube"), { target: { value: "@MyChannel" } });
    expect(inputFor("YouTube")).toHaveValue("MyChannel");

    fireEvent.click(saveButton());
    expect(await screen.findByText("Settings saved")).toBeInTheDocument();
    expect(patchBodies()).toEqual([
      { socials: { twitch: "some_streamer", youtube: "MyChannel" } },
    ]);
  });

  test("a cleared field is sent as null", async () => {
    login();
    goTo("/settings/socials");
    getSettings = () =>
      jsonResponse(200, makeSettings({ socials: { twitch: "old_name", x: "jack" } }));
    patchSettings.mockImplementation(() =>
      jsonResponse(200, makeSettings({ socials: { x: "jack" } })),
    );
    renderPage(SocialsSettingsPage);

    fireEvent.change(await screen.findByRole("textbox", { name: "Twitch" }), {
      target: { value: "" },
    });
    fireEvent.click(saveButton());

    await screen.findByText("Settings saved");
    expect(patchBodies()).toEqual([{ socials: { twitch: null } }]);
    expect(inputFor("Twitch")).toHaveValue("");
    expect(inputFor("X")).toHaveValue("jack");
  });

  test("an invalid handle is flagged with the platform's rules and can't be saved", async () => {
    login();
    goTo("/settings/socials");
    renderPage(SocialsSettingsPage);

    fireEvent.change(await screen.findByRole("textbox", { name: "Twitch" }), {
      target: { value: "abc" },
    });

    expect(screen.getByText(/4 to 25 characters/)).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  test("backend errors are shown next to the field or on top of the form", async () => {
    login();
    goTo("/settings/socials");
    patchSettings.mockImplementation(() =>
      jsonResponse(400, {
        error: "Invalid settings",
        details: ["socials.twitch is not a valid Twitch handle", 'Unknown private key "x"'],
      }),
    );
    renderPage(SocialsSettingsPage);

    fireEvent.change(await screen.findByRole("textbox", { name: "Twitch" }), {
      target: { value: "some_streamer" },
    });
    fireEvent.click(saveButton());

    expect(
      await screen.findByText("socials.twitch is not a valid Twitch handle"),
    ).toBeInTheDocument();
    const formErrors = screen.getByTestId("settings-form-errors");
    expect(within(formErrors).getByText('Unknown private key "x"')).toBeInTheDocument();
    expect(within(formErrors).queryByText(/socials.twitch/)).not.toBeInTheDocument();
    expect(screen.queryByText("Settings saved")).not.toBeInTheDocument();
  });
});

describe("account section", () => {
  test("shows who is logged in and links to the player card", async () => {
    login();
    goTo("/settings/account");
    renderPage(AccountSettingsPage);

    await waitFor(() =>
      expect(screen.getByTestId("account-alias")).toHaveTextContent("MrTester"),
    );
    expect(screen.getByTestId("account-steam-id")).toHaveTextContent("76561198000000000");
    expect(screen.getByTestId("account-profile-id")).toHaveTextContent("12345");
    expect(screen.getByTestId("account-player-card-link")).toHaveAttribute(
      "href",
      "/players/12345",
    );
    // The whole row is the link: avatar, alias and the "View my player card" text
    const cardLink = screen.getByTestId("account-player-card-link");
    expect(cardLink).toContainElement(screen.getByTestId("account-alias"));
    expect(cardLink).toHaveTextContent("View my player card");
  });

  test("works for a Player that is not indexed yet", async () => {
    login();
    goTo("/settings/account");
    getSettings = () => jsonResponse(404, { code: "PLAYER_NOT_FOUND" });
    renderPage(AccountSettingsPage);

    expect(await screen.findByRole("button", { name: "Log out" })).toBeEnabled();
  });

  test("Log out ends the Session and goes to the homepage", async () => {
    login();
    goTo("/settings/account");
    renderPage(AccountSettingsPage);

    fireEvent.click(await screen.findByRole("button", { name: "Log out" }));

    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith("/"));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({ method: "POST" }),
    );
    // Logging out is not a reason to go to the login
    await act(async () => undefined);
    expect(mockRouter.replace).not.toHaveBeenCalledWith("/login");
    expect(window.sessionStorage.getItem(RETURN_PATH_STORAGE_KEY)).toBeNull();
  });
});

describe("background section", () => {
  const german2 = BACKGROUND_PRESETS.find((preset) => preset.id === "german-2")!;
  const pairOf = (preset: { left: string; right: string }) => ({
    left: preset.left,
    right: preset.right,
  });
  const radio = (name: string | RegExp) =>
    screen.getByRole("radio", { name }) as HTMLInputElement;
  const openBackground = async () => {
    login();
    goTo("/settings/background");
    renderPage(BackgroundSettingsPage);
    return screen.findByTestId("background-form");
  };

  test("is in the settings menu", async () => {
    await openBackground();
    expect(
      screen.getAllByRole("link", { name: /Profile background/ })[0].getAttribute("href"),
    ).toBe("/settings/background");
  });

  test("a missing background (old backend) and null select None, the default", async () => {
    await openBackground();
    expect(radio(/^None/)).toBeChecked();
    expect(saveButton()).toBeDisabled();
  });

  test("has no automatic choice", async () => {
    await openBackground();
    expect(screen.queryByRole("radio", { name: /Automatic/ })).not.toBeInTheDocument();
  });

  test("selects the stored Preset, one card per Preset grouped by faction", async () => {
    getSettings = () => jsonResponse(200, makeSettings({ background: pairOf(german2) }));
    await openBackground();

    expect(radio("Wehrmacht: Luftwaffe and Siege Breaker")).toBeChecked();
    expect(screen.getAllByRole("radio")).toHaveLength(1 + BACKGROUND_PRESETS.length);
    const british = screen.getByTestId("background-faction-british");
    expect(within(british).getAllByRole("radio")).toHaveLength(4);
    expect(screen.queryByTestId("background-option-custom")).not.toBeInTheDocument();
  });

  test("a stored pair that is no Preset shows as Custom and stays selected", async () => {
    const custom = { left: BACKGROUND_PRESETS[0].right, right: BACKGROUND_PRESETS[12].left };
    getSettings = () => jsonResponse(200, makeSettings({ background: custom }));
    await openBackground();

    expect(radio(/^Custom/)).toBeChecked();
    expect(saveButton()).toBeDisabled();

    fireEvent.click(radio(/^None/));
    expect(saveButton()).toBeEnabled();
    // Back to the loaded value, nothing to save
    fireEvent.click(radio(/^Custom/));
    expect(saveButton()).toBeDisabled();
  });

  describe("a save that finishes after leaving and coming back", () => {
    const custom = { left: BACKGROUND_PRESETS[0].right, right: BACKGROUND_PRESETS[12].left };
    const deferSave = () => {
      const answer: { save: (response: Response) => void } = { save: () => undefined };
      patchSettings.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            answer.save = resolve;
          }),
      );
      return answer;
    };
    const saveThenLeaveAndComeBack = async (pick: () => HTMLInputElement) => {
      getSettings = () => jsonResponse(200, makeSettings({ background: custom }));
      jest.spyOn(window, "confirm").mockReturnValue(true);
      login();
      goTo("/settings/background");
      const view = renderPage(BackgroundSettingsPage);
      await screen.findByTestId("background-form");

      fireEvent.click(pick());
      fireEvent.click(saveButton());
      await waitFor(() => expect(patchSettings).toHaveBeenCalled());

      goTo("/settings/socials");
      view.rerender(pageTree(SocialsSettingsPage));
      goTo("/settings/background");
      view.rerender(pageTree(BackgroundSettingsPage));
      await screen.findByTestId("background-form");
    };

    test("an unedited selection follows the saved value", async () => {
      const answer = deferSave();
      await saveThenLeaveAndComeBack(() => radio("Wehrmacht: Luftwaffe and Siege Breaker"));
      // Still the old value until the save finishes
      expect(radio(/^Custom/)).toBeChecked();

      await act(async () => {
        answer.save(jsonResponse(200, makeSettings({ background: pairOf(german2) })));
      });

      expect(await screen.findByText("Settings saved")).toBeInTheDocument();
      expect(radio("Wehrmacht: Luftwaffe and Siege Breaker")).toBeChecked();
      expect(saveButton()).toBeDisabled();
    });

    test("an explicit Custom pick keeps its card and pair when the save clears it", async () => {
      const answer = deferSave();
      await saveThenLeaveAndComeBack(() => radio(/^None/));
      fireEvent.click(radio(/^Custom/));

      await act(async () => {
        answer.save(jsonResponse(200, makeSettings({ background: null })));
      });

      expect(await screen.findByText("Settings saved")).toBeInTheDocument();
      expect(radio(/^Custom/)).toBeChecked();
      expect(saveButton()).toBeEnabled();

      patchSettings.mockImplementation(() =>
        jsonResponse(200, makeSettings({ background: custom })),
      );
      fireEvent.click(saveButton());
      await waitFor(() => expect(patchBodies()).toHaveLength(2));
      expect(patchBodies()[1]).toEqual({ background: custom });
    });
  });

  test("Save sends only the background", async () => {
    patchSettings.mockImplementation((body) =>
      jsonResponse(200, makeSettings({ background: body.background })),
    );
    await openBackground();

    fireEvent.click(radio("Wehrmacht: Luftwaffe and Siege Breaker"));
    fireEvent.click(saveButton());
    expect(await screen.findByText("Settings saved")).toBeInTheDocument();

    expect(patchBodies()).toEqual([{ background: pairOf(german2) }]);
    expect(radio("Wehrmacht: Luftwaffe and Siege Breaker")).toBeChecked();
    expect(saveButton()).toBeDisabled();
  });

  test("turning it off sends null", async () => {
    getSettings = () => jsonResponse(200, makeSettings({ background: pairOf(german2) }));
    patchSettings.mockImplementation(() => jsonResponse(200, makeSettings({ background: null })));
    await openBackground();

    fireEvent.click(radio(/^None/));
    fireEvent.click(saveButton());
    await screen.findByText("Settings saved");
    expect(patchBodies()).toEqual([{ background: null }]);
  });

  test("a 400 shows the error on the form", async () => {
    patchSettings.mockImplementation(() =>
      jsonResponse(400, {
        error: "Invalid settings",
        details: ["background is not an allowed Background"],
      }),
    );
    await openBackground();

    fireEvent.click(radio("Wehrmacht: Luftwaffe and Siege Breaker"));
    fireEvent.click(saveButton());

    const formErrors = await screen.findByTestId("settings-form-errors");
    expect(
      within(formErrors).getByText("background is not an allowed Background"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Settings saved")).not.toBeInTheDocument();
  });

  test("a Player that is not indexed yet sees a notice and disabled cards", async () => {
    getSettings = () => jsonResponse(200, makeSettings({}, false));
    await openBackground();

    expect(screen.getByTestId("settings-not-indexed")).toBeInTheDocument();
    for (const option of screen.getAllByRole("radio")) {
      expect(option).toBeDisabled();
    }
    expect(saveButton()).toBeDisabled();
  });
});
