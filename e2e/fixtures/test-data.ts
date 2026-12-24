import type { Page } from "@playwright/test";
import { getMatchDetailRoute } from "../../src/routes";
import recordedMatch from "./match.json";

/**
 * Shared, pinned test data for the e2e suite.
 *
 * The player / match / map / unit e2e tests need *real* entities - the site renders live data
 * from the COH3 Stats API, so there is no such thing as a "test player". Inventing IDs
 * (`/players/1`, `/matches/1`) produces tests that pass while the page is broken, which is why
 * everything below is pinned to entities that really exist.
 *
 * ---------------------------------------------------------------------------------------------
 * HOW TO REFRESH THIS FILE
 * ---------------------------------------------------------------------------------------------
 * Only needed when a test starts failing because an entity disappeared upstream.
 *
 * TEST_PLAYER
 *   Any profile with a long history and a decent amount of games. Open
 *   https://coh3stats.com/leaderboards, pick a top player, and copy the ID out of the URL.
 *   Prefer a *steam* player - the activity and nemesis tabs are only tracked for Steam.
 *
 * TEST_MATCH
 *   Never expires: it is a recorded API response (`match.json`, players anonymised) served by
 *   `mockTestMatch()`. The API evicts old matches, so a real pinned id breaks after a few months.
 *   Only re-record it when the API response shape changes, and keep the fields below in sync.
 *
 * TEST_MAP / TEST_UNIT
 *   Must exist in `screens/search/maps-search-data.json` / `units-search-data.json` and in
 *   `src/coh3/coh3-data.ts`. Those are shipped with the app, so they only change with a patch.
 */

/** Long-lived, high-activity Steam profile used by the player-page tests. */
export const TEST_PLAYER = {
  profileId: "26631",
  alias: "Thomas",
  /** The page rewrites the URL to `/players/<id>/<cleanAlias>` once it has the player data. */
  cleanAlias: "Thomas",
};

/**
 * A finished 2v2 automatch with 4 players and replays available, recorded in `match.json`.
 * Call `mockTestMatch(page)` before navigating to it. Axis won, allies lost.
 */
export const TEST_MATCH = {
  matchId: String(recordedMatch.match.id),
  profileIds: recordedMatch.match.profile_ids,
  /** Rendered in the page title as `Match Detail - <type> - <mapName>`. */
  mapName: "Lorraine",
  /** `resulttype === 1` (victory). */
  axisAliases: ["Axis One", "Axis Two"],
  /** `resulttype === 0` (defeat). */
  alliesAliases: ["Allied One", "Allied Two"],
};

/** Official 2v2 map, present in the maps search data and in the explorer. */
export const TEST_MAP = {
  mapId: "rural_castle_4p",
  /** As listed in `maps-search-data.json` (the `(4) ` prefix is stripped when searching). */
  searchName: "Aere Perennius",
};

/** Unit that exists for the explorer and in the units search data. */
export const TEST_UNIT = {
  race: "german",
  unitId: "grenadier_ger",
  name: "Grenadier Squad",
};

/** Ids that are guaranteed *not* to resolve - used for the error-path tests. */
export const MISSING = {
  /** Numeric, so it passes the route's zod validation and reaches the API. */
  profileId: "999999999",
  /** Non-numeric - rejected by the route validation with a 400 before any API call. */
  invalidProfileId: "not-a-number",
  /** Well-formed but nonexistent - the API answers 404 and the page shows "No match found". */
  matchId: "999999999999",
  /** The API rejects ids this low with a 400, which surfaces as an error card instead. */
  invalidMatchId: "1",
  mapId: "no_such_map",
  unitId: "no_such_unit",
};

/** The player page tabs, keyed by their `?view=` value. Mirrors the tab list in `screens/players`. */
export const PLAYER_TABS = [
  "standings",
  "standingsDetails",
  "teamsStandings",
  "recentMatches",
  "activity",
  "nemesis",
  "tournaments",
] as const;

export type PlayerTab = (typeof PLAYER_TABS)[number];

/**
 * Build the match detail route. Delegates to the app's own route builder so the tests exercise
 * exactly the URLs the site produces (percent-encoded brackets included) and cannot drift from it.
 */
export const matchRoute = (
  matchId: string = TEST_MATCH.matchId,
  profileIds: Array<number | string> | null = TEST_MATCH.profileIds,
) =>
  profileIds && profileIds.length > 0
    ? getMatchDetailRoute(matchId, profileIds)
    : getMatchDetailRoute(matchId);

/**
 * Serve `TEST_MATCH` from the recorded response. Behaves like the API: the match is only found when
 * the request names at least one of its participants, everything else is a 404.
 */
export const mockTestMatch = (page: Page) =>
  page.route(
    (url) => url.pathname.endsWith(`/sharedAPIGen2Http/matches/${TEST_MATCH.matchId}`),
    (route) => {
      const profileIds: number[] = JSON.parse(
        new URL(route.request().url()).searchParams.get("profileIDs") ?? "[]",
      );
      const found = profileIds.some((id) => TEST_MATCH.profileIds.includes(id));

      return route.fulfill({
        status: found ? 200 : 404,
        contentType: "application/json",
        body: JSON.stringify(found ? recordedMatch : { error: "Match id not found" }),
      });
    },
  );
