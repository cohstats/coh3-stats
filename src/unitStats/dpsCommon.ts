import { getIconsPathOnCDN } from "../utils";
import { EbpsType } from "./mappingEbps";
import { SbpsType } from "./mappingSbps";
import { WeaponStatsType, WeaponType } from "./mappingWeapon";
import { getSquadTotalCost, getSquadTotalUpkeepCost } from "./squadTotalCost";
import { getFactionIcon } from "./unitStatsLib";
import { getSingleWeaponDPS, getSingleWeaponScatterDPS, applyCustomModifier } from "./weaponLib";
import type { ScatterDpsOptions } from "./scatterSimulation";
import { getDpsVeterancyEffects, getMaxDpsVeterancyLevel } from "./dpsVeterancy";
import { getUpgradedVehicleWeaponBag } from "./vehicleUpgradeEffects";
import { getUpgradeStateTreeWeapons } from "./workarounds";
import type { UpgradesType } from "./mappingUpgrades";
import type { AbilitiesType } from "./mappingAbilities";
import { RANGER_FIRE_ON_MOVE_ABILITY } from "./passiveCombatEffects";

type CoordinatesDPS = { x: number; y: number };

type WeaponMember = {
  /** Original entity hardpoint; absent for manually added/infantry weapons. */
  hardpointIndex?: number;
  /** Weapon ID. */
  weapon_id: string;
  num: number;
  unit: string;
  crew_size: number;
  sbps: SbpsType;
  ebps: EbpsType;
  weapon: WeaponType;
  image: string;
  label: string;
  description: string;
  /** Value seems to be the same as weapon ID. */
  value: string;
  dps_default: CoordinatesDPS[];

  /** UI marker: weapon was added as an optional upgrade choice. */
  source?: "base" | "optional_upgrade" | "optional_ability";
  sourceUpgrade?: UpgradesType;
  sourceAbility?: AbilitiesType;
  upgradeCount?: number;
  abilityCount?: number;
  abilityNumShots?: number | null;
};

export const resolveFactionLinkid = (factionFolderName: string) => {
  switch (factionFolderName) {
    case "afrika_korps":
      return "dak";
    case "british_africa":
      return "british";
    default:
      return factionFolderName;
  }
};

/**
 *
 * @param sbps_selected Does nothing beside storing the sbps.
 * @param ebps_selected Does nothing beside storing the ebps.
 * @param weapon The weapon data
 * @param loadout_num Quantity of weapon carried by the entity.
 * @returns
 */
export const mapWeaponMember = (
  sbps_selected: SbpsType,
  ebps_selected: EbpsType,
  weapon: WeaponType,
  loadout_num = 1,
) => {
  const member: WeaponMember = {
    weapon_id: weapon.id,
    num: loadout_num,
    unit: ebps_selected.id,
    crew_size: ebps_selected.crew_size,
    sbps: sbps_selected,
    ebps: ebps_selected,
    weapon: weapon,
    image: "",
    label: weapon.id,
    description: weapon.description,
    value: weapon.id,
    dps_default: [],
  };
  //   (clone as any).unit = loadout.id;
  if (weapon.icon_name != "") member.image = getIconsPathOnCDN("icons/" + weapon.icon_name);
  else member.image = getDefaultWeaponIcon(weapon.parent);

  for (let i = 0; i <= member.weapon.weapon_bag.range.max; i++) {
    const memberClone = { ...member };
    memberClone.num = 1;
    member.dps_default.push({
      x: i,
      y: getSingleWeaponDPS(memberClone, i),
    });
  }

  //   loadoutUnit.push(clone as any);
  return member;
};

type CustomModifierType = "percentage" | "absolute" | "additive";

type CustomModifier = {
  type: CustomModifierType;
  value: number;
  enabled: boolean;

  // UI-only: individual percentage entries
  percentageValues?: number[];
};

type CustomModifiers = {
  accuracy: CustomModifier;
  /** Positive percentages reduce scatter angle and distance. */
  scatterAccuracy: CustomModifier;
  damage: CustomModifier;
  penetration: CustomModifier;
  reload: CustomModifier;
  cooldownReload: CustomModifier;
  overallAttackSpeed: CustomModifier;
  burstLength: CustomModifier;
  burstShots: CustomModifier;
  range: CustomModifier;
  armor: CustomModifier;
  hitpoints: CustomModifier;
  /** Harder to hit: positive percentages reduce incoming accuracy. */
  receivedAccuracy: CustomModifier;
  /** Damage reduction: positive percentages reduce incoming damage. */
  receivedDamage: CustomModifier;
};

type CustomizableUnit = {
  id: string; // filename  -> eg. panzergrenadier_ak
  screen_name: string; // sbpextensions\squad_ui_ext\race_list\race_data\info\screen_name
  path: string; // path to object
  faction: string; // from folder structure races\[factionName]
  weapon_member: WeaponMember[]; // set of weapons + amount
  def_weapon_member: WeaponMember[];
  unit_type: string; // folder Infantry | vehicles | team_weapons | buildings
  help_text: string; // sbpextensions\squad_ui_ext\race_list\race_data\info\help_text
  icon_name: string; // sbpextensions\squad_ui_ext\race_list\race_data\info\icon_name
  faction_icon: string;
  cover: string;
  is_moving: boolean;
  hitpoints: number;
  type_icon: string;
  target_size: number;
  armor: number;
  value: string; // must have value, otherwise multiselect will not work
  label: string; // For drop down
  image: string;
  description: string;
  health: number;
  def_member: string;
  def_damage_type: string;
  sbps: SbpsType;
  ebps_default: EbpsType;
  dps_preview: any[];
  cost_mp: number;
  cost_fuel: number;
  cost_reinforce: number;
  cost_pop: number;
  upkeep_mp: number;
  sight_range: number;
  range: number;
  penetration: number;
  dps_n: number;
  dps_m: number;
  dps_f: number;
  capture_rate: number;
  capture_revert: number;
  speed: number;
  custom_modifiers?: CustomModifiers; // Custom stat modifiers
  veterancyLevel?: number; // 0 = none; all preceding ranks apply cumulatively
  /** Per-attacker vehicle upgrades. Distinct attackers have independent toggles. */
  heavyBarrelsEnabled?: boolean;
  dakCoaxUpgradeEnabled?: boolean;
  heavyBarrels?: UpgradesType["heavyBarrels"];
  superiorFireDrillsDamageMultiplier?: number;
  /** Validated entity/squad passive, separate from manual modifiers and veterancy. */
  rangerFireOnMove?: boolean;
  passiveReceivedDamageMultiplier?: number;
};

export const createDefaultCustomModifiers = (): CustomModifiers => ({
  accuracy: { type: "percentage", value: 0, enabled: false },
  scatterAccuracy: { type: "percentage", value: 0, enabled: false },
  damage: { type: "percentage", value: 0, enabled: false },
  penetration: { type: "percentage", value: 0, enabled: false },
  reload: { type: "percentage", value: 0, enabled: false },
  cooldownReload: { type: "percentage", value: 0, enabled: false },
  overallAttackSpeed: { type: "percentage", value: 0, enabled: false },
  burstLength: { type: "percentage", value: 0, enabled: false },
  burstShots: { type: "percentage", value: 0, enabled: false },
  range: { type: "percentage", value: 0, enabled: false },
  armor: { type: "percentage", value: 0, enabled: false },
  hitpoints: { type: "percentage", value: 0, enabled: false },
  receivedAccuracy: { type: "percentage", value: 0, enabled: false },
  receivedDamage: { type: "percentage", value: 0, enabled: false },
});

export type { CustomModifier, CustomModifiers, CustomModifierType };

const mergeWeaponMembers = (weaponMembers: WeaponMember[]): WeaponMember[] => {
  const merged: WeaponMember[] = [];

  for (const weaponMember of weaponMembers) {
    const existing = merged.find(
      (item) =>
        item.weapon_id === weaponMember.weapon_id &&
        item.hardpointIndex === weaponMember.hardpointIndex,
    );

    if (!existing) {
      merged.push({ ...weaponMember });
      continue;
    }

    existing.num += weaponMember.num;

    // If this weapon only exists because of optional upgrades, keep the upgrade marker.
    // If it already has a real base/spawn count, do not turn it into an upgrade-style card.
    if (
      existing.num === 0 &&
      existing.source !== "base" &&
      (weaponMember.source === "optional_upgrade" || weaponMember.source === "optional_ability")
    ) {
      existing.source = existing.source ?? weaponMember.source;
      existing.sourceUpgrade = existing.sourceUpgrade ?? weaponMember.sourceUpgrade;
      existing.sourceAbility = existing.sourceAbility ?? weaponMember.sourceAbility;
      existing.upgradeCount = existing.upgradeCount ?? weaponMember.upgradeCount;
      existing.abilityCount = existing.abilityCount ?? weaponMember.abilityCount;
      existing.abilityNumShots = existing.abilityNumShots ?? weaponMember.abilityNumShots;
    }
  }

  return merged;
};

export const mapCustomizableUnit = (
  sbpsSelected: SbpsType,
  ebps: EbpsType[],
  weapons: WeaponType[],
  upgrades: UpgradesType[] = [],
  abilities: AbilitiesType[] = [],
  // weapons?: WeaponType[],
) => {
  // Initilaize
  const custUnit: CustomizableUnit = {
    id: sbpsSelected.id, // filename  -> eg. panzergrenadier_ak
    screen_name: sbpsSelected.ui.screenName || "No text found", // sbpextensions\squad_ui_ext\race_list\race_data\info\screen_name
    path: sbpsSelected.path, // path to object
    faction: sbpsSelected.faction, // from folder structure races\[factionName]
    weapon_member: [], // weapon_member owning one weapon each
    unit_type: sbpsSelected.unitType, // folder Infantry | vehicles | team_weapons | buildings
    help_text: sbpsSelected.ui.helpText, // sbpextensions\squad_ui_ext\race_list\race_data\info\help_text
    //iconName: internalSlash("/icons/" + sbpsSelected.ui.iconName + ".png") || "icon", // sbpextensions\squad_ui_ext\race_list\race_data\info\icon_name
    icon_name: getIconsPathOnCDN("icons/" + sbpsSelected.ui.iconName) || "icon",
    type_icon: "",
    faction_icon: getFactionIcon(sbpsSelected.faction),
    hitpoints: 0,
    cover: "",
    is_moving: false,
    target_size: 1,
    armor: 1,
    image: getFactionIcon(sbpsSelected.faction),
    description: sbpsSelected.ui.screenName,
    label: sbpsSelected.id,
    value: sbpsSelected.id,
    def_damage_type: "",
    def_weapon_member: [], // default member with weapon
    def_member: "", // required to get health of non weapon vehicles. Loadout[0]
    health: 0,
    ebps_default: {} as EbpsType,
    sbps: sbpsSelected,
    dps_preview: [],
    cost_mp: 0,
    cost_fuel: 0,
    cost_reinforce: 0,
    cost_pop: 0,
    upkeep_mp: 0,
    sight_range: 0,
    range: 0,
    capture_rate: sbpsSelected.capture_rate,
    capture_revert: sbpsSelected.capture_revert,
    penetration: 0,
    dps_n: 0,
    dps_m: 0,
    dps_f: 0,
    speed: 0,
    custom_modifiers: createDefaultCustomModifiers(),
    veterancyLevel: 0,
    heavyBarrelsEnabled: false,
    dakCoaxUpgradeEnabled: false,
    rangerFireOnMove: false,
  };

  const unitAbilityIds = new Set(sbpsSelected.abilities);
  for (const member of sbpsSelected.loadout) {
    const entity = findEbpsByReference(ebps, member.type);
    for (const id of entity?.abilities ?? []) unitAbilityIds.add(id);
  }
  for (const ability of abilities) {
    if (!unitAbilityIds.has(ability.id)) continue;
    if (
      ability.id === RANGER_FIRE_ON_MOVE_ABILITY &&
      ability.entityTree === RANGER_FIRE_ON_MOVE_ABILITY
    ) {
      custUnit.rangerFireOnMove = true;
    }
    if (ability.passiveReceivedDamageMultiplier !== undefined) {
      custUnit.passiveReceivedDamageMultiplier =
        (custUnit.passiveReceivedDamageMultiplier ?? 1) * ability.passiveReceivedDamageMultiplier;
      unitAbilityIds.delete(ability.id);
    }
  }

  if (sbpsSelected.ui.symbolIconName != "")
    custUnit.type_icon = getIconsPathOnCDN("icons/" + sbpsSelected.ui.symbolIconName);

  // default member
  if (sbpsSelected.loadout.length > 0) {
    let folder_list = sbpsSelected.loadout[0].type.split("/");
    if (sbpsSelected.unitType == "team_weapons" && sbpsSelected.loadout.length > 1)
      folder_list = sbpsSelected.loadout[1].type.split("/");
    custUnit.def_member = folder_list[folder_list.length - 1];
  }

  if (ebps) {
    // Get base loadout. This includes normal weapons + spawn upgrades.
    const baseWeaponMembers = getSbpsWeapons(sbpsSelected, ebps, weapons, upgrades);

    // Get optional purchasable upgrade weapons as count 0,
    // so users can enable them manually in the DPS tool.
    const optionalUpgradeWeaponMembers = getSbpsOptionalUpgradeWeapons(
      sbpsSelected,
      ebps,
      weapons,
      upgrades,
    );

    const optionalAbilityWeaponMembers = getSbpsOptionalAbilityWeapons(
      sbpsSelected,
      ebps,
      weapons,
      abilities,
    );

    custUnit.weapon_member = mergeWeaponMembers([
      ...baseWeaponMembers,
      ...optionalUpgradeWeaponMembers,
      ...optionalAbilityWeaponMembers,
    ]);
    // Defaults should stay base-only. Optional upgrade weapons start at 0 and should not affect default DPS.
    custUnit.def_weapon_member = [...baseWeaponMembers];

    custUnit.range = custUnit.def_weapon_member[0]?.weapon.weapon_bag.range_max || 0;
    custUnit.penetration = custUnit.def_weapon_member[0]?.weapon.weapon_bag.penetration_near || 0;
    // default weapon type
    if (custUnit.weapon_member.length > 0)
      custUnit.def_damage_type = (custUnit.weapon_member[0] as any).parent || null;

    // Armor
    const ebpsUnit = ebps.find((unit) => unit.id == custUnit.def_member);
    custUnit.armor =
      ebpsUnit?.health.armorLayout?.armor || ebpsUnit?.health.armorLayout?.frontArmor || 1;
    if (custUnit.unit_type == "vehicles")
      custUnit.armor = ebpsUnit?.health.armorLayout.frontArmor || 1;

    // squad hitpoints
    const def_ebps = ebps.find((unit) => unit.id == custUnit.def_member);
    if (def_ebps) {
      custUnit.ebps_default = def_ebps;
      custUnit.hitpoints = def_ebps.health.hitpoints;
      custUnit.target_size = def_ebps.health.targetSize;
      custUnit.cost_reinforce = def_ebps.cost.manpower;
      if (custUnit.unit_type != "vehicles" && custUnit.unit_type != "emplacements")
        custUnit.cost_reinforce = Math.floor(
          def_ebps.cost.manpower * sbpsSelected.reinforce.cost_percentage,
        );
      custUnit.sight_range = def_ebps.sight_ext.sight_package.outer_radius;
      custUnit.dps_n = getDpsByDistance(
        custUnit.def_weapon_member[0]?.weapon.weapon_bag.range_distance_near || 0,
        custUnit,
      );
      custUnit.dps_m = getDpsByDistance(
        custUnit.def_weapon_member[0]?.weapon.weapon_bag.range_distance_mid || 0,
        custUnit,
      );
      custUnit.dps_f = getDpsByDistance(
        custUnit.def_weapon_member[0]?.weapon.weapon_bag.range_distance_far || 0,
        custUnit,
      );
      custUnit.speed = def_ebps.moving_ext.speed_scaling_table.default_speed;
    } else custUnit.hitpoints = 80;

    const totalCost = getSquadTotalCost(sbpsSelected, ebps);
    custUnit.cost_pop = totalCost.popcap;
    custUnit.cost_mp = totalCost.manpower;
    custUnit.cost_fuel = totalCost.fuel;

    const upkeepCost = getSquadTotalUpkeepCost(sbpsSelected, ebps);
    custUnit.upkeep_mp = upkeepCost.manpower;
  }

  custUnit.dps_preview = getCombatDps(custUnit);
  updateHealth(custUnit);

  return custUnit;
};

export const getReferenceString = (reference: unknown): string => {
  if (typeof reference === "string") return reference;

  if (!reference || typeof reference !== "object") return "";

  const obj = reference as Record<string, unknown>;

  if (typeof obj.instance_reference === "string") {
    return obj.instance_reference;
  }

  if (typeof obj.pbg === "string") {
    return obj.pbg;
  }

  if (typeof obj.ebp === "string") {
    return obj.ebp;
  }

  return "";
};

const getIdFromReference = (reference: unknown) => {
  const normalizedReference = getReferenceString(reference);

  if (!normalizedReference) return "";

  return normalizedReference.replace(/\\/g, "/").split("/").filter(Boolean).slice(-1)[0];
};

const shouldSkipBaseVehicleHardpointWeapon = (
  unitEbps: EbpsType,
  weaponRef: EbpsType["weaponRef"][number],
  weapon?: WeaponType,
) => {
  if (unitEbps.unitType !== "vehicles") return false;

  // Upgrade/dummy hardpoints can exist in combat_ext but should not be part of base DPS.
  if (weaponRef.initializeWeaponsOnCreation === false) return true;

  // Internal/action-fired weapons can be initialized, but neither receive attack
  // commands nor auto-search for targets. Coax/hull MGs usually fail the first
  // check, but still auto-target, so they survive this.
  if (
    weaponRef.receivesAttackCommands === false &&
    weapon?.weapon_bag.behaviour_enable_auto_target_search === false
  ) {
    return true;
  }

  return false;
};

const isDamageDealingWeapon = (weapon?: WeaponType): weapon is WeaponType => {
  if (!weapon) return false;

  const weaponBag = weapon.weapon_bag;

  if (weaponBag.damage_damage_type === "explosive") {
    return weaponBag.aoe_outer_radius !== 0;
  }

  return weaponBag.damage_max !== 0;
};

const findEbpsByReference = (ebpsList: EbpsType[], reference: unknown) => {
  const ebpsId = getIdFromReference(reference);

  if (!ebpsId) return undefined;

  return ebpsList.find((ebps) => ebps.id === ebpsId);
};

const ALWAYS_INCLUDE_OPTIONAL_ABILITY_WEAPON_IDS = new Set(["weapon_crate_ranger_us"]);

const isOptionalDpsAbilityWeapon = (ability: AbilitiesType) => {
  if (ALWAYS_INCLUDE_OPTIONAL_ABILITY_WEAPON_IDS.has(ability.id)) {
    return true;
  }

  const { numShots } = ability;
  if (typeof numShots === "number" && Number.isInteger(numShots) && numShots > 0) {
    return numShots >= 3;
  }

  return ability.activation === "timed" || ability.activation === "toggle";
};

const findAbilityByReference = (abilities: AbilitiesType[], reference: unknown) => {
  const abilityId = getIdFromReference(reference);

  if (!abilityId) return undefined;

  return abilities.find((ability) => ability.id === abilityId);
};

const getDefaultAbilityWeaponCarrier = (sbps: SbpsType, ebpsList: EbpsType[]) => {
  const loadout =
    sbps.unitType === "team_weapons" && sbps.loadout.length > 1
      ? sbps.loadout[1]
      : sbps.loadout[0];

  return loadout ? findEbpsByReference(ebpsList, loadout.type) : undefined;
};

const getWeaponMembersFromAbilityWeaponReference = (
  sbps: SbpsType,
  weaponReferenceId: string,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
): WeaponMember[] => {
  const defaultCarrier = getDefaultAbilityWeaponCarrier(sbps, ebpsList);
  if (!defaultCarrier) return [];

  const directWeapon = weapons.find((gun) => gun.id === weaponReferenceId);

  if (directWeapon) {
    return isDamageDealingWeapon(directWeapon)
      ? [mapWeaponMember(sbps, defaultCarrier, directWeapon, 1)]
      : [];
  }

  const weaponEbps = ebpsList.find((ebps) => ebps.id === weaponReferenceId);
  if (!weaponEbps) return [];

  const weaponMembers: WeaponMember[] = [];

  if (weaponEbps.weaponId) {
    const weapon = weapons.find((gun) => gun.id === weaponEbps.weaponId);

    if (isDamageDealingWeapon(weapon)) {
      weaponMembers.push(mapWeaponMember(sbps, weaponEbps, weapon, 1));
    }
  }

  for (const weaponRef of weaponEbps.weaponRef || []) {
    const referencedWeaponEbps = findEbpsByReference(ebpsList, weaponRef);
    if (!referencedWeaponEbps?.weaponId) continue;

    const weapon = weapons.find((gun) => gun.id === referencedWeaponEbps.weaponId);
    if (!isDamageDealingWeapon(weapon)) continue;

    weaponMembers.push(mapWeaponMember(sbps, referencedWeaponEbps, weapon, 1));
  }

  return weaponMembers;
};

export const getSbpsOptionalAbilityWeapons = (
  sbps: SbpsType,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
  abilities: AbilitiesType[],
): WeaponMember[] => {
  const optionalAbilityWeapons: WeaponMember[] = [];

  if (!sbps.abilities?.length) return optionalAbilityWeapons;

  for (const abilityRef of sbps.abilities) {
    const ability = findAbilityByReference(abilities, abilityRef);

    if (!ability || !isOptionalDpsAbilityWeapon(ability)) continue;

    const weaponMembers = (ability.abilityWeaponIds || []).flatMap((weaponReferenceId) =>
      getWeaponMembersFromAbilityWeaponReference(sbps, weaponReferenceId, ebpsList, weapons),
    );

    for (const weaponMember of weaponMembers) {
      optionalAbilityWeapons.push({
        ...weaponMember,
        num: 0,
        source: "optional_ability",
        sourceAbility: ability,
        abilityCount: weaponMember.num,
        abilityNumShots: ability.numShots ?? null,
      });
    }
  }

  return optionalAbilityWeapons;
};

const findUpgradeByReference = (upgrades: UpgradesType[], reference: unknown) => {
  const upgradeId = getIdFromReference(reference);

  if (!upgradeId) return undefined;

  return upgrades.find((upgrade) => upgrade.id === upgradeId);
};

const getNormalizedUpgradeStateTree = (upgrade: UpgradesType) => {
  return upgrade.actionTreeOpeningBranch?.replace(/\\/g, "/").toLowerCase();
};

const isWeaponUpgrade = (upgrade: UpgradesType) => {
  const stateTree = getNormalizedUpgradeStateTree(upgrade);

  return stateTree === "weapon_upgrade" || getUpgradeStateTreeWeapons(stateTree).length > 0;
};

const getUpgradeInt32Value = (upgrade: UpgradesType, id: string) => {
  return upgrade.customProperties.int32.find(
    (property) => property.id.toUpperCase() === id.toUpperCase(),
  )?.value;
};

const getUpgradePbgidValue = (upgrade: UpgradesType, id: string) => {
  return upgrade.customProperties.pbgid.find(
    (property) => property.id.toUpperCase() === id.toUpperCase(),
  )?.pbg;
};

const getSquadWeaponCarrierCount = (
  sbps: SbpsType,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
) => {
  let weaponCarrierCount = 0;
  let crewDemand = 0;

  for (const loadout of sbps.loadout) {
    const unitEbps = findEbpsByReference(ebpsList, loadout.type);
    if (!unitEbps) continue;

    let num = loadout.num;

    if (crewDemand > 0) {
      num -= crewDemand;
    }

    crewDemand = unitEbps.crew_size;

    const hasUsableWeapon = unitEbps.weaponRef.some((weaponRef) => {
      const weaponEbps = findEbpsByReference(ebpsList, weaponRef.ebp);
      const weapon = weapons.find((gun) => gun.id === weaponEbps?.weaponId);

      if (shouldSkipBaseVehicleHardpointWeapon(unitEbps, weaponRef, weapon)) return false;

      return isDamageDealingWeapon(weapon);
    });

    if (hasUsableWeapon) {
      weaponCarrierCount += Math.max(num, 0);
    }
  }

  return Math.max(weaponCarrierCount, 1);
};

const resolveUpgradeWeaponCount = (
  count: number | undefined,
  sbps: SbpsType,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
) => {
  if (count === undefined) return 1;

  // Relic uses COUNT 0 for some "replace/equip everyone" weapon upgrades.
  if (count === 0) {
    return getSquadWeaponCarrierCount(sbps, ebpsList, weapons);
  }

  return count;
};

type UpgradeWeaponResult = {
  weaponMembers: WeaponMember[];
  replacementCount: number;
};

export type UpgradeWeaponLoadout = {
  upgrade: UpgradesType;
  weapons: WeaponMember[];
  replacementCount: number;
};

const getWeaponsFromSingleUpgrade = (
  sbps: SbpsType,
  upgrade: UpgradesType,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
): {
  weaponMembers: WeaponMember[];
  replacementCount: number;
} => {
  const weaponMembers: WeaponMember[] = [];
  let replacementCount = 0;

  if (!isWeaponUpgrade(upgrade)) {
    return {
      weaponMembers,
      replacementCount,
    };
  }

  const weaponPbg1 = getUpgradePbgidValue(upgrade, "WEAPON_PBG_1");
  const weaponPbg2 = getUpgradePbgidValue(upgrade, "WEAPON_PBG_2");

  const weaponPbg1Count = getUpgradeInt32Value(upgrade, "COUNT");

  const upgradeWeaponRefs = [
    {
      pbg: weaponPbg1,
      count: weaponPbg1Count,
      replacesNormalWeapon: true,
    },
    {
      pbg: weaponPbg2,
      count: 1,
      replacesNormalWeapon: true,
    },
  ];

  for (const upgradeWeaponRef of upgradeWeaponRefs) {
    if (!upgradeWeaponRef.pbg) continue;

    const count = resolveUpgradeWeaponCount(upgradeWeaponRef.count, sbps, ebpsList, weapons);

    if (count <= 0) continue;

    const weaponEbps = findEbpsByReference(ebpsList, upgradeWeaponRef.pbg);
    if (!weaponEbps?.weaponId) continue;

    const weapon = weapons.find((gun) => gun.id === weaponEbps.weaponId);
    if (!isDamageDealingWeapon(weapon)) continue;

    weaponMembers.push(mapWeaponMember(sbps, weaponEbps, weapon, count));

    if (upgradeWeaponRef.replacesNormalWeapon) {
      replacementCount += count;
    }
  }

  const stateTree = getNormalizedUpgradeStateTree(upgrade);
  const mappedStateTreeWeapons = getUpgradeStateTreeWeapons(stateTree);
  for (const mappedWeapon of mappedStateTreeWeapons) {
    const count = resolveUpgradeWeaponCount(mappedWeapon.count, sbps, ebpsList, weapons);

    if (count <= 0) continue;

    const weapon = weapons.find((gun) => gun.id === mappedWeapon.weaponId);
    if (!isDamageDealingWeapon(weapon)) continue;

    const weaponEbps = ebpsList.find((ebps) => ebps.weaponId === mappedWeapon.weaponId);
    if (!weaponEbps) continue;

    weaponMembers.push(mapWeaponMember(sbps, weaponEbps, weapon, count));

    // Important: probably false for vehicle pintles.
    // These are added hardpoint weapons, not replacing the cannon/coax/hull weapon.
  }

  return {
    weaponMembers,
    replacementCount,
  };
};

export const getUpgradeWeaponLoadouts = (
  sbps: SbpsType,
  upgrades: UpgradesType[],
  ebpsList: EbpsType[],
  weapons: WeaponType[],
): UpgradeWeaponLoadout[] => {
  const upgradeWeaponLoadouts: UpgradeWeaponLoadout[] = [];

  for (const upgrade of upgrades) {
    const result = getWeaponsFromSingleUpgrade(sbps, upgrade, ebpsList, weapons);

    if (!result.weaponMembers.length) continue;

    upgradeWeaponLoadouts.push({
      upgrade,
      weapons: result.weaponMembers,
      replacementCount: result.replacementCount,
    });
  }

  return upgradeWeaponLoadouts;
};

const applyWeaponReplacementCount = (weaponCount: number, remainingReplacementCount: number) => {
  if (remainingReplacementCount <= 0) {
    return {
      adjustedWeaponCount: weaponCount,
      remainingReplacementCount,
    };
  }

  const removedCount = Math.min(weaponCount, remainingReplacementCount);

  return {
    adjustedWeaponCount: weaponCount - removedCount,
    remainingReplacementCount: remainingReplacementCount - removedCount,
  };
};

export const getSbpsOptionalUpgradeWeapons = (
  sbps: SbpsType,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
  upgrades: UpgradesType[],
): WeaponMember[] => {
  const optionalUpgradeWeapons: WeaponMember[] = [];

  if (!sbps.upgrades?.length) return optionalUpgradeWeapons;

  for (const upgradeRef of sbps.upgrades) {
    const upgrade = findUpgradeByReference(upgrades, upgradeRef);

    if (!upgrade) continue;

    const result = getWeaponsFromSingleUpgrade(sbps, upgrade, ebpsList, weapons);

    for (const weaponMember of result.weaponMembers) {
      optionalUpgradeWeapons.push({
        ...weaponMember,
        num: 0,
        source: "optional_upgrade",
        sourceUpgrade: upgrade,
        upgradeCount: weaponMember.num,
      });
    }
  }

  return optionalUpgradeWeapons;
};

export const getSbpsWeaponsFromUpgrades = (
  sbps: SbpsType,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
  upgrades: UpgradesType[],
): UpgradeWeaponResult => {
  const upgradeWeapons: WeaponMember[] = [];
  let replacementCount = 0;

  if (!sbps.spawnUpgrades?.length) {
    return {
      weaponMembers: upgradeWeapons,
      replacementCount,
    };
  }

  for (const upgradeRef of sbps.spawnUpgrades) {
    const upgrade = findUpgradeByReference(upgrades, upgradeRef);

    if (!upgrade) continue;

    const result = getWeaponsFromSingleUpgrade(sbps, upgrade, ebpsList, weapons);

    upgradeWeapons.push(...result.weaponMembers);
    replacementCount += result.replacementCount;
  }

  return {
    weaponMembers: upgradeWeapons,
    replacementCount,
  };
};

export const getSbpsWeaponsFromDirectSpawnWeapons = (
  sbps: SbpsType,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
): UpgradeWeaponResult => {
  const spawnWeapons: WeaponMember[] = [];
  let replacementCount = 0;

  if (!sbps.spawnWeapons?.length) {
    return {
      weaponMembers: spawnWeapons,
      replacementCount,
    };
  }

  for (const spawnWeapon of sbps.spawnWeapons) {
    if (!spawnWeapon.pbg) continue;

    const count = spawnWeapon.count ?? 1;
    if (count <= 0) continue;

    const weaponEbps = findEbpsByReference(ebpsList, spawnWeapon.pbg);

    if (!weaponEbps?.weaponId) continue;

    const weapon = weapons.find((gun) => gun.id === weaponEbps.weaponId);

    if (!isDamageDealingWeapon(weapon)) continue;

    spawnWeapons.push(mapWeaponMember(sbps, weaponEbps, weapon, count));

    if (spawnWeapon.replacesNormalWeapon) {
      replacementCount += count;
    }
  }

  return {
    weaponMembers: spawnWeapons,
    replacementCount,
  };
};

export const getSbpsWeapons = (
  sbps: SbpsType,
  ebpsList: EbpsType[],
  weapons: WeaponType[],
  upgrades: UpgradesType[] = [],
) => {
  const loadoutUnit: WeaponMember[] = [];

  const upgradeWeaponResult = upgrades.length
    ? getSbpsWeaponsFromUpgrades(sbps, ebpsList, weapons, upgrades)
    : {
        weaponMembers: [],
        replacementCount: 0,
      };

  const directSpawnWeaponResult = getSbpsWeaponsFromDirectSpawnWeapons(sbps, ebpsList, weapons);

  const spawnedWeaponResult = {
    weaponMembers: [
      ...upgradeWeaponResult.weaponMembers,
      ...directSpawnWeaponResult.weaponMembers,
    ],
    replacementCount:
      upgradeWeaponResult.replacementCount + directSpawnWeaponResult.replacementCount,
  };

  let remainingReplacementCount = spawnedWeaponResult.replacementCount;

  let crew_demand = 0;

  // loop through loadout to get path to unit entity
  for (const loadout of sbps.loadout) {
    const type = loadout.type.split("/");
    const unit_ebps = ebpsList.find((unit) => unit.id == type[type.length - 1]);

    if (!unit_ebps) continue;

    let num = loadout.num;
    if (crew_demand > 0) num -= crew_demand;

    crew_demand = unit_ebps.crew_size;

    // loop through hardpoints get weapon ebps
    for (const weaponRef of unit_ebps.weaponRef) {
      const refPath = weaponRef.ebp.split("/");

      const weapon_ebps = ebpsList.find((wEbp) => wEbp.id == refPath[refPath.length - 1]);

      const weapon = weapons.find((gun) => gun.id == weapon_ebps?.weaponId);

      if (shouldSkipBaseVehicleHardpointWeapon(unit_ebps, weaponRef, weapon)) {
        continue;
      }

      if (!isDamageDealingWeapon(weapon)) continue;

      const replacementResult = applyWeaponReplacementCount(num, remainingReplacementCount);

      const adjustedNum = replacementResult.adjustedWeaponCount;
      remainingReplacementCount = replacementResult.remainingReplacementCount;

      if (adjustedNum <= 0) continue;

      const weaponMember = mapWeaponMember(sbps, unit_ebps, weapon, adjustedNum);
      weaponMember.hardpointIndex = weaponRef.hardpointIndex;
      loadoutUnit.push(weaponMember);
    }

    if (unit_ebps.weaponId != "") {
      // special case (e.g. for hmgs) weapon ebps is referenced directly
      const weapon = weapons.find((gun) => gun.id == unit_ebps.weaponId);

      // ignore loadout when no damage dealing weapon found
      if (!weapon || (weapon as WeaponType).weapon_bag.damage_max == 0) continue;

      const weaponMember = mapWeaponMember(sbps, unit_ebps, weapon, loadout.num);
      loadoutUnit.push(weaponMember);
    }
  }

  loadoutUnit.push(...spawnedWeaponResult.weaponMembers);

  return loadoutUnit;
};

export const getSbpsUpgrades = (sbps: SbpsType, ebpsList: EbpsType[], weapons: WeaponType[]) => {
  const loadoutMember: WeaponMember[] = [];
  const weapon_ebps_list: EbpsType[] = [];

  if (sbps.unitType != "infantry") return [];

  for (const ebps of ebpsList)
    if (
      (sbps.faction == ebps.faction ||
        (sbps.faction.includes("british") && ebps.faction.includes("british"))) &&
      ["rifle", "light_machine_gun", "sub_machine_gun", "infantry_anti_tank_weapon"].includes(
        ebps.unitType,
      ) &&
      !ebps.id.includes("_coaxial") &&
      !ebps.id.includes("_hull") &&
      !ebps.id.includes("_halftrack") &&
      !ebps.id.includes("_kettenkrad")
    )
      weapon_ebps_list.push(ebps);

  // loop through loadout to get path to unit entity
  for (const loadout of sbps.loadout) {
    const type = loadout.type.split("/");
    const unit_ebps = ebpsList.find((unit) => unit.id == type[type.length - 1]);

    if (!unit_ebps) continue;

    for (const weapon_ebps of weapon_ebps_list) {
      // find referenced weapon template
      const weapon = weapons.find((gun) => gun.id == weapon_ebps?.weaponId);

      // ignore loadout when no damage dealing weapon found
      if (!weapon || weapon.weapon_bag.damage_max == 0 || weapon.weapon_bag.accuracy_near >= 1)
        continue;

      const weaponMember = mapWeaponMember(sbps, unit_ebps, weapon, 1);
      loadoutMember.push(weaponMember);
    }
  }
  return loadoutMember;
};

export const getCoverMultiplier = (coverType: string, weaponBag: WeaponStatsType) => {
  const cover = {
    accuracy_multiplier: weaponBag.cover_table_tp_defcover_accuracy_multiplier, // opponent cover penalty
    damage_multiplier: weaponBag.cover_table_tp_defcover_damage_multiplier,
    penetration_multiplier: weaponBag.cover_table_tp_defcover_penetration_multiplier,
  };

  const accuracy_mp = (weaponBag as any)[
    "cover_table_tp_" + coverType + "_cover_accuracy_multiplier"
  ];
  // A zero multiplier is valid, and a missing property must not overwrite
  // the default (especially not with undefined).
  if (Number.isFinite(accuracy_mp)) cover.accuracy_multiplier = accuracy_mp;

  const damage_mp = (weaponBag as any)[
    "cover_table_tp_" + coverType + "_cover_damage_multiplier"
  ];
  if (Number.isFinite(damage_mp)) cover.damage_multiplier = damage_mp;

  const penetration_mp = (weaponBag as any)[
    "cover_table_tp_" + coverType + "_cover_penetration_multiplier"
  ];
  if (Number.isFinite(penetration_mp)) cover.penetration_multiplier = penetration_mp;

  return cover;
};

export const getDefaultWeaponIcon = (parent_folder: string) => {
  const image = "/unitStats/weaponClass/";

  switch (parent_folder) {
    case "sub_machine_gun":
      return image + "m1_thompson_sub_machine_gun.png";
      break;
    case "light_machine_gun":
      return image + "weapon_lmg_mg34.png";
      break;
    case "heavy_machine_gun":
      return image + "hmg_mg42_ger.png";
      break;
    case "rifle":
    case "sidearm":
      return image + "weapon_dp_28_lmg.png";
      break;
    case "grenade":
      return image + "weapon_rifle_grenadier.png";
      break;
    case "heavy_artillery":
      return image + "vehicle_soviet_b4_artillery_gun_symbol.png";
      break;
    case "light_artillery":
      return image + "105mm_howitzer_us.png";
      break;
    case "mortar":
      return image + "mortar.png";
      break;
    case "flamethrower":
      return image + "churchill_crocodile.png";
      break;
    case "anti_tank_gun":
      return image + "at_gun_icn.png";
      break;
    case "infantry_anti_tank_weapon":
      return image + "weapon_m9_bazooka.png";
      break;
    case "tank_gun":
    case "tungsten_round_upgrade":
      return image + "tank_kwk.png";
      break;
    default:
      return image + "placeholder_weapon.png";
  }
};

export const getWeaponDPSData = (units: CustomizableUnit[]) => {
  const dpsSet: any[] = [];

  if (units.length == 0) return dpsSet;

  // we only have two units so we keep it simple -> No generic loop stuff
  if (units[0]) dpsSet[0] = getCombatDps(units[0], units[1], undefined, true);

  if (units[1]) dpsSet[1] = getCombatDps(units[1], units[0], undefined, true);

  return dpsSet;
};

/**
 * Calculate DPS for multiple attacking units against a single target.
 * Used in DPS Compare mode where up to 5 attackers can be compared against one target.
 * @param attackingUnits Array of up to 5 attacking units (can contain undefined)
 * @param targetUnit The target unit being attacked (optional)
 * @returns Array of DPS data arrays, one for each attacker
 */
export const getCompareDpsData = (
  attackingUnits: (CustomizableUnit | undefined)[],
  targetUnit?: CustomizableUnit,
  scatter?: ScatterDpsOptions,
): CoordinatesDPS[][] => {
  const dpsSet: CoordinatesDPS[][] = [];

  for (const attacker of attackingUnits) {
    if (attacker) {
      dpsSet.push(getCombatDps(attacker, targetUnit, scatter));
    } else {
      dpsSet.push([]);
    }
  }

  return dpsSet;
};

// Helper function to get modified hitpoints per entity
export const getModifiedHitpoints = (unit: CustomizableUnit): number => {
  const modifier = unit.custom_modifiers?.hitpoints;
  const vetHealthAddition = getDpsVeterancyEffects(unit).healthAddition;

  if (!modifier?.enabled) {
    return Math.max(unit.hitpoints + vetHealthAddition, 1);
  }

  // Percent/additive changes use the veterancy-adjusted base.
  // Absolute manual values override it instead of gaining extra veterancy HP.
  const baseHitpoints = unit.hitpoints + vetHealthAddition;
  let modifiedHitpoints = baseHitpoints;

  if (modifier.type === "percentage") {
    modifiedHitpoints = baseHitpoints * (1 + modifier.value / 100);
  } else if (modifier.type === "absolute") {
    modifiedHitpoints = modifier.value;
  } else if (modifier.type === "additive") {
    modifiedHitpoints = baseHitpoints + modifier.value;
  }

  return Math.max(modifiedHitpoints, 1);
};

/** COUNT changes the editable loadout itself, so its extra member contributes a
 * normal weapon, HP and a formation slot. Apply only the difference between ranks
 * to preserve manual weapon choices and avoid adding the member twice.
 */
export const setUnitVeterancyLevel = (unit: CustomizableUnit, level: number): void => {
  const previousCount = Math.trunc(getDpsVeterancyEffects(unit).squadCountAddition);
  unit.veterancyLevel = Math.max(0, Math.min(getMaxDpsVeterancyLevel(unit), Math.floor(level)));
  const countChange = Math.trunc(getDpsVeterancyEffects(unit).squadCountAddition) - previousCount;
  if (countChange && ["infantry", "team_weapons"].includes(unit.unit_type)) {
    const normalWeapon = unit.def_weapon_member.find(
      (member) => member.ebps.id === unit.def_member && member.crew_size <= 1,
    );
    if (normalWeapon) {
      const current = unit.weapon_member.find(
        (member) =>
          member.weapon_id === normalWeapon.weapon_id &&
          member.hardpointIndex === normalWeapon.hardpointIndex,
      );
      if (current) current.num = Math.max(0, current.num + countChange);
      else if (countChange > 0) unit.weapon_member.push({ ...normalWeapon, num: countChange });
    }
  }
  updateHealth(unit);
};

/** Model count shared by squad HP and the formation preview, including weapon operators. */
export const getUnitModelCount = (unit: CustomizableUnit): number =>
  unit.unit_type === "infantry" || unit.unit_type === "team_weapons"
    ? unit.weapon_member.reduce(
        (count, member) => count + member.num * Math.max(member.crew_size, 1),
        0,
      )
    : 1;

export const updateHealth = (unit: CustomizableUnit) => {
  unit.health = getModifiedHitpoints(unit) * getUnitModelCount(unit);
};

const getUnitBaseMaxRange = (unit: CustomizableUnit): number => {
  return unit.weapon_member.reduce((maxRange, ldout) => {
    if (ldout.num <= 0) return maxRange;

    return Math.max(maxRange, getUpgradedVehicleWeaponBag(ldout, unit).range_max ?? 0);
  }, 0);
};

export const getUnitModifiedRangeInfo = (unit: CustomizableUnit) => {
  const baseMaxRange = getUnitBaseMaxRange(unit);

  if (baseMaxRange <= 0) {
    return {
      baseMaxRange: 0,
      modifiedMaxRange: 0,
      rangeScale: 1,
      rangeShift: 0,
    };
  }

  const veterancy = getDpsVeterancyEffects(unit);
  // Percentage veterancy bonuses scale breakpoints; flat additions shift them.
  // Find the new maximum across enabled weapons, respecting both bonus types.
  const vetRange = Math.max(
    1,
    ...unit.weapon_member
      .filter((member) => member.num > 0)
      .map(
        (member) =>
          getUpgradedVehicleWeaponBag(member, unit).range_max * veterancy.rangeMultiplier +
          veterancy.rangeAddition,
      ),
  );
  const modifiedMaxRange = applyCustomModifier(vetRange, unit.custom_modifiers?.range, {
    percentMode: "normal",
    min: 1,
  });

  // Manual additive range also shifts the whole range profile; percentage
  // modifiers (and absolute max overrides) scale it instead.
  const isAdditiveRange =
    unit.custom_modifiers?.range?.enabled && unit.custom_modifiers.range.type === "additive";
  return {
    baseMaxRange,
    modifiedMaxRange,
    rangeScale: isAdditiveRange ? 1 : modifiedMaxRange / vetRange,
    rangeShift: isAdditiveRange ? modifiedMaxRange - vetRange : 0,
  };
};

/** Convert a displayed chart distance back to the distance used for weapon stat interpolation.
 * This keeps scatter previews in sync with the graph's manual range scaling/shift.
 */
export const getBaseDistanceForDisplayedRange = (
  unit: CustomizableUnit,
  displayedDistance: number,
): number => {
  const { rangeScale, rangeShift } = getUnitModifiedRangeInfo(unit);
  return (displayedDistance - rangeShift) / rangeScale;
};

/** The forward mapping used by the calculator's weapon-stat hover. */
export const getDisplayedDistanceForBaseRange = (
  unit: CustomizableUnit,
  baseDistance: number,
): number => {
  const { rangeScale, rangeShift } = getUnitModifiedRangeInfo(unit);
  return baseDistance * rangeScale + rangeShift;
};

/** Displayed maximum range for one active weapon, including the same range scaling as the graph. */
export const getDisplayedWeaponMaxRange = (
  unit: CustomizableUnit,
  member: WeaponMember,
): number => {
  const vet = getDpsVeterancyEffects(unit);
  const { rangeScale, rangeShift } = getUnitModifiedRangeInfo(unit);
  const vetMaxRange =
    getUpgradedVehicleWeaponBag(member, unit).range_max * vet.rangeMultiplier + vet.rangeAddition;
  return Math.max(0, vetMaxRange * rangeScale + rangeShift);
};

const getUnitDpsAtBaseDistance = (
  baseDistance: number,
  unit1: CustomizableUnit,
  unit2?: CustomizableUnit,
  displayedDistance = baseDistance,
  scatter?: ScatterDpsOptions,
  assumeAllDefendersInArea = false,
): number => {
  let totalDps = 0;

  unit1.weapon_member.forEach((ldout) => {
    const weapon_member = ldout;

    if (weapon_member.num <= 0) {
      return;
    }

    const veterancy = getDpsVeterancyEffects(unit1);
    const activeBag = getUpgradedVehicleWeaponBag(weapon_member, unit1);
    const baseMaxRange = activeBag.range_max;
    // Apply range bonuses per weapon, not just to the squad's longest-ranged weapon.
    const range_max = Math.max(
      0,
      baseMaxRange * veterancy.rangeMultiplier + veterancy.rangeAddition,
    );
    // Minimum range stays fixed, even with veterancy or manual range modifiers.
    // Use the displayed distance because baseDistance accounts for manual range
    // scaling/shifting, which should affect breakpoints but not minimum range.
    const range_min = activeBag.range_min;

    if (displayedDistance < range_min || baseDistance > range_max) {
      return;
    }

    totalDps += scatter
      ? getSingleWeaponScatterDPS(
          weapon_member,
          baseDistance,
          scatter,
          unit1.is_moving,
          unit2,
          unit1,
          displayedDistance,
        )
      : getSingleWeaponDPS(
          weapon_member,
          baseDistance,
          unit1.is_moving,
          unit2,
          unit1,
          undefined,
          assumeAllDefendersInArea,
          displayedDistance,
        );
  });

  return totalDps;
};

export const getDpsVsHealth = (
  ebps: EbpsType[],
  unit1: CustomizableUnit,
  unit2?: CustomizableUnit,
) => {
  const dpsData: CoordinatesDPS[] = getCombatDps(unit1, unit2, undefined, true);
  let health = unit1.health;

  // compute opponents health
  if (unit2) health = unit2.health;

  for (const dps of dpsData) dps.y = (dps.y / health) * 100;

  return dpsData;
};

export const getCombatDps = (
  unit1: CustomizableUnit,
  unit2?: CustomizableUnit,
  scatter?: ScatterDpsOptions,
  assumeAllDefendersInArea = false,
) => {
  const dpsTotal: CoordinatesDPS[] = [];

  const { modifiedMaxRange, rangeScale, rangeShift } = getUnitModifiedRangeInfo(unit1);

  for (let displayedDistance = 0; displayedDistance <= modifiedMaxRange; displayedDistance++) {
    const baseDistance = (displayedDistance - rangeShift) / rangeScale;

    const dps = getUnitDpsAtBaseDistance(
      baseDistance,
      unit1,
      unit2,
      displayedDistance,
      scatter,
      assumeAllDefendersInArea,
    );

    dpsTotal.push({
      x: displayedDistance,
      y: dps,
    });
  }

  return dpsTotal;
};

const getDpsByDistance = (distance = 0, unit1: CustomizableUnit, unit2?: CustomizableUnit) => {
  const { rangeScale, rangeShift } = getUnitModifiedRangeInfo(unit1);

  const baseDistance = (distance - rangeShift) / rangeScale;

  const dps = getUnitDpsAtBaseDistance(baseDistance, unit1, unit2, distance);

  return Math.floor(dps);
};

// sums up two dps lines
export const addDpsData = (dps1: CoordinatesDPS[], dps2: CoordinatesDPS[]) => {
  if (dps1.length == 0) return dps2;
  // set with {x,y} touples
  const newSet: CoordinatesDPS[] = [];

  let ind_2 = 0; // loop only once through second line
  for (let ind_1 = 0; ind_1 < dps1.length; ind_1++) {
    const point1 = dps1[ind_1];

    for (ind_2; ind_2 < dps2.length; ind_2++) {
      const point2 = dps2[ind_2];

      if (ind_2 >= dps1.length) {
        newSet.push(point2);
        continue;
      }

      // ideal case. Both weapons address the same range. simply merge
      // and check the next points.
      if (point1.x == point2.x || point1.x < point2.x) {
        newSet.push(mergePoints(point1, point2));
        if (point1.x == point2.x) ind_2++;
        break;
      }

      // merge into range of weapon2
      if (point1.x > point2.x) newSet.push(mergePoints(point2, point1));
    }
    // simply add DPS point when first series is outranging second series
    if (ind_1 >= dps2.length) newSet.push(dps1[ind_1]);
  }
  // if the second weapon have higher range
  // add this points also

  if (dps2.length > dps1.length)
    for (let ind_2 = dps1.length; ind_2 < dps2.length; ind_2++) newSet.push(dps2[ind_2]);

  return newSet;
};

export const mergePoints = (xPoint: CoordinatesDPS, yPoint: CoordinatesDPS) => {
  return { x: xPoint.x, y: xPoint.y + yPoint.y };
};

export type { WeaponMember, CustomizableUnit, CoordinatesDPS };
