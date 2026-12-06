import React, { useState, useEffect } from "react";
import {
  Modal,
  Stack,
  Group,
  Text,
  NumberInput,
  Switch,
  Select,
  Button,
  Grid,
  Divider,
  Tooltip,
  Badge,
  Card,
} from "@mantine/core";
import { IconSettings, IconRefresh } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import {
  CustomModifiers,
  CustomModifier,
  CustomModifierType,
  CustomizableUnit,
  createDefaultCustomModifiers,
} from "../../../src/unitStats/dpsCommon";
import {
  getDpsVeterancyEffects,
  getMaxDpsVeterancyLevel,
} from "../../../src/unitStats/dpsVeterancy";
import {
  humanizeVeterancyModifierId,
  formatVeterancyAttackSpeed,
} from "./veterancyModifierDisplay";
import { getPassiveAccuracyMultiplier } from "../../../src/unitStats/passiveCombatEffects";

/** Compare shows modifiers relevant to the unit's role; VS shows both roles. */
export type CustomModifierScope = "all" | "offensive" | "defensive";

interface CustomConfigModalProps {
  opened: boolean;
  onClose: () => void;
  customModifiers: CustomModifiers;
  onModifiersChange: (modifiers: CustomModifiers) => void;
  unit?: CustomizableUnit; // Used only to display read-only, automatically applied vet effects.
  unitName?: string;
  unitColor?: string;
  modifierScope?: CustomModifierScope;
  patchSelector?: React.ReactNode;
}

type PercentStackMode = "normal" | "inverse";
const combinePercentageModifiers = (values: number[], mode: PercentStackMode): number => {
  const finalMultiplier = values.reduce((current, value) => {
    const decimal = value / 100;
    return mode === "inverse" ? current * (1 - decimal) : current * (1 + decimal);
  }, 1);
  return mode === "inverse" ? (1 - finalMultiplier) * 100 : (finalMultiplier - 1) * 100;
};

interface StatConfig {
  key: keyof CustomModifiers;
  label: string;
  description: string;
  unit: string;
  percentStackMode: PercentStackMode;
  percentMin: number;
  percentMax: number;
  percentStep: number;
  absoluteMin: number;
  absoluteMax?: number;
  absoluteStep: number;
  percentageOnly?: boolean;
  lowerIsBetter?: boolean;
  localized?: boolean;
  supportsAdditive?: boolean;
  additiveMin?: number;
  additiveMax?: number;
  additiveStep?: number;
}
const normalPercentConfig = {
  percentStackMode: "normal" as const,
  percentMin: -100,
  percentMax: 500,
  percentStep: 5,
};
const inversePercentConfig = {
  percentStackMode: "inverse" as const,
  percentMin: -500,
  percentMax: 100,
  percentStep: 5,
};
const defaultAbsoluteConfig = { absoluteMin: 0, absoluteStep: 0.1 };
const statConfigs: StatConfig[] = [
  {
    key: "accuracy",
    label: "Accuracy",
    description: "Hit chance modifier - affects how often shots connect with targets",
    unit: "%",
    ...normalPercentConfig,
    absoluteMin: 0,
    absoluteStep: 0.05,
  },
  {
    key: "damage",
    label: "Damage",
    description: "Damage per shot modifier - affects raw damage output",
    unit: "dmg",
    ...normalPercentConfig,
    ...defaultAbsoluteConfig,
    supportsAdditive: true,
    additiveStep: 0.1,
  },
  {
    key: "penetration",
    label: "Penetration",
    description: "Armor penetration modifier - affects damage vs armored targets",
    unit: "pen",
    ...normalPercentConfig,
    ...defaultAbsoluteConfig,
  },
  {
    key: "cooldownReload",
    label: "Rate of Fire",
    description:
      "Cooldown and Reload modifier - affects how fast weapons fire, do not add together",
    unit: "rpm",
    ...inversePercentConfig,
    ...defaultAbsoluteConfig,
  },
  {
    key: "overallAttackSpeed",
    label: "Overall Attack Speed",
    description:
      "Time between burst modifier - affects how fast weapons fire, do not add together",
    unit: "mult",
    ...inversePercentConfig,
    ...defaultAbsoluteConfig,
  },
  {
    key: "reload",
    label: "Reload",
    description: "Reload modifier - affects how fast weapons fire, do not add together",
    unit: "seconds",
    ...inversePercentConfig,
    ...defaultAbsoluteConfig,
  },
  {
    key: "burstLength",
    label: "Burst Length",
    description: "Duration of burst - affects how fast weapons fire",
    unit: "seconds",
    ...normalPercentConfig,
    ...defaultAbsoluteConfig,
  },
  {
    key: "burstShots",
    label: "Rounds per Burst",
    description: "Rounds per burst modifier - affects how many shots are fired per burst",
    unit: "shots",
    ...normalPercentConfig,
    ...defaultAbsoluteConfig,
  },
  {
    key: "range",
    label: "Range",
    description: "Weapon range modifier - affects how far weapons can fire",
    unit: "range",
    ...normalPercentConfig,
    absoluteMin: 0,
    absoluteStep: 1,
    supportsAdditive: true,
    additiveStep: 1,
  },
  {
    key: "armor",
    label: "Armor",
    description: "Target armor value - affects penetration calculations and damage reduction",
    unit: "armor",
    ...normalPercentConfig,
    ...defaultAbsoluteConfig,
    supportsAdditive: true,
    additiveStep: 0.1,
  },
  {
    key: "hitpoints",
    label: "Hit Points",
    description: "Unit health value - affects how much damage the unit can take before dying",
    unit: "HP",
    ...normalPercentConfig,
    absoluteMin: 0,
    absoluteStep: 5,
    supportsAdditive: true,
    additiveStep: 5,
  },
  {
    key: "receivedAccuracy",
    label: "",
    description: "",
    unit: "%",
    ...inversePercentConfig,
    ...defaultAbsoluteConfig,
    percentageOnly: true,
    localized: true,
  },
  {
    key: "receivedDamage",
    label: "",
    description: "",
    unit: "%",
    ...inversePercentConfig,
    ...defaultAbsoluteConfig,
    percentageOnly: true,
    localized: true,
  },
  {
    key: "scatterAccuracy",
    label: "",
    description: "",
    unit: "%",
    ...inversePercentConfig,
    ...defaultAbsoluteConfig,
    percentageOnly: true,
    localized: true,
  },
];

/** The current manual defensive controls. Everything else adjusts the shooting weapon. */
const defensiveModifierKeys = new Set<keyof CustomModifiers>([
  "armor",
  "hitpoints",
  "receivedAccuracy",
  "receivedDamage",
]);
const compareOnlyModifierKeys = new Set<keyof CustomModifiers>(["scatterAccuracy"]);

const filterStatConfigs = (scope: CustomModifierScope): StatConfig[] => {
  if (scope === "all") return statConfigs.filter(({ key }) => !compareOnlyModifierKeys.has(key));
  return statConfigs.filter(({ key }) =>
    scope === "defensive" ? defensiveModifierKeys.has(key) : !defensiveModifierKeys.has(key),
  );
};

const approxEqual = (a: number, b: number) => Math.abs(a - b) < 0.0000001;
const formatNumber = (value: number) => Number(value.toFixed(3)).toString();
const formatPercent = (multiplier: number, reduction = false) => {
  const percent = (multiplier - 1) * 100 * (reduction ? -1 : 1);
  return `${percent > 0 ? "+" : ""}${formatNumber(percent)}%`;
};
const formatDelta = (value: number) => `${value > 0 ? "+" : ""}${formatNumber(value)}`;
const formatMultiplier = (value: number) => `×${formatNumber(value)}`;

type VetBadge = { id: string; value: string };

// Combine identical properties across the selected ranks before showing badges.
// Ordinary modifiers multiply, while flat additions and MULT_ADD values add.
// This is display-only: the DPS calculator still handles the effects separately.
const additiveVetIds = new Set([
  "WEAPON_DAMAGE_ADDITION_MODIFIER",
  "HEALTH_MODIFIER_ADDITION",
  "WEAPON_RANGE_MODIFIER",
  "UNIT_SIGHT_MODIFIER",
  "DETECTION_VISION_MODIFIER",
  "DETECTION_VISION_MODIFIER_SQUAD",
  "REINFORCE_RADIUS_MODIFIER",
  "HORIZONTAL_TRAVERSE_RADIUS_MODIFIER",
  "WEAPON_HORIZONTAL_TRAVERSE_MODIFIER",
]);

const combineVetBonuses = (bonuses: VetBadgeValue[]): VetBadgeValue[] => {
  const combined = new Map<string, number>();
  for (const { id, value } of bonuses) {
    if (!Number.isFinite(value)) continue;
    const propertyId = id.toUpperCase();
    const previous = combined.get(propertyId);
    if (previous === undefined) {
      combined.set(propertyId, value);
    } else {
      const isAdditive =
        additiveVetIds.has(propertyId) ||
        propertyId.includes("ADDITION") ||
        propertyId.includes("ADDITIVE") ||
        propertyId.endsWith("_MULT_ADD");
      combined.set(propertyId, isAdditive ? previous + value : previous * value);
    }
  }
  return Array.from(combined, ([id, value]) => ({ id, value }));
};

// Avoid exposing floating-point artifacts after combining e.g. 0.9 × 0.85.
const formatRawVetValue = (value: number) => Number(value.toPrecision(12)).toString();
type VetBadgeValue = { id: string; value: number };

// These raw IDs are displayed by their existing editable controls.
// IDs without a matching control remain visible with their full property names.
const inlineVetModifierIds = new Map<string, keyof CustomModifiers>([
  ["WEAPON_ACCURACY_MODIFIER", "accuracy"],
  ["WEAPON_SCATTER", "scatterAccuracy"],
  ["WEAPON_MOVING_ACCURACY_MODIFIER", "accuracy"],
  ["WEAPON_DAMAGE_MODIFIER", "damage"],
  ["WEAPON_DAMAGE_ADDITION_MODIFIER", "damage"],
  ["WEAPON_PENETRATION_MODIFIER", "penetration"],
  ["WEAPON_OVERALL_ATTACK_SPEED", "overallAttackSpeed"],
  ["WEAPON_OVERALL_ATTACK_SPEED_MULT_ADD", "overallAttackSpeed"],
  ["WEAPON_BURST_DURATION_MODIFIER", "burstLength"],
  ["WEAPON_BURST_RATE_OF_FIRE_MODIFIER", "burstShots"],
  ["HEALTH_MODIFIER_ADDITION", "hitpoints"],
  ["RECEIVED_ACCURACY_MODIFIER", "receivedAccuracy"],
  ["RECEIVED_DAMAGE_MODIFIER", "receivedDamage"],
  ["FRONT_ARMOR_ADDITION", "armor"],
  ["WEAPON_RANGE_MULTIPLICATION_MODIFIER", "range"],
  ["WEAPON_RANGE_MODIFIER", "range"],
]);
const simulatedVetModifierIds = new Set(inlineVetModifierIds.keys());

export const CustomConfigModal: React.FC<CustomConfigModalProps> = ({
  opened,
  onClose,
  customModifiers,
  onModifiersChange,
  unit,
  unitName,
  unitColor,
  modifierScope = "all",
  patchSelector,
}) => {
  const { t } = useTranslation("explorer");
  const [localModifiers, setLocalModifiers] = useState<CustomModifiers>(() => ({
    ...createDefaultCustomModifiers(),
    ...customModifiers,
  }));

  // Clean up unit name display
  const displayUnitName = unitName && unitName !== "No text found" ? unitName : "Unit";

  useEffect(() => {
    setLocalModifiers({ ...createDefaultCustomModifiers(), ...customModifiers });
  }, [customModifiers]);

  const selectedVet = Math.max(
    0,
    Math.min(getMaxDpsVeterancyLevel(unit), Math.floor(Number(unit?.veterancyLevel ?? 0) || 0)),
  );
  const vet = getDpsVeterancyEffects(unit);
  const passiveReceivedDamage = unit?.passiveReceivedDamageMultiplier ?? 1;
  const ranks = [
    unit?.sbps?.veterancyInfo?.one,
    unit?.sbps?.veterancyInfo?.two,
    unit?.sbps?.veterancyInfo?.three,
    unit?.sbps?.veterancyInfo?.four,
  ];
  const rawBonuses = ranks.slice(0, selectedVet).flatMap((rank) => rank?.modifiers ?? []);
  const visibleStatConfigs = filterStatConfigs(modifierScope);
  const visibleModifierKeys = new Set(visibleStatConfigs.map(({ key }) => key));
  const remainingBonuses = combineVetBonuses(
    rawBonuses.filter((entry) => {
      const key = inlineVetModifierIds.get(entry.id.toUpperCase());
      return !key || !visibleModifierKeys.has(key);
    }),
  );
  // Preserve the exact contributing property IDs in the attack-speed badge.
  const attackSpeedSources = [
    "WEAPON_OVERALL_ATTACK_SPEED",
    "WEAPON_OVERALL_ATTACK_SPEED_MULT_ADD",
  ].filter((id) => rawBonuses.some((entry) => entry.id.toUpperCase() === id));

  // Automatic effects are read-only; manual values stay separate to avoid double-counting.
  // Burst rate uses the existing Rounds per Burst row in the interface, but is
  // still applied as a rate modifier by the calculator.
  const vetLabels: Partial<Record<keyof CustomModifiers, VetBadge[]>> = {
    scatterAccuracy: !approxEqual(vet.scatterMultiplier, 1)
      ? [{ id: "WEAPON_SCATTER", value: formatPercent(vet.scatterMultiplier, true) }]
      : [],
    accuracy: [
      ...(unit?.rangerFireOnMove ? [{ id: "RANGER_FIRE_ON_MOVE_PASSIVE", value: "+20%" }] : []),
      ...(!approxEqual(vet.accuracyMultiplier, 1)
        ? [{ id: "WEAPON_ACCURACY_MODIFIER", value: formatPercent(vet.accuracyMultiplier) }]
        : []),
      ...(!approxEqual(vet.movingAccuracyMultiplier, 1)
        ? [
            {
              id: "WEAPON_MOVING_ACCURACY_MODIFIER",
              value: formatPercent(vet.movingAccuracyMultiplier),
            },
          ]
        : []),
    ],
    damage: [
      ...(!approxEqual(vet.damageMultiplier, 1)
        ? [{ id: "WEAPON_DAMAGE_MODIFIER", value: formatPercent(vet.damageMultiplier) }]
        : []),
      ...(vet.damageAddition !== 0
        ? [{ id: "WEAPON_DAMAGE_ADDITION_MODIFIER", value: formatDelta(vet.damageAddition) }]
        : []),
    ],
    penetration: !approxEqual(vet.penetrationMultiplier, 1)
      ? [{ id: "WEAPON_PENETRATION_MODIFIER", value: formatPercent(vet.penetrationMultiplier) }]
      : [],
    overallAttackSpeed: !approxEqual(vet.attackTimeMultiplier, 1)
      ? [
          {
            id: attackSpeedSources.join(" + ") || "WEAPON_OVERALL_ATTACK_SPEED",
            value: formatVeterancyAttackSpeed(vet.attackTimeMultiplier),
          },
        ]
      : [],
    burstLength: !approxEqual(vet.burstDurationMultiplier, 1)
      ? [
          {
            id: "WEAPON_BURST_DURATION_MODIFIER",
            value: formatMultiplier(vet.burstDurationMultiplier),
          },
        ]
      : [],
    burstShots: !approxEqual(vet.burstRateMultiplier, 1)
      ? [
          {
            id: "WEAPON_BURST_RATE_OF_FIRE_MODIFIER",
            value: formatPercent(vet.burstRateMultiplier),
          },
        ]
      : [],
    range: [
      ...(!approxEqual(vet.rangeMultiplier, 1)
        ? [
            {
              id: "WEAPON_RANGE_MULTIPLICATION_MODIFIER",
              value: formatMultiplier(vet.rangeMultiplier),
            },
          ]
        : []),
      ...(vet.rangeAddition !== 0
        ? [{ id: "WEAPON_RANGE_MODIFIER", value: formatDelta(vet.rangeAddition) }]
        : []),
    ],
    armor:
      vet.frontArmorAddition !== 0
        ? [{ id: "FRONT_ARMOR_ADDITION", value: formatDelta(vet.frontArmorAddition) }]
        : [],
    hitpoints:
      vet.healthAddition !== 0
        ? [{ id: "HEALTH_MODIFIER_ADDITION", value: formatDelta(vet.healthAddition) }]
        : [],
    receivedAccuracy: !approxEqual(vet.receivedAccuracyMultiplier, 1)
      ? [
          {
            id: "RECEIVED_ACCURACY_MODIFIER",
            value: formatPercent(vet.receivedAccuracyMultiplier, true),
          },
        ]
      : [],
    receivedDamage: [
      ...(!approxEqual(passiveReceivedDamage, 1)
        ? [{ id: "PASSIVE_DAMAGE_REDUCTION", value: formatPercent(passiveReceivedDamage, true) }]
        : []),
      ...(!approxEqual(vet.receivedDamageMultiplier, 1)
        ? [
            {
              id: "RECEIVED_DAMAGE_MODIFIER",
              value: formatPercent(vet.receivedDamageMultiplier, true),
            },
          ]
        : []),
    ],
  };

  const handleModifierChange = (
    statKey: keyof CustomModifiers,
    field: keyof CustomModifier,
    value: any,
  ) => {
    const newModifiers = {
      ...localModifiers,
      [statKey]: { ...localModifiers[statKey], [field]: value },
    };
    setLocalModifiers(newModifiers);
    onModifiersChange(newModifiers);
  };

  const handleReset = () => {
    const resetModifiers = createDefaultCustomModifiers();
    setLocalModifiers(resetModifiers);
    onModifiersChange(resetModifiers);
  };

  const getPercentageValues = (modifier: CustomModifier): number[] => {
    if (Array.isArray(modifier.percentageValues)) return modifier.percentageValues;
    // Backwards compatibility with old saved/current modifiers.
    if (modifier.type === "percentage" && modifier.value !== 0) return [modifier.value];
    return [];
  };

  const automaticTotals: Partial<
    Record<keyof CustomModifiers, { multiplier?: number; addition?: number }>
  > = {
    accuracy: {
      multiplier:
        vet.accuracyMultiplier *
        getPassiveAccuracyMultiplier(unit) *
        (unit?.is_moving ? vet.movingAccuracyMultiplier : 1),
    },
    scatterAccuracy: { multiplier: vet.scatterMultiplier },
    damage: { multiplier: vet.damageMultiplier, addition: vet.damageAddition },
    penetration: { multiplier: vet.penetrationMultiplier },
    overallAttackSpeed: { multiplier: vet.attackTimeMultiplier },
    burstLength: { multiplier: vet.burstDurationMultiplier },
    burstShots: { multiplier: vet.burstRateMultiplier },
    range: { multiplier: vet.rangeMultiplier, addition: vet.rangeAddition },
    armor: { addition: vet.frontArmorAddition },
    hitpoints: { addition: vet.healthAddition },
    receivedAccuracy: { multiplier: vet.receivedAccuracyMultiplier },
    receivedDamage: { multiplier: passiveReceivedDamage * vet.receivedDamageMultiplier },
  };

  const getTotalModifier = (modifier: CustomModifier, config: StatConfig): CustomModifier => {
    const { multiplier = 1, addition = 0 } = automaticTotals[config.key] ?? {};
    if (modifier.enabled && modifier.type === "absolute") {
      const base = Math.max(0, modifier.value);
      if (config.key === "overallAttackSpeed") return { ...modifier, value: base * multiplier };
      if (config.key === "armor") return { ...modifier, value: Math.max(0, base + addition) };
      return modifier;
    }
    if (modifier.enabled && modifier.type === "additive") {
      return approxEqual(multiplier, 1)
        ? { ...modifier, value: modifier.value + addition }
        : modifier;
    }
    if (!modifier.enabled && approxEqual(multiplier, 1)) {
      return addition !== 0
        ? { type: "additive", value: addition, enabled: true }
        : { ...modifier, enabled: false };
    }
    const manual = modifier.enabled
      ? combinePercentageModifiers(getPercentageValues(modifier), config.percentStackMode)
      : 0;
    const inverse = config.percentStackMode === "inverse";
    const combined = multiplier * (1 + (inverse ? -manual : manual) / 100);
    return {
      type: "percentage",
      value: (combined - 1) * (inverse ? -100 : 100),
      enabled: true,
    };
  };

  const getDisplayValue = (modifier: CustomModifier) => {
    if (!modifier.enabled) return "Default";
    if (modifier.type === "percentage") {
      return `${modifier.value >= 0 ? "+" : ""}${Math.round(modifier.value * 100) / 100}%`;
    }
    if (modifier.type === "additive") return `${modifier.value >= 0 ? "+" : ""}${modifier.value}`;
    return formatRawVetValue(modifier.value);
  };

  const patchModifier = (statKey: keyof CustomModifiers, patch: Partial<CustomModifier>) => {
    const newModifiers = {
      ...localModifiers,
      [statKey]: { ...localModifiers[statKey], ...patch },
    };
    setLocalModifiers(newModifiers);
    onModifiersChange(newModifiers);
  };

  const handlePercentageEntryChange = (
    config: StatConfig,
    index: number,
    rawValue: string | number,
  ) => {
    const modifier = localModifiers[config.key];
    const nextValues = [...getPercentageValues(modifier)];
    // Emptying an existing box removes that entry.
    if (rawValue === "") nextValues.splice(index, 1);
    else if (typeof rawValue === "number" && Number.isFinite(rawValue))
      nextValues[index] = rawValue;
    else return;
    const collapsedValue = combinePercentageModifiers(nextValues, config.percentStackMode);
    patchModifier(config.key, { percentageValues: nextValues, value: collapsedValue });
  };

  const handleTypeChange = (config: StatConfig, type: CustomModifierType) => {
    patchModifier(config.key, {
      type,
      value: 0,
      percentageValues: type === "percentage" ? [] : undefined,
    });
  };

  const getValueColor = (modifier: CustomModifier, config: StatConfig) => {
    if (!modifier.enabled) return "gray";
    if (modifier.type === "percentage") {
      const benefit = config.lowerIsBetter ? -modifier.value : modifier.value;
      if (benefit > 0) return "green";
      if (benefit < 0) return "red";
    }
    return "blue";
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Group gap="sm">
          <IconSettings size={20} />
          <h3 style={{ margin: 0, fontWeight: 600 }}>Custom Configuration</h3>
          <Badge size="lg" variant="light" color={unitColor}>
            {displayUnitName}
          </Badge>
        </Group>
      }
      size="lg"
      centered
    >
      <Stack gap="md">
        {patchSelector}
        {selectedVet > 0 && remainingBonuses.length > 0 && (
          <Group gap={6} wrap="wrap">
            {remainingBonuses.map(({ id, value }) => (
              <Badge
                key={id}
                size="sm"
                color={simulatedVetModifierIds.has(id.toUpperCase()) ? "yellow" : "gray"}
                variant="outline"
                style={{
                  height: "auto",
                  maxWidth: "100%",
                  padding: "0px 5px",
                  textTransform: "none",
                }}
                styles={{
                  label: {
                    whiteSpace: "normal",
                    overflowWrap: "anywhere",
                    overflow: "visible",
                    textOverflow: "clip",
                    textAlign: "left",
                  },
                }}
              >
                ★ {humanizeVeterancyModifierId(id)}: {formatRawVetValue(value)}
              </Badge>
            ))}
          </Group>
        )}
        <Divider />
        {visibleStatConfigs.map((config) => {
          const modifier = localModifiers[config.key];
          const totalModifier = getTotalModifier(modifier, config);
          const percentageValues = getPercentageValues(modifier);
          const vetTags = vetLabels[config.key] ?? [];
          return (
            <Card key={config.key} p="sm" withBorder>
              <Grid align="center">
                {/* First row: Label */}
                <Grid.Col span={{ base: 6, sm: 3 }}>
                  <Stack gap={4}>
                    <Tooltip
                      label={
                        config.localized
                          ? t(`dpsCompareUi.modifiers.${config.key}Help`, {
                              defaultValue: t(`dpsCompareUi.modifiers.${config.key}`),
                            })
                          : config.description
                      }
                      multiline
                      w={250}
                    >
                      <Text fw={500} style={{ cursor: "pointer" }}>
                        {config.localized
                          ? t(`dpsCompareUi.modifiers.${config.key}`)
                          : config.label}
                      </Text>
                    </Tooltip>
                    {vetTags.length > 0 && (
                      <Group gap={4} wrap="wrap">
                        {vetTags.map(({ id, value }, index) => (
                          <Tooltip key={`${id}-${index}`} label={humanizeVeterancyModifierId(id)}>
                            <Badge
                              size="xs"
                              color="yellow"
                              variant="light"
                              style={{ textTransform: "none" }}
                            >
                              ★ {value}
                            </Badge>
                          </Tooltip>
                        ))}
                      </Group>
                    )}
                  </Stack>
                </Grid.Col>
                {/* First row: Badge and Toggle */}
                <Grid.Col span={{ base: 6, sm: 3 }}>
                  <Group gap="xs" align="center" justify="flex-end">
                    <Badge
                      size="md"
                      variant="light"
                      color={getValueColor(totalModifier, config)}
                      data-testid={`dps-modifier-total-${config.key}`}
                    >
                      {getDisplayValue(totalModifier)}
                    </Badge>
                    <Tooltip label={modifier.enabled ? "Disable modifier" : "Enable modifier"}>
                      <Switch
                        checked={modifier.enabled}
                        onChange={(event) =>
                          handleModifierChange(config.key, "enabled", event.currentTarget.checked)
                        }
                        size="sm"
                      />
                    </Tooltip>
                  </Group>
                </Grid.Col>
                {/* New defensive modifiers only use percentage stacking. */}
                {!config.percentageOnly && (
                  <Grid.Col span={{ base: 6, sm: 3 }}>
                    <Select
                      value={modifier.type}
                      onChange={(value) => handleTypeChange(config, value as CustomModifierType)}
                      data={[
                        { value: "percentage", label: "Percentage" },
                        { value: "absolute", label: "Absolute" },
                        ...(config.supportsAdditive
                          ? [{ value: "additive", label: "Add/Subtract" }]
                          : []),
                      ]}
                      disabled={!modifier.enabled}
                      size="sm"
                      allowDeselect={false}
                    />
                  </Grid.Col>
                )}
                {/* Second row on mobile: Number Input */}
                <Grid.Col span={{ base: 6, sm: config.percentageOnly ? 6 : 3 }}>
                  {modifier.type === "percentage" ? (
                    <Group
                      gap={4}
                      wrap="nowrap"
                      style={{ overflowX: "auto", maxWidth: "100%", paddingBottom: 4 }}
                    >
                      {[...percentageValues, undefined].map((entryValue, index) => (
                        <NumberInput
                          key={index}
                          value={entryValue ?? ""}
                          onChange={(value) => handlePercentageEntryChange(config, index, value)}
                          disabled={!modifier.enabled}
                          placeholder={index === percentageValues.length ? "+%" : "±%"}
                          size="sm"
                          step={config.percentStep}
                          min={config.percentMin}
                          max={config.percentMax}
                          hideControls
                          w={48}
                          styles={{
                            root: { flex: "0 0 36px" },
                            input: {
                              paddingInline: 1,
                              textAlign: "center",
                              height: 28,
                              minHeight: 28,
                              fontSize: 12,
                            },
                          }}
                        />
                      ))}
                    </Group>
                  ) : (
                    <NumberInput
                      value={modifier.value}
                      onChange={(value) =>
                        handleModifierChange(
                          config.key,
                          "value",
                          typeof value === "number" ? value : 0,
                        )
                      }
                      disabled={!modifier.enabled}
                      placeholder={
                        modifier.type === "additive" ? `± ${config.unit}` : config.unit
                      }
                      size="sm"
                      step={
                        modifier.type === "additive"
                          ? (config.additiveStep ?? config.absoluteStep)
                          : config.absoluteStep
                      }
                      min={modifier.type === "additive" ? config.additiveMin : config.absoluteMin}
                      max={
                        modifier.type === "additive"
                          ? config.additiveMax
                          : (config.absoluteMax ?? undefined)
                      }
                      w={{ base: "100%", sm: 80 }}
                    />
                  )}
                </Grid.Col>
              </Grid>
            </Card>
          );
        })}
        <Divider />
        <Group justify="space-between">
          <Button variant="default" leftSection={<IconRefresh size={16} />} onClick={handleReset}>
            Reset custom values
          </Button>
          <Button variant="default" onClick={onClose}>
            Close
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
