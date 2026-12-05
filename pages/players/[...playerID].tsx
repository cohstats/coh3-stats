import { processPlayerInfoAPIResponse } from "../../src/players/standings";
import {
  getPlayerActivityStats,
  getPlayerDetailedStats,
  getPlayerNemesisStats,
  getPlayerProfileOrNull,
} from "../../src/apis/coh3stats-api";
import { GetServerSideProps } from "next";

import PlayerCard from "../../screens/players";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { z } from "zod";
import { getPlayerStatsFromRelic } from "../../src/coh3/coh3-players";
import { getLadderTournamentPlayerData } from "../../src/apis/ladder-tournament-api";
import { getIroncladPlayerData } from "../../src/apis/ironclad-tournament-api";
import type { PlayerTournamentsData } from "../../src/players/tournaments";
import {
  getDetailedStatsSelection,
  hideLastMatchDates,
  playerTabKeys,
  PlayerTabsInitialData,
  processPlayerProfile,
} from "../../src/players/player-stats";
import type { InitialTabData } from "../../src/players/use-player-tab-data";

// Validation schema for player ID
const PlayerIDSchema = z
  .string()
  .min(1, "Player ID cannot be empty")
  .regex(/^\d+$/, "Player ID must be a valid number");

/**
 * Never throws - a failed tab request just leaves the tab to load its data in the browser.
 */
const loadInitialTabData = async <T,>(
  key: string,
  fetcher: () => Promise<T | null>,
): Promise<InitialTabData<T> | null> => {
  try {
    return { key, data: await fetcher() };
  } catch (e) {
    console.error(`SSR Players - failed to load tab data ${key}`, e);
    return null;
  }
};

/**
 * The data of the tab the visitor lands on, so deep links (`?view=`) render with data right
 * away. Switching tabs later is a shallow navigation, the tabs load their own data then.
 */
const loadInitialTabsData = async (
  playerID: string,
  view: string | undefined,
  query: { faction?: string | string[]; type?: string | string[] },
  xff: string,
): Promise<PlayerTabsInitialData> => {
  if (view === "standingsDetails") {
    const { mode, faction } = getDetailedStatsSelection(query);
    return {
      detailed: await loadInitialTabData(playerTabKeys.detailed(playerID, mode, faction), () =>
        getPlayerDetailedStats(playerID, mode, faction, xff),
      ),
    };
  }
  if (view === "activity") {
    return {
      activity: await loadInitialTabData(playerTabKeys.activity(playerID), () =>
        getPlayerActivityStats(playerID, xff),
      ),
    };
  }
  if (view === "nemesis") {
    return {
      nemesis: await loadInitialTabData(playerTabKeys.nemesis(playerID), () =>
        getPlayerNemesisStats(playerID, xff),
      ),
    };
  }
  return {};
};

export const getServerSideProps: GetServerSideProps<any, { playerID: string }> = async ({
  params: paramsPromise,
  query,
  req,
  res,
  locale = "en",
}) => {
  const params = await paramsPromise;
  // Validate player ID (first param)
  const playerIDParam = params?.playerID?.[0];
  const playerIDValidation = PlayerIDSchema.safeParse(playerIDParam);
  if (!playerIDValidation.success) {
    console.warn(`SSR Players - Invalid player ID: ${playerIDParam}`);
    res.statusCode = 400;
    return {
      props: {
        error: "Invalid player ID",
        playerID: null,
        playerDataAPI: null,
        playerProfile: null,
        initialTabsData: {},
        tournamentData: null,
        ...(await serverSideTranslations(locale, ["common", "players"])),
      },
    };
  }

  const playerID = playerIDValidation.data;
  const view = typeof query.view === "string" ? query.view : undefined;
  const xff = `${req.headers["x-forwarded-for"]}`;

  // Tournament data are loaded only for the tournaments tab (the tab switch to it is not shallow)
  const viewTournaments = view === "tournaments";

  console.log(`SSR - /players/${playerID}, view: ${view}, locale: ${locale}`);

  let playerData = null;
  let playerProfile = null;
  let initialTabsData: PlayerTabsInitialData = {};
  let error = null;
  let tournamentData: PlayerTournamentsData | null = null;

  try {
    const PromisePlayerCardData = getPlayerStatsFromRelic(playerID);
    // Never throws, null when it fails
    const PromisePlayerProfile = getPlayerProfileOrNull(playerID, xff);
    // Never throws
    const PromiseInitialTabsData = loadInitialTabsData(playerID, view, query, xff);
    // Never throws, failed parts are returned as null
    const PromiseTournamentData: Promise<PlayerTournamentsData | null> = viewTournaments
      ? Promise.all([
          getLadderTournamentPlayerData(playerID),
          getIroncladPlayerData(playerID),
        ]).then(([ladder, ironclad]) => ({ ladder, ironclad }))
      : Promise.resolve(null);

    const [playerAPIData, playerProfileData, playerInitialTabsData, playerTournamentData] =
      await Promise.all([
        PromisePlayerCardData,
        PromisePlayerProfile,
        PromiseInitialTabsData,
        PromiseTournamentData,
      ]);

    tournamentData = playerTournamentData;
    initialTabsData = playerInitialTabsData;
    playerProfile = playerProfileData ? processPlayerProfile(playerProfileData) : null;
    playerData = playerAPIData
      ? processPlayerInfoAPIResponse(playerAPIData, playerProfileData?.playerProfile)
      : null;

    // The Player hid their last match time - drop it before it reaches the page. When the
    // profile could not be loaded the setting is unknown, so it is hidden as well.
    if (playerData && (!playerProfile || playerProfile.settings.private.lastMatchTime)) {
      playerData.standings = hideLastMatchDates(playerData.standings);
    }

    res.setHeader("Cache-Control", "public, max-age=15, s-maxage=30, stale-while-revalidate=60");
    res.setHeader("x-robots-tag", "nofollow");
  } catch (e: any) {
    console.error(`Failed getting data for player id ${playerID}`);
    console.error(e);
    error = e.message;
  }

  return {
    props: {
      playerID,
      playerDataAPI: playerData,
      error,
      playerProfile,
      initialTabsData,
      tournamentData,
      ...(await serverSideTranslations(locale, ["common", "players"])),
    }, // will be passed to the page component as props
  };
};

export default PlayerCard;
