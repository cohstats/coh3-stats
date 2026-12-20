/**
 * The logged-in User's Player settings on the backend. Both calls go through `authFetch`
 * (Bearer token, refresh, retry) to the shared API behind the cache proxy, which answers
 * `private, no-store`. The Profile ID comes from the token.
 *
 * `AuthRequiredError` from `authFetch` is passed through: the auth state is already reset and the
 * settings guard sends the user to the login.
 */
import config from "../../config";
import { authFetch } from "../auth/authFetch";
import { OwnPlayerSettingsResponse, PlayerSettingsUpdate } from "../players/player-settings";
import { PlayerProfileResponse } from "../coh3/coh3-types";

export const getOwnPlayerSettingsUrl = (): string =>
  `${config.BASE_CLOUD_FUNCTIONS_PROXY_URL}/sharedAPIGen2Http/players/me/settings`;

const readJson = async (response: Response): Promise<any> => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

/** Only the backend's own answer, a 404 of the proxy (e.g. an HTML page) is a failure */
const isPlayerNotFound = (status: number, data: any) =>
  status === 404 && data?.code === "PLAYER_NOT_FOUND";

/**
 * `notFound` stands for a Player that is not indexed yet (same as `canEdit: false`).
 * Throws on other failures.
 */
export type LoadSettingsResult =
  { kind: "ok"; data: OwnPlayerSettingsResponse } | { kind: "notFound" };

export const fetchOwnPlayerSettings = async (): Promise<LoadSettingsResult> => {
  const response = await authFetch(getOwnPlayerSettingsUrl(), {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  const data = await readJson(response);

  if (response.ok && data?.settings) return { kind: "ok", data };
  if (isPlayerNotFound(response.status, data)) return { kind: "notFound" };

  throw new Error(`Loading the settings failed with status ${response.status}`);
};

export type SaveSettingsResult =
  | { kind: "ok"; data: OwnPlayerSettingsResponse }
  | { kind: "notFound" }
  | { kind: "invalid"; error?: string; details: string[] }
  | { kind: "failed"; status: number };

/** Network errors and `AuthRequiredError` are thrown, everything else is a result. */
export const patchOwnPlayerSettings = async (
  update: PlayerSettingsUpdate,
): Promise<SaveSettingsResult> => {
  const response = await authFetch(getOwnPlayerSettingsUrl(), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(update),
    cache: "no-store",
  });
  const data = await readJson(response);

  if (response.ok && data?.settings) return { kind: "ok", data };
  if (isPlayerNotFound(response.status, data)) return { kind: "notFound" };
  if (response.status === 400) {
    return {
      kind: "invalid",
      error: typeof data?.error === "string" ? data.error : undefined,
      details: Array.isArray(data?.details) ? data.details : [],
    };
  }

  return { kind: "failed", status: response.status };
};

export const getOwnPlayerProfileUrl = (): string =>
  `${config.BASE_CLOUD_FUNCTIONS_PROXY_URL}/sharedAPIGen2Http/players/me/profile`;

/**
 * The logged-in User's own player card (same data as the public `/players/:id/profile`), never
 * cached, so a change saved in the settings shows on their card right away. `null` on any
 * failure: the card keeps the public profile it already has.
 */
export const fetchOwnPlayerProfile = async (): Promise<PlayerProfileResponse | null> => {
  try {
    const response = await authFetch(getOwnPlayerProfileUrl(), {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data: PlayerProfileResponse | null = await readJson(response);
    return data?.playerProfile && data?.playerSettings ? data : null;
  } catch {
    return null;
  }
};

/**
 * The Player alias from the public, cached player profile endpoint (no auth). `null` when it
 * can't be loaded.
 */
export const fetchPlayerAlias = async (profileID: string): Promise<string | null> => {
  try {
    const response = await fetch(
      encodeURI(
        `${config.BASE_CLOUD_FUNCTIONS_PROXY_URL}/sharedAPIGen2Http/players/${profileID}/profile`,
      ),
    );
    if (!response.ok) return null;
    const data: Partial<PlayerProfileResponse> | null = await readJson(response);
    const alias = data?.playerProfile?.alias;
    return typeof alias === "string" && alias ? alias : null;
  } catch {
    return null;
  }
};

/** Steam avatar (medium, 64px) from the hash in the Access Token */
export const getSteamAvatarUrl = (avatarHash: string | null | undefined): string | undefined =>
  avatarHash ? `https://avatars.steamstatic.com/${avatarHash}_medium.jpg` : undefined;
