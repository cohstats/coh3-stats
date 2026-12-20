// type description of mapped data

import { resolveLocstring, resolveTextFormatterLocstring } from "./locstring";
import { getCustomFloat, traverseTree } from "./unitStatsLib";
import config from "../../config";
import { internalSlash } from "../utils";
import { getReferenceString } from "./dpsCommon";
import { extractDisplayRequirements } from "./requirement-utils";
import type { DisplayRequirement } from "./requirement-utils";
import { fetchJsonWithLogging } from "./fetch-mappings-withLogs";
import { isMissingMappingFile } from "./mappingFileErrors";

const HEAVY_BARRELS_ID = "improved_vehicle_machine_guns_us";
const WEAPON_UPGRADE_TEMPLATE = "upgrade/dev/templates/weapon_upgrade";

// Need to be extended by all required fields
type UpgradesType = {
  id: string; // filename  -> eg. panzergrenadier_ak
  path: string; // folder from which the extraction got started. Eg. afrika_corps, american, british,.
  faction: string; // races/[factionName]
  upgradeType: string;
  /** Found at `ui_info`. */
  ui: UpgradeUiData;
  /** Found at `time_cost`. */
  cost: UpgradeCost;
  /** Small player-facing requirement list for UI display. */
  displayRequirements: DisplayRequirement[];

  /**
   * As the battlegroup contains a branching display, we gonna use the abilities
   * reference to get the position within the row / column. This is found at
   * `abilities/upgrade_id/upgrade_bag/ui_position`.
   */
  uiPosition: { row: number; column: number };

  /** Found at `custom_properties`. */
  customProperties: UpgradeCustomProperties;

  /** Found at `upgrade_bag.state_tree_references.on_action_tree.ActionTree_OpeningBranch`. */
  actionTreeOpeningBranch: string;
  heavyBarrels?: { burstRateMultiplier: number; rangeAddition: number };
};

/**
 * These are found within `ui_info`.
 * @TODO We could re-use this type with the ebps and sbps mapping functions as well.
 */
type UpgradeUiData = {
  /* Icon paths in-game. */
  iconName: string; // Could be empty.
  symbolIconName: string; // Could be empty.
  /* Locstring fields. */
  helpText: string;
  briefText: string;
  screenName: string;
  extraText: string; // Could be empty (Set as $0).
  extraTextFormatter: string;
  briefTextFormatter: string;
};

/**
 * These are found within `time_cost`.
 * @TODO We could re-use this type with the ebps and sbps mapping functions as well.
 */
type UpgradeCost = {
  fuel: number;
  manpower: number;
  munition: number;
  popcap: number;
  /** Training / research time. Found at `time_seconds` */
  time: number;
  /** Command points required. */
  command: number;
};

type UpgradeCustomInt32Property = {
  id: string;
  value: number;
};

type UpgradeCustomPbgidProperty = {
  id: string;
  pbg: string;
};

type UpgradeCustomProperties = {
  int32: UpgradeCustomInt32Property[];
  pbgid: UpgradeCustomPbgidProperty[];
};
// Exported variable holding mapped data for each json file. Will be set via
// `setUpgradesStats`. Can be accessed from everywhere.
let upgradesStats: UpgradesType[];

// Add this at the top with other declarations
let upgradesPatchData: Record<string, UpgradesType[]>;

// mapping a single entity of the json file. eg. panzergrenadier_ak.
// subtree -> eg. extensions node
const mapUpgradesData = (
  filename: string,
  subtree: any,
  jsonPath: string,
  parent: string,
  locale: string = "en",
) => {
  const upgradesEntity: UpgradesType = {
    id: filename,
    path: jsonPath,
    faction: internalSlash(jsonPath).split("/")[1] ?? jsonPath,
    upgradeType: parent,
    ui: {
      iconName: "",
      symbolIconName: "",
      helpText: "",
      briefText: "",
      screenName: "",
      extraText: "",
      extraTextFormatter: "",
      briefTextFormatter: "",
    },
    cost: {
      fuel: 0,
      manpower: 0,
      munition: 0,
      popcap: 0,
      time: 0,
      command: 0,
    },
    /** Small player-facing requirement list for UI display. */
    displayRequirements: [],
    uiPosition: {
      row: -1,
      column: -1,
    },
    actionTreeOpeningBranch: "",
    customProperties: {
      int32: [],
      pbgid: [],
    },
  };

  mapUpgradeBag(subtree, upgradesEntity, locale);
  mapUpgradeCustomProperties(subtree, upgradesEntity);

  return upgradesEntity;
};

const mapUpgradeBag = (root: any, upgrade: UpgradesType, locale: string = "en") => {
  const upgradeBag = root.upgrade_bag;

  /* --------- UI SECTION --------- */
  upgrade.ui.iconName = upgradeBag.ui_info?.icon_name || "";
  upgrade.ui.symbolIconName = upgradeBag.ui_info?.symbol_icon_name || "";
  // When it is empty, it has a value of "0".
  const screenName = upgradeBag.ui_info?.screen_name;
  upgrade.ui.screenName = resolveLocstring(screenName, locale) || "";
  const helpText = upgradeBag.ui_info?.help_text;
  upgrade.ui.helpText = resolveLocstring(helpText, locale) || "";
  const extraText = upgradeBag.ui_info?.extra_text;
  upgrade.ui.extraText = resolveLocstring(extraText, locale) || "";
  const briefText = resolveLocstring(upgradeBag.ui_info?.brief_text, locale);
  const briefTextFormatter = resolveTextFormatterLocstring(
    upgradeBag.ui_info?.brief_text_formatter,
    locale,
  );
  upgrade.ui.briefText = briefText || briefTextFormatter || "";

  upgrade.ui.briefTextFormatter =
    resolveTextFormatterLocstring(upgradeBag.ui_info?.brief_text_formatter, locale) || "";
  upgrade.ui.extraTextFormatter =
    resolveTextFormatterLocstring(upgradeBag.ui_info?.extra_text_formatter, locale) || "";

  /* --------- COST SECTION --------- */
  upgrade.cost.time = upgradeBag.time_cost?.time_seconds || 0;
  upgrade.cost.fuel = upgradeBag.time_cost?.cost?.fuel || 0;
  upgrade.cost.munition = upgradeBag.time_cost?.cost?.munition || 0;
  upgrade.cost.manpower = upgradeBag.time_cost?.cost?.manpower || 0;
  upgrade.cost.popcap = upgradeBag.time_cost?.cost?.popcap || 0;

  // The command points are stored within `requirements/required_player_resources`.
  if (Array.isArray(upgradeBag.requirements)) {
    // Find the required player resources, which points to the command points.
    const reqPlayerResources = upgradeBag.requirements.find(
      (req: any) =>
        req.required.template_reference.value.split("\\").slice(-1)[0] ===
        "required_player_resources",
    );
    if (reqPlayerResources) {
      upgrade.cost.command = reqPlayerResources.required.resource?.command || 0;
    }
  }

  upgrade.displayRequirements = extractDisplayRequirements(upgradeBag.requirements);

  upgrade.actionTreeOpeningBranch =
    upgradeBag.state_tree_references?.on_action_tree?.ActionTree_OpeningBranch ?? "";

  /* --------- UI POSITION SECTION --------- */
  upgrade.uiPosition.row = upgradeBag.ui_position?.ui_position_row || -1;
  upgrade.uiPosition.column = upgradeBag.ui_position?.ui_position_column || -1;
};

const mapUpgradeCustomProperties = (root: any, upgrade: UpgradesType) => {
  const customProperties = root.custom_properties;

  if (!customProperties) return;

  if (
    upgrade.id === HEAVY_BARRELS_ID &&
    upgrade.actionTreeOpeningBranch === "vehicle_mg_field_modifications_us"
  ) {
    const burst = getCustomFloat(customProperties, "WEAPON_BURST_RATE_OF_FIRE_MODIFIER");
    const range = getCustomFloat(customProperties, "WEAPON_RANGE_MODIFIER");
    if (burst !== undefined || range !== undefined) {
      upgrade.heavyBarrels = { burstRateMultiplier: burst ?? 1, rangeAddition: range ?? 0 };
    }
  }

  const customInt32Properties = customProperties.custom_int32_properties;
  if (Array.isArray(customInt32Properties)) {
    customInt32Properties.forEach((item: any) => {
      const property = item.custom_int32_property;

      if (!property?.id) return;

      upgrade.customProperties.int32.push({
        id: property.id,
        value: Number(property.value ?? 0),
      });
    });
  }

  const customPbgidProperties = customProperties.custom_pbgid_properties;
  if (Array.isArray(customPbgidProperties)) {
    customPbgidProperties.forEach((item: any) => {
      const property = item.custom_pbgid_property;

      if (!property?.id) return;

      upgrade.customProperties.pbgid.push({
        id: property.id,
        pbg: getReferenceString(property.pbg),
      });
    });
  }
};

const fillArchivedWeaponUpgrade = (upgrade: UpgradesType, subtree: any, root: any) => {
  const lineage = [];
  const seen = new Set();
  let branch = upgrade.actionTreeOpeningBranch;
  for (let entry = subtree; entry && !seen.has(entry);) {
    seen.add(entry);
    lineage.push(entry);
    branch ||= entry.upgrade_bag?.state_tree_references?.on_action_tree?.ActionTree_OpeningBranch;
    if (branch && branch !== "weapon_upgrade") return;

    const parent = internalSlash(getReferenceString(entry.parent_pbg));
    if (parent === WEAPON_UPGRADE_TEMPLATE) {
      branch = "weapon_upgrade";
      break;
    }
    if (!parent.startsWith("upgrade/")) break;
    entry = parent
      .split("/")
      .slice(1)
      .reduce((node, part) => node?.[part], root);
  }
  if (branch !== "weapon_upgrade") return;
  upgrade.actionTreeOpeningBranch = branch;

  // Sparse exports omitted IDs on overrides of the template's COUNT and WEAPON_PBG_1.
  // Read child values first so they take precedence over values inherited from a parent.
  const { int32, pbgid } = upgrade.customProperties;
  for (const entry of lineage) {
    const properties = entry.custom_properties;
    if (!int32.some(({ id }) => id.toUpperCase() === "COUNT")) {
      const count = properties?.custom_int32_properties?.find(
        ({ custom_int32_property }: any) =>
          custom_int32_property && (custom_int32_property.id ?? "COUNT") === "COUNT",
      )?.custom_int32_property.value;
      if (typeof count === "number") int32.push({ id: "COUNT", value: count });
    }

    for (const id of ["WEAPON_PBG_1", "WEAPON_PBG_2"]) {
      if (pbgid.some((property) => property.id.toUpperCase() === id)) continue;
      const property = properties?.custom_pbgid_properties?.find(
        ({ custom_pbgid_property }: any) =>
          custom_pbgid_property && (custom_pbgid_property.id ?? "WEAPON_PBG_1") === id,
      )?.custom_pbgid_property;
      const pbg = getReferenceString(property?.pbg);
      if (pbg) pbgid.push({ id, pbg });
    }
  }
};

const loadUpgrades = async (patch: string, locale: string) => {
  const upgradeUrl = config.getPatchDataUrl("upgrade.json", patch);
  const root = await fetchJsonWithLogging(
    upgradeUrl,
    `upgrade.json for patch ${patch}, locale ${locale}`,
  );
  const upgrades: UpgradesType[] = [];
  for (const obj in root) {
    traverseTree(
      root[obj],
      isUpgradeBagContainer,
      (filename: string, subtree: any, jsonPath: string, parent: string) => {
        const upgrade = mapUpgradesData(filename, subtree, jsonPath, parent, locale);
        if (patch !== "latest") fillArchivedWeaponUpgrade(upgrade, subtree, root);
        upgrades.push(upgrade);
      },
      obj,
      obj,
    );
  }
  return upgrades;
};

const getUpgradesStats = async (locale = "en") => {
  const cacheKey = `latest-${locale}`;
  if (upgradesPatchData?.[cacheKey]) return upgradesPatchData[cacheKey];
  const upgradesSetAll = await loadUpgrades("latest", locale);
  if (!upgradesPatchData) upgradesPatchData = {};
  upgradesPatchData[cacheKey] = upgradesSetAll;
  setUpgradesStats(upgradesSetAll);
  return upgradesSetAll;
};

const isUpgradeBagContainer = (key: string, obj: any) => {
  // check if first child is upgrade_bag.
  return Object.keys(obj).includes("upgrade_bag");
};

//
const setUpgradesStats = (stats: UpgradesType[]) => {
  upgradesStats = stats;
};

export { upgradesStats, setUpgradesStats, getUpgradesStats };
export type { UpgradesType };

/** Keep upgrade grants and bonuses aligned with the selected patch's squads and weapons. */
export const getDpsUpgrades = async (patch: string, locale = "en") => {
  if (patch === "latest" || patch === config.latestPatch) return getUpgradesStats(locale);
  return loadUpgrades(patch, locale).catch((error) => {
    if (isMissingMappingFile(error)) return [];
    throw error;
  });
};
