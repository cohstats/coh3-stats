import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import config from "../../config";
import type { BuildingSchema } from "../../components/unit-cards/building-description-card";
import type { BuildingType } from "../coh3";
import type { raceType } from "../coh3/coh3-types";
import {
  type SbpsType,
  type EbpsType,
  type UpgradesType,
  type AbilitiesType,
  type ResourceValues,
  filterMultiplayerBuildings,
  getResolvedUpgrades,
  getResolvedSquads,
  HalfTrackDeploymentUnitsAfrikaKorps,
  getResolvedAbilities,
  resolveBattlegroupBranches,
  omitSquadFormation,
} from "../unitStats";
import { getMappings } from "../unitStats/mappings";
import { getDpsMappings, runHistoricalPatchTask } from "../unitStats/dpsData.server";
import { getSbpsStats } from "../unitStats/mappingSbps";
import { getBattlegroupStats } from "../unitStats/mappingBattlegroups";
import { isMissingMappingFile } from "../unitStats/mappingFileErrors";
import { getUnitStatsCOH3Descriptions } from "../unitStats/descriptions";
import { loadHistoricalDisplayLocale, resolvePatchLocstringLocale } from "./patch-locstring";

// New interface for pre-calculated building data
export interface PreCalculatedBuilding {
  id: string;
  unitTypes: BuildingType[];
  desc: {
    screen_name: string;
    help_text: string;
    extra_text: string;
    brief_text: string;
    icon_name: string;
    symbol_icon_name: string;
  };
  units: Array<
    SbpsType & {
      time_cost: ResourceValues;
      playerReq: UpgradesType[];
    }
  >;
  upgrades: BuildingSchema["upgrades"];
  time_cost: {
    fuel: number;
    munition: number;
    manpower: number;
    popcap: number;
    time_seconds: number;
  };
  health: {
    hitpoints: number;
  };
}

const getBuildingUpgrades = (
  building: EbpsType,
  upgradesData: UpgradesType[],
): BuildingSchema["upgrades"] => {
  return Object.entries(getResolvedUpgrades(building.upgradeRefs, upgradesData)).map(
    ([id, { ui, cost }]) => ({
      id,
      desc: {
        screen_name: ui.screenName,
        help_text: ui.helpText,
        extra_text: ui.extraText,
        brief_text: ui.briefText,
        icon_name: ui.iconName,
        extra_text_formatter: ui.extraTextFormatter,
        brief_text_formatter: ui.briefTextFormatter,
      },
      time_cost: {
        fuel: cost.fuel,
        munition: cost.munition,
        manpower: cost.manpower,
        popcap: cost.popcap,
        time_seconds: cost.time,
      },
    }),
  );
};

/** Generate the call-ins as upgrades although those are abilities under the hood. */
const generateAfrikaKorpsCallIns = (
  abilitiesData: AbilitiesType[],
): BuildingSchema["upgrades"] => {
  return Object.entries(
    getResolvedAbilities(Object.keys(HalfTrackDeploymentUnitsAfrikaKorps), abilitiesData),
  ).map(([id, { ui, cost, rechargeTime }]) => ({
    id,
    desc: {
      screen_name: ui.screenName || "",
      help_text: ui.helpText || "",
      extra_text: ui.extraText || "",
      brief_text: ui.briefText || "",
      extra_text_formatter: ui.extraTextFormatter,
      icon_name: ui.iconName,
      brief_text_formatter: ui.briefTextFormatter,
    },
    time_cost: {
      fuel: cost.fuel,
      munition: cost.munition,
      manpower: cost.manpower,
      popcap: cost.popcap,
      time_seconds: rechargeTime,
    },
  }));
};

// Helper function to pre-calculate building data
const preCalculateBuildings = (
  race: raceType,
  ebpsData: EbpsType[],
  sbpsData: SbpsType[],
  upgradesData: UpgradesType[],
  abilitiesData: AbilitiesType[],
): PreCalculatedBuilding[] => {
  const buildings = filterMultiplayerBuildings(ebpsData, race);

  return buildings.map((building) => {
    const spawnerRefs = Object.values(building.spawner_ext.spawn_items).map(
      (x) => x.squad.instance_reference,
    );

    // Temporary workaround while a better idea to display call-ins of DAK shows up.
    const upgrades =
      race === "dak" && building.id === "halftrack_deployment_ak"
        ? generateAfrikaKorpsCallIns(abilitiesData)
        : getBuildingUpgrades(building, upgradesData);

    const units = Object.values(getResolvedSquads(spawnerRefs, sbpsData, ebpsData)).map(
      (unit) => ({
        ...unit,
        playerReq: Object.values(getResolvedUpgrades(unit.requirements, upgradesData)),
      }),
    );

    return {
      id: building.id,
      unitTypes: building.unitTypes as BuildingType[],
      desc: {
        screen_name: building.ui.screenName,
        help_text: building.ui.helpText,
        extra_text: building.ui.extraText,
        brief_text: building.ui.briefText,
        icon_name: building.ui.iconName,
        symbol_icon_name: building.ui.symbolIconName,
      },
      units,
      upgrades,
      time_cost: {
        fuel: building.cost.fuel,
        munition: building.cost.munition,
        manpower: building.cost.manpower,
        popcap: building.cost.popcap,
        time_seconds: building.cost.time,
      },
      health: {
        hitpoints: building.health.hitpoints,
      },
    };
  });
};

export const getFactionDetailProps = async (
  locale: string,
  raceId: raceType,
  patch = config.latestPatch,
) => {
  const current = patch === config.latestPatch ? await getMappings(locale) : undefined;
  const dataLocale = resolvePatchLocstringLocale(locale);
  const mappings = current ?? (await getDpsMappings(patch, dataLocale));
  const { ebpsData, upgradesData, abilitiesData } = mappings;
  // The archived strings may have been evicted since getDpsMappings, register them again.
  const { displayLocale, battlegroupData } = current
    ? { displayLocale: locale, battlegroupData: current.battlegroupData }
    : await runHistoricalPatchTask(async () => {
        const displayLocale = await loadHistoricalDisplayLocale(patch, dataLocale);
        const battlegroupData = await getBattlegroupStats(displayLocale, patch).catch((error) => {
          if (isMissingMappingFile(error)) return [];
          throw error;
        });
        return { displayLocale, battlegroupData };
      });
  // The resolved squads go to the client, they don't need the raw formation tables.
  const sbpsData = mappings.sbpsData.map(omitSquadFormation);

  const descriptions = getUnitStatsCOH3Descriptions(displayLocale);

  // Pass sbpsData to resolve function - it will pre-calculate everything
  const resolvedBattlegroups = resolveBattlegroupBranches(
    raceId,
    battlegroupData ?? [],
    upgradesData,
    abilitiesData,
    sbpsData,
  );

  // Pre-calculate building data
  const preCalculatedBuildings = preCalculateBuildings(
    raceId,
    ebpsData,
    sbpsData,
    upgradesData,
    abilitiesData,
  );

  return {
    patch,
    raceId,
    resolvedBattlegroups,
    preCalculatedBuildings: preCalculatedBuildings,
    descriptions: {
      raceDescription: descriptions[raceId as raceType]?.description || null,
      buildings: descriptions.common.buildings || null,
    },
    ...(await serverSideTranslations(locale, ["common", "explorer"])),
  };
};

export const getFactionUnitsProps = async (
  locale: string,
  raceToFetch: raceType,
  patch = config.latestPatch,
) => {
  const current = patch === config.latestPatch;
  const { displayLocale, sbpsData } = current
    ? { displayLocale: locale, sbpsData: (await getMappings(locale)).sbpsData }
    : await runHistoricalPatchTask(async () => {
        const displayLocale = await loadHistoricalDisplayLocale(
          patch,
          resolvePatchLocstringLocale(locale),
        );
        // The page is cached for good, a temporary metadata failure must reach the retryable error.
        const sbpsData = await getSbpsStats(patch, displayLocale, {
          requireCompleteMetadata: true,
        });
        return { displayLocale, sbpsData };
      });

  const factionMap: Partial<Record<raceType, string>> = {
    dak: "afrika_korps",
    british: "british_africa",
  };

  const faction = factionMap[raceToFetch] ?? raceToFetch;

  const units = sbpsData
    .filter((squad: SbpsType) => squad.faction.includes(faction))
    .map(omitSquadFormation);

  return {
    patch,
    raceToFetch,
    units,
    descriptions: getUnitStatsCOH3Descriptions(displayLocale),
    ...(await serverSideTranslations(locale, ["common", "explorer"])),
  };
};
