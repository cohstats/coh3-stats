import {
  BACKGROUND_PRESETS,
  findBackgroundPreset,
  getBackgroundImageUrl,
  getBackgroundPresetLabel,
  getBackgroundThumbnailUrl,
  getDefaultBackgroundPreset,
  getMostPlayedRace,
  isSameBackgroundSetting,
  resolvePlayerCardBackground,
  toBackgroundSetting,
} from "../../../src/players/player-backgrounds";
import { InternalStandings, raceType } from "../../../src/coh3/coh3-types";

const FACTIONS: raceType[] = ["german", "dak", "american", "british"];

const PATH_PATTERN =
  /^\/export\/images\/battlegroups\/(german|afrika_corps|american|british)\/[a-z_]+_(ger|ak|us|uk)_large\.webp$/;

/** Standings with the given games (wins + losses) per faction, spread over the modes */
const standingsWith = (games: Partial<Record<raceType, number>>): InternalStandings =>
  FACTIONS.reduce((acc, faction) => {
    const total = games[faction] ?? 0;
    acc[faction] = {
      "1v1": total ? ({ wins: Math.ceil(total / 2), losses: 0 } as any) : null,
      "2v2": total ? ({ wins: 0, losses: Math.floor(total / 2) } as any) : null,
      "3v3": null,
      "4v4": null,
    };
    return acc;
  }, {} as InternalStandings);

describe("BACKGROUND_PRESETS", () => {
  test("every path follows the battlegroup art pattern", () => {
    for (const preset of BACKGROUND_PRESETS) {
      expect(preset.left).toMatch(PATH_PATTERN);
      expect(preset.right).toMatch(PATH_PATTERN);
    }
  });

  test("ids are unique", () => {
    const ids = BACKGROUND_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("each faction has 4 Presets and exactly one default, its first", () => {
    for (const faction of FACTIONS) {
      const presets = BACKGROUND_PRESETS.filter((preset) => preset.faction === faction);
      expect(presets).toHaveLength(4);
      expect(getDefaultBackgroundPreset(faction)).toBe(presets[0]);
    }
    expect(getDefaultBackgroundPreset("german").id).toBe("german-1");
    expect(getDefaultBackgroundPreset("british").id).toBe("british-1");
  });

  test("a Preset has a readable name", () => {
    expect(getBackgroundPresetLabel(getDefaultBackgroundPreset("german"))).toBe(
      "Wehrmacht: Breakthrough and Terror",
    );
  });
});

describe("image URLs", () => {
  const path = "/export/images/battlegroups/german/terror_ger_large.webp";

  test("prefix the CDN", () => {
    expect(getBackgroundImageUrl(path)).toBe(
      "https://cdn.coh3stats.com/export/images/battlegroups/german/terror_ger_large.webp",
    );
  });

  test("the thumbnail is the medium version", () => {
    expect(getBackgroundThumbnailUrl(path)).toBe(
      "https://cdn.coh3stats.com/export/images/battlegroups/german/terror_ger_medium.webp",
    );
  });
});

describe("findBackgroundPreset", () => {
  test("finds the Preset of a stored pair", () => {
    const preset = BACKGROUND_PRESETS[5];
    expect(findBackgroundPreset({ left: preset.left, right: preset.right })).toBe(preset);
  });

  test("a flipped or mixed pair is no Preset", () => {
    const preset = BACKGROUND_PRESETS[0];
    expect(findBackgroundPreset({ left: preset.right, right: preset.left })).toBeUndefined();
  });
});

describe("toBackgroundSetting", () => {
  test("missing or malformed is Automatic", () => {
    for (const value of [undefined, null, "auto", 1, { left: "a" }]) {
      expect(toBackgroundSetting(value)).toBeNull();
    }
  });

  test("keeps none and a pair, without extra keys", () => {
    expect(toBackgroundSetting("none")).toBe("none");
    expect(toBackgroundSetting({ left: "a", right: "b", extra: 1 })).toEqual({
      left: "a",
      right: "b",
    });
  });
});

describe("isSameBackgroundSetting", () => {
  test("compares pairs by value", () => {
    expect(isSameBackgroundSetting(null, null)).toBe(true);
    expect(isSameBackgroundSetting("none", "none")).toBe(true);
    expect(isSameBackgroundSetting(null, "none")).toBe(false);
    expect(isSameBackgroundSetting({ left: "a", right: "b" }, { left: "a", right: "b" })).toBe(
      true,
    );
    expect(isSameBackgroundSetting({ left: "a", right: "b" }, { left: "b", right: "a" })).toBe(
      false,
    );
    expect(isSameBackgroundSetting({ left: "a", right: "b" }, null)).toBe(false);
  });
});

describe("getMostPlayedRace", () => {
  test("picks the faction with the most wins + losses over all modes", () => {
    expect(getMostPlayedRace(standingsWith({ german: 10, british: 30, dak: 29 }))).toBe(
      "british",
    );
  });

  test("is null without games", () => {
    expect(getMostPlayedRace(standingsWith({}))).toBeNull();
    expect(getMostPlayedRace(undefined)).toBeNull();
  });
});

describe("resolvePlayerCardBackground", () => {
  const standings = standingsWith({ dak: 12, american: 3 });
  const dakDefault = getDefaultBackgroundPreset("dak");
  const pair = { left: BACKGROUND_PRESETS[1].left, right: BACKGROUND_PRESETS[1].right };

  test("a stored pair is shown as it is", () => {
    expect(resolvePlayerCardBackground(pair, standings)).toEqual(pair);
  });

  test("none shows nothing", () => {
    expect(resolvePlayerCardBackground("none", standings)).toBeNull();
  });

  test("Automatic or a missing profile shows the default of the most played faction", () => {
    const expected = { left: dakDefault.left, right: dakDefault.right };
    expect(resolvePlayerCardBackground(null, standings)).toEqual(expected);
    expect(resolvePlayerCardBackground(undefined, standings)).toEqual(expected);
  });

  test("Automatic without any games shows nothing", () => {
    expect(resolvePlayerCardBackground(null, standingsWith({}))).toBeNull();
  });
});
