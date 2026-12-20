import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import config from "../../config";
import type { raceType } from "../coh3/coh3-types";
import type { UnitUpgradeDisplayRequirement } from "../../components/unit-cards/unit-upgrade-card";
import {
  type AbilitiesType,
  type EbpsType,
  type SbpsType,
  type UpgradesType,
  type WeaponType,
  getResolvedAbilities,
  getResolvedConstruction,
  getResolvedUpgrades,
  getSquadTotalCost,
  getSquadTotalUpkeepCost,
  omitSquadFormation,
} from "../unitStats";
import { getSbpsWeapons, getUpgradeWeaponLoadouts } from "../unitStats/dpsCommon";
import { getMappings } from "../unitStats/mappings";
import { getDpsMappings } from "../unitStats/dpsData.server";
import { getFormationData } from "../unitStats/mappingFormations";
import {
  getSquadFormationPreview,
  type SquadFormationPreview,
} from "../unitStats/formationPreview";
import { getUnitStatsCOH3Descriptions } from "../unitStats/descriptions";
import { getIngameTips } from "./ingame-tips/ingame-tips";
import { filterIngameTipsForUnit, isEngineerUnit } from "./ingame-tips/ingame-tips-units";
import { getWikiTipHref } from "../wiki/tips/wiki-tips";

export type AbilityWeaponLoadout = {
  ability: AbilitiesType;
  weapons: AbilityWeaponMember[];
  numShots: number | null;
};

type AbilityWeaponMember = {
  weapon_id: string;
  weapon: WeaponType;
  num: number;
};

const getIdFromReference = (reference: unknown) => {
  if (!reference || typeof reference !== "object") return "";

  const obj = reference as Record<string, unknown>;
  const rawReference =
    typeof obj.ebp === "string"
      ? obj.ebp
      : typeof obj.pbg === "string"
        ? obj.pbg
        : typeof obj.instance_reference === "string"
          ? obj.instance_reference
          : "";

  return rawReference.replace(/\\/g, "/").split("/").filter(Boolean).slice(-1)[0] || "";
};

const mapAbilityWeaponMember = (weapon: WeaponType, num = 1): AbilityWeaponMember => ({
  weapon_id: weapon.id,
  weapon,
  num,
});

const isDamageDealingWeapon = (weapon: WeaponType) => {
  const weaponBag = weapon.weapon_bag;

  return weaponBag.damage_min > 0 || weaponBag.damage_max > 0 || weaponBag.suppression_amount > 0;
};

const getWeaponMembersFromAbilityWeaponReference = (
  weaponReferenceId: string,
  ebpsData: EbpsType[],
  weaponData: WeaponType[],
): AbilityWeaponMember[] => {
  const weaponEbps = ebpsData.find((ebps) => ebps.id === weaponReferenceId);

  if (!weaponEbps) {
    const directWeapon = weaponData.find((gun) => gun.id === weaponReferenceId);

    if (directWeapon) {
      return [mapAbilityWeaponMember(directWeapon, 1)];
    }

    return [];
  }

  const weaponMembers: AbilityWeaponMember[] = [];

  // Most ability WEAPON_PBG_* values point directly to a weapon EBPS.
  // That EBPS then points to the final weapon stats through weaponId.
  if (weaponEbps.weaponId) {
    const weapon = weaponData.find((gun) => gun.id === weaponEbps.weaponId);

    if (weapon) {
      weaponMembers.push(mapAbilityWeaponMember(weapon, 1));
    }
  }

  // Fallback: some EBPS entries may point to one or more weapon EBPS entries
  // through weaponRef, like normal unit loadouts do.
  for (const weaponRef of weaponEbps.weaponRef || []) {
    const referencedWeaponEbpsId = getIdFromReference(weaponRef);
    if (!referencedWeaponEbpsId) continue;

    const referencedWeaponEbps = ebpsData.find((ebps) => ebps.id === referencedWeaponEbpsId);
    if (!referencedWeaponEbps?.weaponId) continue;

    const weapon = weaponData.find((gun) => gun.id === referencedWeaponEbps.weaponId);
    if (!weapon) continue;

    weaponMembers.push(mapAbilityWeaponMember(weapon, 1));
  }

  return weaponMembers;
};

const getAbilityWeaponLoadouts = (
  abilities: AbilitiesType[],
  ebpsData: EbpsType[],
  weaponData: WeaponType[],
): AbilityWeaponLoadout[] => {
  return abilities
    .map((ability) => {
      const weapons = (ability.abilityWeaponIds || [])
        .flatMap((weaponEbpsId) =>
          getWeaponMembersFromAbilityWeaponReference(weaponEbpsId, ebpsData, weaponData),
        )
        .filter(({ weapon }) => isDamageDealingWeapon(weapon))
        // An ability's EBPS reference and our state tree mapping can resolve to the same weapon.
        .filter(
          ({ weapon_id }, index, members) =>
            members.findIndex((member) => member.weapon_id === weapon_id) === index,
        );

      return {
        ability,
        weapons,
        numShots: ability.numShots ?? null,
      };
    })
    .filter(({ weapons }) => weapons.length > 0);
};

const getDisplayRequirementDeduplicationKey = (
  requirement: AbilitiesType["displayRequirements"][number],
) => {
  if (requirement.type === "veterancy") {
    return `veterancy:${requirement.rank}`;
  }

  return `${requirement.type}:${requirement.upgradeId}`;
};

const getAbilityDisplayRequirementsDeduplicationKey = (ability: AbilitiesType) => {
  return (ability.displayRequirements ?? []).map(getDisplayRequirementDeduplicationKey).sort();
};

const getAbilityDeduplicationKey = (ability: AbilitiesType) =>
  JSON.stringify({
    ui: ability.ui,
    activation: ability.activation,
    abilityWeaponIds: ability.abilityWeaponIds || [],
    numShots: ability.numShots ?? null,
    range: ability.range ?? null,
    minRange: ability.minRange ?? null,
    rechargeTime: ability.rechargeTime ?? 0,
    toggledRechargeTimeOn: ability.toggledRechargeTimeOn ?? null,
    toggledRechargeTimeOff: ability.toggledRechargeTimeOff ?? null,
    duration: ability.duration ?? null,
    displayRequirements: getAbilityDisplayRequirementsDeduplicationKey(ability),
  });

// Helper function to process icon paths
const getIconPath = (iconName?: string): string | undefined => {
  const normalized = iconName?.trim();
  if (!normalized) return undefined;
  if (normalized.startsWith("/")) return normalized;
  return normalized.endsWith(".png") ? `/icons/${normalized}` : `/icons/${normalized}.png`;
};

// Server-side function to resolve display requirements for upgrades/abilities
const resolveDisplayRequirementsServer = (
  requirements: AbilitiesType["displayRequirements"] | UpgradesType["displayRequirements"],
  upgradesData: UpgradesType[],
): Array<UnitUpgradeDisplayRequirement & { rank?: number }> => {
  const resolvedRequirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }> = [];

  for (const requirement of requirements ?? []) {
    if (requirement.type === "veterancy") {
      // Keep veterancy as-is, client will translate
      resolvedRequirements.push({
        type: "veterancy",
        label: "", // Will be translated client-side
        rank: requirement.rank,
      });
      continue;
    }

    // Handle playerUpgrade and squadUpgrade
    const upgrade = upgradesData.find((upg) => upg.id === requirement.upgradeId);
    const iconPath = getIconPath(upgrade?.ui.iconName);
    const baseRequirement: UnitUpgradeDisplayRequirement = {
      type: "upgrade",
      label: upgrade?.ui.screenName || requirement.upgradeId.replaceAll("_", " "),
    };

    // Only include icon if it's defined (avoid undefined in JSON serialization)
    if (iconPath !== undefined) {
      baseRequirement.icon = iconPath;
    }

    resolvedRequirements.push(baseRequirement);
  }

  return resolvedRequirements;
};

// Server-side function to get upgrade requirement display (for veterancy rank 4)
const getUpgradeRequirementDisplayServer = (
  requirementIds: string[],
  upgradesData: UpgradesType[],
): {
  label: string;
  icon?: string;
} | null => {
  if (!requirementIds?.length) return null;

  const requirements = requirementIds.map((requirementId) => {
    const upgrade = upgradesData.find((upgrade) => upgrade.id === requirementId);
    const iconPath = getIconPath(upgrade?.ui.iconName);

    const requirement: { label: string; icon?: string } = {
      label: upgrade?.ui.screenName || requirementId.replaceAll("_", " "),
    };

    // Only include icon if it's defined (avoid undefined in JSON serialization)
    if (iconPath !== undefined) {
      requirement.icon = iconPath;
    }

    return requirement;
  });

  const result: { label: string; icon?: string } = {
    label: requirements.map((requirement) => requirement.label).join(", "),
  };

  const firstIcon = requirements[0]?.icon;
  if (firstIcon !== undefined) {
    result.icon = firstIcon;
  }

  return result;
};

const createdCalculateValuesForUnits = (
  data: {
    abilitiesData: AbilitiesType[];
    sbpsData: SbpsType[];
    ebpsData: EbpsType[];
    weaponData: WeaponType[];
    upgradesData: UpgradesType[];
  },
  unitId: string,
) => {
  const { abilitiesData, sbpsData, ebpsData, weaponData, upgradesData } = data;
  const foundSquad = sbpsData.find((x) => x.id === unitId);

  if (!foundSquad) {
    return {
      error: "Squad not found",
    };
  }

  // The squad is copied into the props several times (weapons, loadouts). The formation card gets
  // its own trimmed preview, so don't send the raw formation tables.
  const resolvedSquad = omitSquadFormation(foundSquad);

  // Obtain the total cost of the squad by looking at the loadout.
  const totalCost = getSquadTotalCost(resolvedSquad, ebpsData);

  // Obtain the total upkeep cost of the squad.
  const totalUpkeepCost = getSquadTotalUpkeepCost(resolvedSquad, ebpsData);

  const upgrades = Object.values(getResolvedUpgrades(resolvedSquad.upgrades, upgradesData)).map(
    (upgrade) => ({
      ...upgrade,
      resolvedDisplayRequirements: resolveDisplayRequirementsServer(
        upgrade.displayRequirements,
        upgradesData,
      ),
    }),
  );

  // Spawn upgrades are baked into the base loadout.
  const squadWeapons = getSbpsWeapons(resolvedSquad, ebpsData, weaponData, upgradesData);

  // Purchasable upgrades are shown separately.
  const upgradeWeaponLoadouts = getUpgradeWeaponLoadouts(
    resolvedSquad,
    upgrades,
    ebpsData,
    weaponData,
  );

  const buildables = Object.values(getResolvedConstruction(resolvedSquad.construction, ebpsData));

  const resolvedEntities: EbpsType[] = [];

  for (const loadout of resolvedSquad.loadout || []) {
    const id = loadout.type.split("/").slice(-1)[0];
    const foundEntity = ebpsData.find((x) => x.id === id);
    if (foundEntity) {
      resolvedEntities.push(foundEntity);
    }
  }

  // SBPS and EBPS abilities have the same in-game presentation, so resolve them together.
  // A squad can have multiple entity types in its loadout, and an ability may occur in both places.
  const abilityIds = [
    ...resolvedSquad.abilities,
    ...resolvedEntities.flatMap((entity) => entity.abilities ?? []),
  ];
  const rawAbilities = Object.values(
    getResolvedAbilities([...new Set(abilityIds)], abilitiesData),
  );

  // Some abilities are duplicated, they have different IDs but the name and description is the same.
  // IF the UI is completely the same, we can remove the duplicates.
  // This might lead to some bugs in case other parts would be different.
  const abilitiesWithResolvedRequirements: Array<
    AbilitiesType & {
      resolvedDisplayRequirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>;
    }
  > = [];
  const seenAbilities = new Set<string>();
  for (const ability of rawAbilities) {
    // If we are missing the name of the ability --> it's most likely broken // remove it here so we save the data
    if (ability.ui.screenName) {
      const deduplicationKey = getAbilityDeduplicationKey(ability);
      if (!seenAbilities.has(deduplicationKey)) {
        seenAbilities.add(deduplicationKey);
        abilitiesWithResolvedRequirements.push({
          ...ability,
          resolvedDisplayRequirements: resolveDisplayRequirementsServer(
            ability.displayRequirements,
            upgradesData,
          ),
        });
      }
    }
  }

  const abilityWeaponLoadouts = getAbilityWeaponLoadouts(
    abilitiesWithResolvedRequirements,
    ebpsData,
    weaponData,
  );

  // Process veterancy rank 4 requirements
  const veterancyFourRequirement = resolvedSquad.veterancyInfo?.four?.requirementIds
    ? getUpgradeRequirementDisplayServer(
        resolvedSquad.veterancyInfo.four.requirementIds,
        upgradesData,
      )
    : null;

  return {
    resolvedSquad,
    totalCost,
    totalUpkeepCost,
    squadWeapons,
    upgradeWeaponLoadouts,
    abilityWeaponLoadouts,
    resolvedEntities,
    upgrades,
    abilities: abilitiesWithResolvedRequirements,
    buildables,
    veterancyFourRequirement,
  };
};

export const getUnitDetailProps = async (
  locale: string,
  raceId: raceType,
  unitId: string,
  patch = config.latestPatch,
) => {
  const historical =
    patch === config.latestPatch ? undefined : await getDpsMappings(patch, locale);
  const { abilitiesData, ebpsData, sbpsData, upgradesData, weaponData } =
    historical ?? (await getMappings(locale));

  const squad = sbpsData.find((x) => x.id === unitId);
  // Only the precomputed positions go to the client.
  let formationPreview: SquadFormationPreview | null = null;
  // getFormationData returns {} for a patch without formation files, so a failure here is temporary.
  let formationPreviewFailed = false;
  if (squad?.formation) {
    try {
      formationPreview = getSquadFormationPreview(squad, ebpsData, await getFormationData(patch));
    } catch (error) {
      // The formation card is optional, don't fail the whole unit page because of it.
      console.warn(`Formation data unavailable for unit ${unitId}`, error);
      formationPreviewFailed = true;
    }
  }

  const calculatedData = createdCalculateValuesForUnits(
    { abilitiesData, sbpsData, ebpsData, weaponData, upgradesData },
    unitId,
  );

  // Only the tips for this kind of unit (infantry, vehicles, ...), and only their id + text.
  // getIngameTips never throws - null when the data tag has no tips file.
  const ingameTips =
    !historical && "resolvedSquad" in calculatedData && calculatedData.resolvedSquad
      ? filterIngameTipsForUnit((await getIngameTips({ locale }))?.tips ?? [], {
          unitType: calculatedData.resolvedSquad.unitType,
          isEngineer: isEngineerUnit(
            calculatedData.resolvedSquad.unitType,
            calculatedData.abilities.map((ability) => ability.id),
          ),
        }).map((tip) => ({ id: tip.id, text: tip.text, href: getWikiTipHref(tip) }))
      : [];

  return {
    ...(await serverSideTranslations(locale, ["common", "explorer"])),
    patch,
    raceId,
    unitId,
    calculatedData,
    ingameTips,
    // The page is never revalidated, so the tip is picked once per build.
    ingameTipSeed: Math.floor(Math.random() * 1_000_000),
    descriptions: getUnitStatsCOH3Descriptions(locale),
    formationPreview,
    // Lets a cached page be regenerated later instead of keeping the missing preview for good.
    formationPreviewFailed,
  };
};
