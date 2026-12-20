import {
  BACKGROUND_PRESETS,
  findBackgroundPreset,
  getBackgroundImageUrl,
  getBackgroundPresetLabel,
  getBackgroundThumbnailUrl,
  isSameBackgroundSetting,
  toBackgroundSetting,
} from "../../../src/players/player-backgrounds";
import { raceType } from "../../../src/coh3/coh3-types";

const FACTIONS: raceType[] = ["german", "dak", "american", "british"];

const PATH_PATTERN =
  /^\/export\/images\/battlegroups\/(german|afrika_corps|american|british)\/[a-z_]+_(ger|ak|us|uk)_large\.webp$/;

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

  test("each faction has 4 Presets", () => {
    for (const faction of FACTIONS) {
      expect(BACKGROUND_PRESETS.filter((preset) => preset.faction === faction)).toHaveLength(4);
    }
  });

  test("a Preset has a readable name", () => {
    expect(getBackgroundPresetLabel(BACKGROUND_PRESETS[0])).toBe(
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
  test("missing or malformed is off", () => {
    for (const value of [undefined, null, "automatic", "none", 1, { left: "a" }]) {
      expect(toBackgroundSetting(value)).toBeNull();
    }
  });

  test("keeps a pair, without extra keys", () => {
    expect(toBackgroundSetting({ left: "a", right: "b", extra: 1 })).toEqual({
      left: "a",
      right: "b",
    });
  });
});

describe("isSameBackgroundSetting", () => {
  test("compares pairs by value", () => {
    expect(isSameBackgroundSetting(null, null)).toBe(true);
    expect(isSameBackgroundSetting({ left: "a", right: "b" }, { left: "a", right: "b" })).toBe(
      true,
    );
    expect(isSameBackgroundSetting({ left: "a", right: "b" }, { left: "b", right: "a" })).toBe(
      false,
    );
    expect(isSameBackgroundSetting({ left: "a", right: "b" }, null)).toBe(false);
  });
});
