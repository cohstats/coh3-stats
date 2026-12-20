/** @jest-environment node */

import config from "../../../config";
import fixture from "../../test-assets/formation-fixtures.json";
import { getDpsData, getDpsMappings } from "../../../src/unitStats/dpsData.server";
import { fetchJsonWithLogging } from "../../../src/unitStats/fetch-mappings-withLogs";

jest.mock("../../../src/unitStats/fetch-mappings-withLogs", () => ({
  fetchJsonWithLogging: jest.fn(),
}));
const fetchJson = jest.mocked(fetchJsonWithLogging);
const oldPatches = Object.keys(config.patches).filter((patch) => patch !== config.latestPatch);
const english = { accuracy: "+15% main gun accuracy" };
const squads = {
  races: {
    american: {
      vehicles: {
        sherman_fixture: {
          extensions: [
            {
              squadexts: {
                template_reference: { value: "sbpextensions\\squad_veterancy_ext" },
                race_list: [
                  {
                    race_data: {
                      info: {
                        veterancy_rank_info: [
                          {
                            veterancy_rank: {
                              veterancy_value: 100,
                              brief_text: { locstring: { value: "accuracy" } },
                              state_tree_references: {
                                squad_entity_action_tree: {
                                  ActionTree_OpeningBranch: "main_gun_accuracy",
                                },
                              },
                            },
                          },
                        ],
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    },
  },
};

const missing = () => new Error("Missing file", { cause: { response: { status: 404 } } });

const loadNormally = async (url: string) => {
  if (url.endsWith("/sbps.json")) return squads;
  if (url.endsWith("/ebps.json"))
    return { races: { american: { infantry: { soldier: { extensions: [] } } } } };
  if (url.endsWith("/weapon.json"))
    return { american: { rifle: { rifle_fixture: { weapon_bag: {} } } } };
  if (url.endsWith("/en-locstring.json")) return english;
  if (url.endsWith("/squad_formations.json")) return fixture.squadFormations;
  if (url.endsWith("/formations.json")) return fixture.formations;
  if (url.endsWith("/veterancy.json")) throw missing();
  if (url.endsWith("/upgrade.json") || url.endsWith("/abilities.json")) return {};
  throw new Error(`Unexpected request: ${url}`);
};

beforeEach(() => {
  fetchJson.mockReset();
});

it.each([
  ["sbps.json", "1.9.4", "sbpsData"],
  ["ebps.json", "1.9.3", "ebpsData"],
  ["weapon.json", "1.9.1", "weaponData"],
] as const)("retries when mandatory %s maps to no records", async (file, patch, dataKey) => {
  const fileUrl = config.getPatchDataUrl(file, patch);
  let empty = true;
  fetchJson.mockImplementation(async (url) =>
    url === fileUrl && empty ? {} : loadNormally(url),
  );

  await expect(getDpsData(patch)).rejects.toThrow(fileUrl);
  empty = false;
  const recovered = await getDpsData(patch);
  expect(recovered[dataKey]).toHaveLength(1);
});

it("isolates archived display translations and falls back to the same patch's English text", async () => {
  const patch = "1.9.0";
  const translated = "+15% Hauptgeschützgenauigkeit";
  fetchJson.mockImplementation(async (url) => {
    if (url === config.getPatchDataLocaleUrl("de", patch)) return { accuracy: translated };
    if (url === config.getPatchDataLocaleUrl("fr", patch)) throw missing();
    if (url === config.getPatchDataUrl("veterancy.json", patch)) return {};
    return loadNormally(url);
  });
  const german = await getDpsMappings(patch, "de");
  const englishDps = await getDpsData(patch);
  const fallback = await getDpsMappings(patch, "fr");

  expect(german.sbpsData[0].veterancyInfo.one).toMatchObject({
    screenName: translated,
    modifiers: [{ id: "WEAPON_MAIN_GUN_ACCURACY_MODIFIER", value: 1.15 }],
  });
  expect(englishDps.sbpsData[0].veterancyInfo.one.screenName).toBe(english.accuracy);
  expect(fallback.sbpsData[0].veterancyInfo.one.screenName).toBe(english.accuracy);
});

it("retries temporary formation failures through both the formation and aggregate caches", async () => {
  const patch = oldPatches[0];
  let available = false;
  fetchJson.mockImplementation(async (url) => {
    if (url === config.getPatchDataUrl("formations.json", patch) && !available)
      throw new Error("Temporary formation failure");
    return loadNormally(url);
  });

  await expect(getDpsData(patch)).rejects.toThrow("Temporary formation failure");
  available = true;
  const recovered = await getDpsData(patch);
  expect(Object.keys(recovered.formationData).length).toBeGreaterThan(0);
  expect(await getDpsData(patch)).toBe(recovered);
  expect(
    fetchJson.mock.calls.filter(
      ([url]) => url === config.getPatchDataUrl("formations.json", patch),
    ),
  ).toHaveLength(2);
});

it("retains and caches the old-patch fallback for formation files that do not exist", async () => {
  const patch = oldPatches[1];
  fetchJson.mockImplementation(async (url) => {
    if (url === config.getPatchDataUrl("formations.json", patch)) throw missing();
    return loadNormally(url);
  });
  const data = await getDpsData(patch);
  expect(data.formationData).toEqual({});
  expect(data.sbpsData).toHaveLength(1);
  const calls = fetchJson.mock.calls.length;
  expect(await getDpsData(patch)).toBe(data);
  expect(fetchJson).toHaveBeenCalledTimes(calls);
});

it("retries English numeric metadata instead of caching an incomplete DPS response", async () => {
  const patch = oldPatches[2];
  let available = false;
  fetchJson.mockImplementation(async (url) => {
    if (url === config.getPatchDataLocaleUrl("en", patch) && !available)
      throw new Error("Temporary English metadata failure");
    if (url === config.getPatchDataUrl("veterancy.json", patch)) return {};
    return loadNormally(url);
  });
  await expect(getDpsData(patch)).rejects.toThrow("Temporary English metadata failure");
  available = true;
  const recovered = await getDpsData(patch);
  expect(recovered.sbpsData[0].veterancyInfo.one.modifiers).toEqual([
    { id: "WEAPON_MAIN_GUN_ACCURACY_MODIFIER", value: 1.15 },
  ]);
  expect(await getDpsData(patch)).toBe(recovered);
});

it("also retries a temporary failure of the optional latest-patch veterancy file", async () => {
  let available = false;
  fetchJson.mockImplementation(async (url) => {
    if (url.endsWith("/veterancy.json")) {
      if (!available) throw new Error("Temporary veterancy failure");
      return {};
    }
    return loadNormally(url);
  });
  await expect(getDpsData()).rejects.toThrow("Temporary veterancy failure");
  available = true;
  const recovered = await getDpsData();
  expect(recovered.sbpsData[0].veterancyInfo.one.modifiers).toHaveLength(1);
  expect(await getDpsData()).toBe(recovered);
});

it("uses the same patch's legacy English file and retries it if the download was interrupted", async () => {
  const patch = "1.0.7";
  const legacy = config.getPatchDataUrl("locstring.json", patch);
  let available = false;
  fetchJson.mockImplementation(async (url) => {
    if (url === config.getPatchDataLocaleUrl("en", patch)) throw missing();
    if (url === legacy) {
      if (!available) throw new Error("Interrupted legacy download");
      return english;
    }
    return loadNormally(url);
  });
  await expect(getDpsData(patch)).rejects.toThrow("Interrupted legacy download");
  available = true;
  const recovered = await getDpsData(patch);
  expect(recovered.sbpsData[0].veterancyInfo.one).toMatchObject({
    screenName: english.accuracy,
    modifiers: [],
  });
  expect(fetchJson.mock.calls.filter(([url]) => url === legacy)).toHaveLength(2);
});

it("maps sparse weapon grants from the selected patch without reading latest upgrades", async () => {
  const patch = "2.0.2";
  fetchJson.mockImplementation(async (url) => {
    if (url === config.getPatchDataUrl("upgrade.json", patch)) {
      return {
        american: {
          rifles: {
            historical_upgrade: {
              upgrade_bag: {},
              parent_pbg: { instance_reference: "upgrade/dev/templates/weapon_upgrade" },
              custom_properties: {
                custom_int32_properties: [{ custom_int32_property: { value: 2 } }],
                custom_pbgid_properties: [
                  {
                    custom_pbgid_property: {
                      pbg: { instance_reference: "ebps/races/american/weapons/historical_rifle" },
                    },
                  },
                ],
              },
            },
            archived_upgrade: {
              upgrade_bag: {},
              parent_pbg: { instance_reference: "upgrade/american/rifles/historical_upgrade" },
              custom_properties: {
                custom_pbgid_properties: [
                  {
                    custom_pbgid_property: {
                      pbg: { instance_reference: "ebps/races/american/weapons/archived_rifle" },
                    },
                  },
                ],
              },
            },
          },
        },
      };
    }
    return loadNormally(url);
  });
  const data = await getDpsData(patch);
  expect(data.upgradesData).toMatchObject([
    {
      id: "historical_upgrade",
      actionTreeOpeningBranch: "weapon_upgrade",
      customProperties: {
        int32: [{ id: "COUNT", value: 2 }],
        pbgid: [{ id: "WEAPON_PBG_1", pbg: "ebps/races/american/weapons/historical_rifle" }],
      },
    },
    {
      id: "archived_upgrade",
      actionTreeOpeningBranch: "weapon_upgrade",
      customProperties: {
        int32: [{ id: "COUNT", value: 2 }],
        pbgid: [{ id: "WEAPON_PBG_1", pbg: "ebps/races/american/weapons/archived_rifle" }],
      },
    },
  ]);
  expect(
    fetchJson.mock.calls.filter(([url]) => url.endsWith("/upgrade.json")).map(([url]) => url),
  ).toEqual([config.getPatchDataUrl("upgrade.json", patch)]);
});

it.each([
  ["upgrade.json", "2.0.1", "upgradesData"],
  ["abilities.json", "2.0.0", "abilitiesData"],
] as const)(
  "retries a failed historical %s download and supports archives without the file",
  async (filename, patch, dataKey) => {
    const fileUrl = config.getPatchDataUrl(filename, patch);
    let downloadFailed = true;
    fetchJson.mockImplementation(async (url) => {
      if (url === fileUrl) {
        if (downloadFailed) throw new Error("Temporary download failure");
        throw missing();
      }
      return loadNormally(url);
    });
    await expect(getDpsData(patch)).rejects.toThrow("Temporary download failure");
    downloadFailed = false;
    const data = await getDpsData(patch);
    expect(data.sbpsData).toHaveLength(1);
    expect(data[dataKey]).toEqual([]);
    expect(
      fetchJson.mock.calls.filter(([url]) => url.endsWith(`/${filename}`)).map(([url]) => url),
    ).toEqual([fileUrl, fileUrl]);
  },
);
