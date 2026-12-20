import {
  InternalStandings,
  leaderBoardType,
  leaderBoardTypeArray,
  PlayerActivityResponse,
  PlayerDetailedStatsResponse,
  PlayerNemesisResponse,
  PlayerProfileResponse,
  ProcessedActivityByDate,
  ProcessedPlayerActivity,
  ProcessedPlayerProfile,
  raceType,
  raceTypeArray,
  WinLossPairType,
} from "../coh3/coh3-types";
import type { InitialTabData } from "./use-player-tab-data";

/**
 * Turns the player card stats endpoints (`/players/:id/profile`, `/stats/activity`) into what
 * the charts render.
 */

export const processActivityByDate = (
  activityByDate: Record<string, WinLossPairType> | null | undefined,
): ProcessedActivityByDate =>
  Object.entries(activityByDate || {}).map(([day, value]) => ({
    day,
    value: value.w - value.l,
    wins: value.w,
    losses: value.l,
  }));

/** `null` when the Player made the activity private */
export const processPlayerActivity = (
  response: PlayerActivityResponse,
): ProcessedPlayerActivity | null => {
  if (response.hidden) return null;

  return {
    activityByDate: processActivityByDate(response.activityByDate),
    activityByHour: Object.entries(response.activityByHour || {}).map(([hour, value]) => ({
      hour,
      value: value.w + value.l,
      wins: value.w,
      losses: value.l,
    })),
    // The backend sends the week days in order, Monday first
    activityByWeekDay: Object.entries(response.activityByWeekDay || {}).map(([day, value]) => ({
      day,
      value: value.w + value.l,
      wins: value.w,
      losses: value.l,
    })),
  };
};

export const processPlayerProfile = ({
  playerProfile,
  playerSettings,
  standingsSummary,
}: PlayerProfileResponse): ProcessedPlayerProfile => ({
  settings: playerSettings,
  aliasHistory: (playerProfile.alias_history || []).map((data) => ({
    alias: data.alias,
    updatedAt: data.updatedAt._seconds,
  })),
  standingsSummary: {
    activityByDate:
      standingsSummary.activityByDate === null
        ? null
        : processActivityByDate(standingsSummary.activityByDate),
    nemesis: standingsSummary.nemesis,
    statGroups: standingsSummary.statGroups,
  },
});

/**
 * Drops the last match time from the Relic standings, for Players who made it private. Every
 * place that shows it (summary, standings tables) reads it from here.
 */
export const hideLastMatchDates = (standings: InternalStandings): InternalStandings => {
  const result = {} as InternalStandings;

  for (const faction of raceTypeArray) {
    result[faction] = {} as InternalStandings[raceType];
    for (const mode of leaderBoardTypeArray) {
      const stat = standings[faction]?.[mode] ?? null;
      result[faction][mode] = stat ? { ...stat, lastmatchdate: 0 } : null;
    }
  }

  return result;
};

/** Keys for {@link usePlayerTabData}, shared by the SSR page and the tabs */
export const playerTabKeys = {
  detailed: (profileID: string, mode: leaderBoardType, faction: raceType) =>
    `detailed-${profileID}-${mode}-${faction}`,
  activity: (profileID: string) => `activity-${profileID}`,
  nemesis: (profileID: string) => `nemesis-${profileID}`,
};

/** Tab data the server rendered for a deep link (`?view=`), at most one of them is set */
export interface PlayerTabsInitialData {
  detailed?: InitialTabData<PlayerDetailedStatsResponse> | null;
  activity?: InitialTabData<PlayerActivityResponse> | null;
  nemesis?: InitialTabData<PlayerNemesisResponse> | null;
}

/** The faction + game type of the Detailed stats tab from the URL (`?faction=&type=`) */
export const getDetailedStatsSelection = (query: {
  faction?: string | string[];
  type?: string | string[];
}): { faction: raceType; mode: leaderBoardType } => {
  const faction = query.faction as raceType;
  const mode = query.type as leaderBoardType;

  return {
    faction: raceTypeArray.includes(faction) ? faction : "german",
    mode: leaderBoardTypeArray.includes(mode) ? mode : "1v1",
  };
};
