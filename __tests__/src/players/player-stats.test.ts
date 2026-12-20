import {
  getDetailedStatsSelection,
  hideLastMatchDates,
  processPlayerActivity,
  processPlayerProfile,
} from "../../../src/players/player-stats";
import { InternalStandings, PlayerProfileResponse } from "../../../src/coh3/coh3-types";

const settings = (privateOverrides: Record<string, boolean> = {}) => ({
  private: {
    activity: false,
    nemesis: false,
    detailedStats: false,
    teamStandings: false,
    customMatches: false,
    lastMatchTime: false,
    ...privateOverrides,
  },
  socials: {},
});

const profileResponse = (
  overrides: Partial<PlayerProfileResponse> = {},
): PlayerProfileResponse => ({
  playerProfile: {
    profile_id: 1,
    alias: "a",
    country: "cz",
    level: 1,
    steam_id: "7656",
    steam_avatar: null,
    updatedAt: 0,
    alias_history: [{ alias: "old", updatedAt: { _seconds: 100, _nanoseconds: 0 } }],
  },
  playerSettings: settings(),
  standingsSummary: {
    activityByDate: { "2026-12-01": { w: 3, l: 1 } },
    nemesis: [{ profile_id: "2", alias: "b", w: 1, l: 2 }],
    statGroups: null,
  },
  ...overrides,
});

describe("processPlayerProfile", () => {
  it("prepares the alias history and the activity calendar", () => {
    const profile = processPlayerProfile(profileResponse());

    expect(profile.aliasHistory).toEqual([{ alias: "old", updatedAt: 100 }]);
    expect(profile.standingsSummary.activityByDate).toEqual([
      { day: "2026-12-01", value: 2, wins: 3, losses: 1 },
    ]);
    expect(profile.standingsSummary.nemesis).toHaveLength(1);
  });

  it("keeps private sections as null", () => {
    const profile = processPlayerProfile(
      profileResponse({
        playerSettings: settings({ activity: true }),
        standingsSummary: { activityByDate: null, nemesis: null, statGroups: null },
      }),
    );

    expect(profile.settings.private.activity).toBe(true);
    expect(profile.standingsSummary.activityByDate).toBeNull();
    expect(profile.standingsSummary.nemesis).toBeNull();
  });
});

describe("processPlayerActivity", () => {
  it("prepares the three activity charts", () => {
    const activity = processPlayerActivity({
      hidden: false,
      activityByDate: { "2026-12-01": { w: 1, l: 3 } },
      activityByHour: { "5": { w: 1, l: 1 } },
      activityByWeekDay: { Mo: { w: 2, l: 0 }, Tu: { w: 0, l: 1 } },
    });

    expect(activity).toEqual({
      activityByDate: [{ day: "2026-12-01", value: -2, wins: 1, losses: 3 }],
      activityByHour: [{ hour: "5", value: 2, wins: 1, losses: 1 }],
      activityByWeekDay: [
        { day: "Mo", value: 2, wins: 2, losses: 0 },
        { day: "Tu", value: 1, wins: 0, losses: 1 },
      ],
    });
  });

  it("returns null when private", () => {
    expect(
      processPlayerActivity({
        hidden: true,
        activityByDate: null,
        activityByHour: null,
        activityByWeekDay: null,
      }),
    ).toBeNull();
  });
});

describe("hideLastMatchDates", () => {
  it("drops the last match time and keeps everything else", () => {
    const stat = { wins: 5, losses: 2, lastmatchdate: 1700000000 };
    const standings = {
      german: { "1v1": stat, "2v2": null, "3v3": null, "4v4": null },
      american: { "1v1": null, "2v2": null, "3v3": null, "4v4": null },
      dak: { "1v1": null, "2v2": null, "3v3": null, "4v4": null },
      british: { "1v1": null, "2v2": null, "3v3": null, "4v4": null },
    } as unknown as InternalStandings;

    const hidden = hideLastMatchDates(standings);

    expect(hidden.german["1v1"]).toEqual({ wins: 5, losses: 2, lastmatchdate: 0 });
    expect(hidden.german["2v2"]).toBeNull();
    // The input is not touched
    expect(stat.lastmatchdate).toBe(1700000000);
  });
});

describe("getDetailedStatsSelection", () => {
  it("reads the faction and game type from the URL", () => {
    expect(getDetailedStatsSelection({ faction: "dak", type: "3v3" })).toEqual({
      faction: "dak",
      mode: "3v3",
    });
  });

  it("falls back to german 1v1 for missing or unknown values", () => {
    expect(getDetailedStatsSelection({})).toEqual({ faction: "german", mode: "1v1" });
    expect(getDetailedStatsSelection({ faction: "soviet", type: "5v5" })).toEqual({
      faction: "german",
      mode: "1v1",
    });
  });
});
