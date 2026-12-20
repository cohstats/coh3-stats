import { isUndefined } from "lodash";
import { leaderBoardType, platformType, raceType } from "./coh3/coh3-types";

export const getLeaderBoardRoute = (
  race?: raceType,
  type?: leaderBoardType,
  start?: number,
  platform: platformType = "steam",
) => {
  const searchParams = new URLSearchParams(
    Object.assign(
      {},
      !isUndefined(race) && { race },
      !isUndefined(type) && { type },
      !isUndefined(start) && { start },
      platform !== "steam" && { platform },
    ) as any,
  );
  let searchParamString = searchParams.toString();
  if (searchParamString.length > 0) {
    searchParamString = "?" + searchParamString;
  }
  return encodeURI(`/leaderboards${searchParamString}`);
};

export const getLeaderBoardStatsRoute = () => {
  return encodeURI(`/stats/leaderboards`);
};

export const getGlobalAchievementsStatsRoute = () => {
  return encodeURI(`/stats/achievements`);
};

export const getPlayersStatsRoute = () => {
  return encodeURI(`/stats/players`);
};

export const getGameStatsRoute = () => {
  return encodeURI(`/stats/games`);
};

/** Game modes the map stats are tracked for. */
export type mapStatsModeType = "1v1" | "2v2" | "3v3" | "4v4";

/**
 * @param mode Pre-selects the game type on the page.
 * @param map Pre-selects the map in the "Select Map" section, it's the map id, eg. `bologna_2p`.
 */
export const getMapsStatsRoute = ({
  mode,
  map,
}: { mode?: mapStatsModeType; map?: string } = {}) => {
  const searchParams = new URLSearchParams(
    Object.assign({}, !isUndefined(mode) && { mode }, !isUndefined(map) && { map }) as any,
  );

  let searchParamString = searchParams.toString();
  if (searchParamString.length > 0) {
    searchParamString = "?" + searchParamString;
  }

  return encodeURI(`/stats/maps${searchParamString}`);
};

export const getExplorerRoute = () => {
  return encodeURI(`/explorer`);
};

export const getExplorerFactionRoute = (race: raceType) => {
  return encodeURI(`/explorer/races/${race}`);
};

export const getExplorerFactionUnitsRoute = (race: raceType) => {
  return encodeURI(`/explorer/races/${race}/units`);
};

export const getChallengesRoute = () => {
  return encodeURI(`/explorer/challenges`);
};

export const getWeaponsRoute = () => {
  return encodeURI(`/explorer/weapons`);
};

export const getExplorerMapsRoute = () => {
  return encodeURI(`/explorer/maps`);
};

export const getExplorerMapsTableRoute = () => {
  return encodeURI(`/explorer/maps-table`);
};

export const getExplorerMapRoute = (mapId: string) => {
  return encodeURI(`/explorer/maps/${mapId}`);
};

/** Final Stand DLC overview - links to perks, units and tech of all factions. */
export const getExplorerFsRoute = () => {
  return encodeURI(`/explorer/fs`);
};

/** Final Stand perk tree of a faction. */
export const getExplorerFsPerksRoute = (race: raceType) => {
  return encodeURI(`/explorer/fs/races/${race}/perks`);
};

/** Final Stand-only unit list of a faction. */
export const getExplorerFsUnitsRoute = (race: raceType) => {
  return encodeURI(`/explorer/fs/races/${race}/units`);
};

/** Final Stand technology draft of a faction. */
export const getExplorerFsTechRoute = (race: raceType) => {
  return encodeURI(`/explorer/fs/races/${race}/tech`);
};

/**
 * @param race Notice the stupid afrika_korps and british_africa, they even have typos in the name. Relic :facepalm:
 * @param unitId
 */
export const getExplorerUnitRoute = (
  race: raceType | "afrika_korps" | "british_africa",
  unitId: string,
) => {
  // This is protection for some data generated differently
  if (race === "afrika_korps") {
    race = "dak";
  } else {
    if (race === "british_africa") {
      race = "british";
    }
  }

  return encodeURI(`/explorer/races/${race}/units/${unitId}`);
};

/** Optionally preselects the units (squad ids) and the left unit's patch. */
export const getDPSCalculatorRoute = (unit1?: string, unit2?: string, patch1?: string) => {
  const params = new URLSearchParams();
  if (unit1) params.set("unit1", unit1);
  if (unit2) params.set("unit2", unit2);
  if (unit1 && patch1) params.set("patch1", patch1);
  const query = params.toString();
  return encodeURI(`/explorer/dps`) + (query ? `?${query}` : "");
};

export const getDPSCompareRoute = () => {
  return encodeURI(`/explorer/dps-compare`);
};

export const getUnitBrowserRoute = () => {
  return encodeURI(`/explorer/unit-browser`);
};

export const getDesktopAppRoute = () => {
  return encodeURI(`/desktop-app`);
};

export const getTournamentsRoute = () => {
  return encodeURI(`/tournaments`);
};

/**
 * @param seasonId Ladder Tournament season, the league page shows the latest season when not set
 */
export const getLadderTournamentRoute = (seasonId?: number | string) => {
  return seasonId === undefined
    ? encodeURI(`/tournaments/ladder-tournament`)
    : encodeURI(`/tournaments/ladder-tournament/season/${seasonId}`);
};

export const getIroncladTournamentsRoute = () => {
  return encodeURI(`/tournaments/ironclad`);
};

/**
 * @param slug IronClad tournament slug, eg "hold-the-line"
 * @param division Division key, eg "pro" - the page opens the default division when not set
 */
export const getIroncladTournamentRoute = (slug: string, division?: string) => {
  const path = `/tournaments/ironclad/${encodeURIComponent(slug)}`;
  return division ? `${path}?division=${encodeURIComponent(division)}` : path;
};

export const getAboutRoute = (section?: string) => {
  if (section) {
    return encodeURI(`/about#${section}`);
  }

  return encodeURI(`/about`);
};

export const getPlayerCardRoute = (playerId: string | number) => {
  return encodeURI(`/players/${playerId}`);
};

export type SettingsSection = "account" | "privacy" | "socials" | "background";

/** /settings or /settings/<section>, always the logged-in User's own settings */
export const getSettingsRoute = (section?: SettingsSection) => {
  return section ? `/settings/${section}` : "/settings";
};

export const getPlayerCardTournamentsRoute = (playerId: string | number) => {
  return encodeURI(`/players/${playerId}?view=tournaments`);
};

export const getSearchRoute = (searchQuery: string) => {
  return encodeURI(`/search?q=${searchQuery}`);
};

export const getOpenDataRoute = () => {
  return encodeURI(`/other/open-data`);
};

export const getPlayerExportRoute = () => {
  return encodeURI(`/other/player-export`);
};

export const getRelicApiRoute = () => {
  return encodeURI(`/other/relic-api`);
};

export const getNewsRoute = (articleId?: string) => {
  if (articleId) {
    return `/news/${encodeURIComponent(articleId)}`;
  }
  return encodeURI(`/news`);
};

export const getLiveGamesRoute = () => {
  return encodeURI(`/live-games?type=4v4`);
};

export const getMatchDetailRoute = (
  matchId: string | number,
  profileIDs?: Array<string | number>,
) => {
  if (profileIDs && profileIDs.length > 0) {
    return encodeURI(`/matches/${matchId}?profileIDs=${JSON.stringify(profileIDs)}`);
  }

  return encodeURI(`/matches/${matchId}`);
};

export const getTeamLeaderboardsRoute = (
  side?: "axis" | "allies",
  type?: leaderBoardType,
  orderBy?: "elo" | "total",
) => {
  const searchParams = new URLSearchParams(
    Object.assign(
      {},
      !isUndefined(side) && { side },
      !isUndefined(type) && { type },
      !isUndefined(orderBy) && { orderBy },
    ) as any,
  );
  let searchParamString = searchParams.toString();
  if (searchParamString.length > 0) {
    searchParamString = "?" + searchParamString;
  }
  return encodeURI(`/leaderboards-teams${searchParamString}`);
};

export const getTeamDetailsRoute = (profileId: string | number, teamId: string | number) => {
  return encodeURI(`/players/${profileId}?view=teamDetails&team=${teamId}`);
};

export const getPrivacyPolicyRoute = () => {
  return encodeURI(`/legal/privacy`);
};

export const getTermsOfUseRoute = () => {
  return encodeURI(`/legal/terms`);
};

/** /wiki, /wiki/<category> or /wiki/<category>/<article> */
export const getWikiRoute = (category?: string, articleSlug?: string) => {
  if (category && articleSlug) {
    return `/wiki/${encodeURIComponent(category)}/${encodeURIComponent(articleSlug)}`;
  }
  if (category) return `/wiki/${encodeURIComponent(category)}`;
  return "/wiki";
};
