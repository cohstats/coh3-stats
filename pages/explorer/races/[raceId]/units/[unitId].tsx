import { GetStaticPaths, GetStaticProps, NextPage } from "next";
import Head from "next/head";
import { generateNextSeo } from "next-seo/pages";
import Error from "next/error";
import { IconExternalLink } from "@tabler/icons-react";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Card,
  Container,
  Flex,
  Grid,
  Group,
  List,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  AbilitiesType,
  EbpsType,
  getResolvedAbilities,
  getResolvedConstruction,
  getResolvedUpgrades,
  isFinalStandUnit,
  isFinalStandEnemyUnit,
  getSquadTotalCost,
  getSquadTotalUpkeepCost,
  omitSquadFormation,
  ResourceValues,
  SbpsType,
  UpgradesType,
  WeaponType,
} from "../../../../../src/unitStats";
import {
  UnitDescriptionCard,
  UnitIcon,
} from "../../../../../components/unit-cards/unit-description-card";
import FactionIcon from "../../../../../components/faction-icon";
import { raceType } from "../../../../../src/coh3/coh3-types";
import { localizedNames } from "../../../../../src/coh3/coh3-data";
import {
  ReinforceCostCard,
  UnitCostCard,
} from "../../../../../components/unit-cards/unit-cost-card";
import {
  ConstructableCard,
  UnitUpgradeCard,
} from "../../../../../components/unit-cards/unit-upgrade-card";
import type { UnitUpgradeDisplayRequirement } from "../../../../../components/unit-cards/unit-upgrade-card";
import { VeterancyCard } from "../../../../../components/unit-cards/veterancy-card";
import { FormationCard } from "../../../../../components/unit-cards/formation-card";
import { WeaponLoadoutCardView } from "../../../../../components/unit-cards/weapon-loadout-card";
import { HitpointCard } from "../../../../../components/unit-cards/hitpoints-card";
import { UnitSquadCard } from "../../../../../components/unit-cards/unit-squad-card";
import {
  UnitSectionNav,
  UnitSectionNavItem,
  unitSectionClassName,
} from "../../../../../components/unit-cards/unit-section-nav";
import { getIconsPathOnCDN, roundToDecimals } from "../../../../../src/utils";
import {
  generateKeywordsString,
  generateLanguageAlternates,
  getLocalizedUrl,
} from "../../../../../src/seo-utils";
import { getMappings } from "../../../../../src/unitStats/mappings";
import { getFormationData } from "../../../../../src/unitStats/mappingFormations";
import {
  getSquadFormationPreview,
  type SquadFormationPreview,
} from "../../../../../src/unitStats/formationPreview";
import {
  getSbpsWeapons,
  getUpgradeWeaponLoadouts,
  UpgradeWeaponLoadout,
  WeaponMember,
} from "../../../../../src/unitStats/dpsCommon";
import { useEffect } from "react";
import { AnalyticsExplorerUnitDetailsView } from "../../../../../src/firebase/analytics";
import { getUnitStatsCOH3Descriptions } from "../../../../../src/unitStats/descriptions";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { useTranslation } from "next-i18next/pages";
import config from "../../../../../config";
import {
  getDPSCalculatorRoute,
  getExplorerFactionRoute,
  getExplorerFactionUnitsRoute,
  getExplorerFsRoute,
  getExplorerFsUnitsRoute,
  getExplorerUnitRoute,
  getExplorerRoute,
} from "../../../../../src/routes";
import PageJsonLd from "../../../../../components/page-json-ld";
import Link from "next/link";
import { ExplorerPatchSelector } from "../../../../../components/explorer-patch-selector";
import { getExplorerPatchRoute } from "../../../../../src/explorer/explorerPatch";
import { getDpsData } from "../../../../../src/unitStats/dpsData.server";
import ImageWithFallback, { symbolPlaceholder } from "../../../../../components/placeholders";
import IngameTipCard, { IngameTipCardTip } from "../../../../../components/ingame-tip-card";
import { getIngameTips } from "../../../../../src/explorer/ingame-tips/ingame-tips";
import { getWikiTipHref } from "../../../../../src/wiki/tips/wiki-tips";
import {
  filterIngameTipsForUnit,
  isEngineerUnit,
} from "../../../../../src/explorer/ingame-tips/ingame-tips-units";

type AbilityWeaponLoadout = {
  ability: AbilitiesType;
  weapons: AbilityWeaponMember[];
  numShots: number | null;
};

type AbilityWeaponMember = {
  weapon_id: string;
  weapon: WeaponType;
  num: number;
};

interface UnitDetailProps {
  patch: string;
  raceId: raceType;
  unitId: string;
  calculatedData:
    | {
        resolvedSquad: SbpsType;
        totalCost: ResourceValues;
        totalUpkeepCost: ResourceValues;
        squadWeapons: WeaponMember[];
        upgradeWeaponLoadouts: UpgradeWeaponLoadout[];
        abilityWeaponLoadouts: AbilityWeaponLoadout[];
        resolvedEntities: EbpsType[];
        upgrades: Array<
          UpgradesType & {
            resolvedDisplayRequirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>;
          }
        >;
        abilities: Array<
          AbilitiesType & {
            resolvedDisplayRequirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>;
          }
        >;
        buildables: EbpsType[];
        veterancyFourRequirement: {
          label: string;
          icon?: string;
        } | null;
      }
    | { error: string };
  descriptions: Record<string, Record<string, string | null>>;
  /** Null when the unit has no formation data. */
  formationPreview: SquadFormationPreview | null;
  /** Game tips relevant for the kind of unit (infantry, vehicles, ...). Empty when none. */
  ingameTips: IngameTipCardTip[];
  /** Picks the first tip shown - generated in getStaticProps, so hydration matches. */
  ingameTipSeed: number;
}

const UnitCostGroup = ({
  totalCost,
  totalUpkeepCost,
  reinforceCost,
  isReinforceVisible,
}: {
  totalCost: ResourceValues;
  totalUpkeepCost: ResourceValues;
  reinforceCost: { cost: number; time: number };
  isReinforceVisible: boolean;
}) => {
  const { t } = useTranslation(["explorer"]);

  // Inline on small screens where the column is full width, stacked in the md+ side column.
  return (
    <Card p="md" radius="md" withBorder data-testid="costs-card">
      <SimpleGrid cols={{ base: 1, xs: isReinforceVisible ? 3 : 2, md: 1 }} spacing="sm">
        <Box>{UnitCostCard(totalCost, t("common.costs"))}</Box>
        <Box data-testid="upkeep-card">{UnitCostCard(totalUpkeepCost, t("unitPage.upkeep"))}</Box>
        {isReinforceVisible ? (
          <Box data-testid="reinforce-card">
            {ReinforceCostCard(reinforceCost, t("unitPage.reinforce"))}
          </Box>
        ) : null}
      </SimpleGrid>
    </Card>
  );
};

const UnitDetail: NextPage<UnitDetailProps> = ({
  patch,
  raceId,
  unitId,
  calculatedData,
  descriptions,
  formationPreview,
  ingameTips,
  ingameTipSeed,
}) => {
  const { locale = "en" } = useRouter();
  const { t } = useTranslation(["explorer"]);

  useEffect(() => {
    AnalyticsExplorerUnitDetailsView(unitId);
  }, []);

  const { resolvedSquad, resolvedEntities } =
    "resolvedSquad" in calculatedData
      ? calculatedData
      : { resolvedSquad: null, resolvedEntities: [] };

  // The resolved entity does not matter at all, as we can obtain such from the squad loadout.
  // console.log("🚀 ~ file: [unitId].tsx:35 ~ resolvedSquad:", resolvedSquad);
  // console.log("🚀 ~ file: [unitId].tsx:35 ~ resolvedEntities:", resolvedEntities);

  if ("error" in calculatedData || !resolvedSquad || !resolvedEntities?.length) {
    // How to redirect back?
    if (patch === config.latestPatch) return <Error statusCode={404} title="Unit Not Found" />;
    return (
      <Stack align="flex-start">
        <ExplorerPatchSelector path={getExplorerUnitRoute(raceId, unitId)} patch={patch} />
        <Text>{t("historicalPatch.unitUnavailable", { patch })}</Text>
        <Link href={getExplorerPatchRoute(getExplorerFactionUnitsRoute(raceId), patch)}>
          {t("common:finalStand.multiplayerUnits")}
        </Link>
      </Stack>
    );
  }

  // Helper function to translate veterancy requirements on client-side
  const translateRequirements = (
    requirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>,
  ): UnitUpgradeDisplayRequirement[] => {
    return requirements.map((req) => {
      if (req.type === "veterancy" && req.rank !== undefined) {
        return {
          type: "veterancy",
          label: t("unitPage.requiresVeterancy", { rank: req.rank }),
          icon: "/icons/hud/decorators/vet_star.png",
        };
      }
      return req;
    });
  };

  const veterancyInfo = {
    one: resolvedSquad.veterancyInfo.one,
    two: resolvedSquad.veterancyInfo.two,
    three: resolvedSquad.veterancyInfo.three,
    four: resolvedSquad.veterancyInfo.four
      ? {
          ...resolvedSquad.veterancyInfo.four,
          requirement: calculatedData.veterancyFourRequirement?.label,
          requirementIcon: calculatedData.veterancyFourRequirement?.icon,
        }
      : undefined,
  };

  const localizedRace = localizedNames[raceId];

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const descriptionRace = descriptions[raceId as raceType]?.description || null;

  // For team_weapons, get default members.
  let defaultSquadMember: EbpsType;
  if (resolvedSquad.unitType === "team_weapons" && resolvedSquad.loadout.length > 1) {
    defaultSquadMember = resolvedEntities[resolvedEntities.length - 1];
  } else {
    defaultSquadMember = resolvedEntities[0];
  }

  // Only vehicles have armor values and a single entity usually. The infantry
  // uses the plain `armor`.
  const armorValues = {
    armor: defaultSquadMember.health.armorLayout.armor || 0,
    frontal: defaultSquadMember.health.armorLayout.frontArmor || 0,
    side: defaultSquadMember.health.armorLayout.sideArmor || 0,
    rear: defaultSquadMember.health.armorLayout.rearArmor || 0,
    targetSize: defaultSquadMember.health.targetSize || 0,
  };

  const sightValues = {
    coneAngle: defaultSquadMember.sight_ext.sight_package.cone_angle,
    outerRadius: defaultSquadMember.sight_ext.sight_package.outer_radius,
    tp_global: defaultSquadMember.sight_ext.detect_camouflage.tp_global,
  };
  const movingValues = {
    defaultSpeed: defaultSquadMember.moving_ext.speed_scaling_table.default_speed,
    maxSpeed: defaultSquadMember.moving_ext.speed_scaling_table.max_speed,
    acceleration: defaultSquadMember.moving_ext.acceleration,
    deceleration: defaultSquadMember.moving_ext.deceleration,
    rotation: defaultSquadMember.moving_ext.rotation_rate,
  };

  // Obtain the total cost of the squad by looking at the loadout.
  const { totalCost } = calculatedData;

  const reinforceCost = {
    cost: roundToDecimals(
      (defaultSquadMember.cost.manpower || 0) * (resolvedSquad.reinforce.cost_percentage || 1),
      1,
    ),
    time: roundToDecimals(
      (defaultSquadMember.cost.time || 0) * (resolvedSquad.reinforce.time_percentage || 1),
      1,
    ),
  };

  // Obtain the total upkeep cost of the squad.
  const { totalUpkeepCost } = calculatedData;

  // Obtain the squad weapons loadout (ignoring non-damage dealing ones like smoke).
  const {
    squadWeapons,
    upgradeWeaponLoadouts,
    abilityWeaponLoadouts,
    upgrades,
    abilities,
    buildables,
  } = calculatedData;

  // Use default weapon for max range.
  const rangeValues = {
    max: squadWeapons.length ? squadWeapons[0].weapon.weapon_bag.range.max : 0,
  };

  // Final Stand (DLC / co-op vs AI) units are not part of the standard game, we don't want them in
  // the search results - see `src/unitStats/finalStand.ts`.
  const isFinalStand = isFinalStandUnit(resolvedSquad);

  // Enhanced meta description with unit details
  const createMetaDescription = () => {
    const unitType = resolvedSquad.unitType.replace(/_/g, " ");
    const hitpoints = defaultSquadMember.health.hitpoints || 0;
    const armor = armorValues.armor || armorValues.frontal || 0;
    const manpowerCost = totalCost.manpower || 0;
    const fuelCost = totalCost.fuel || 0;
    const munitionCost = totalCost.munition || 0;
    const popCap = totalCost.popcap || 0;

    let description = t("unitMeta.unitDescription", {
      unitName: resolvedSquad.ui.screenName,
      raceName: localizedRace,
      unitType: unitType,
    });

    // Make it obvious this unit is not part of the standard game.
    if (isFinalStand) {
      description = `${t("unitMeta.finalStandPrefix")} ${description}`;
    }

    // Add key stats
    const stats = [];
    if (hitpoints > 0) {
      stats.push(`${hitpoints} ${t("unitMeta.abbreviations.hitpoints")}`);
    }
    if (armor > 0) {
      stats.push(`${armor} ${t("unitMeta.abbreviations.armor")}`);
    }
    if (stats.length > 0) {
      description += ` ${stats.join(", ")}.`;
    }

    // Add cost information
    const costs = [];
    if (manpowerCost > 0) {
      costs.push(`${manpowerCost} ${t("unitMeta.abbreviations.manpower")}`);
    }
    if (fuelCost > 0) {
      costs.push(`${fuelCost} ${t("unitMeta.abbreviations.fuel")}`);
    }
    if (munitionCost > 0) {
      costs.push(`${munitionCost} ${t("unitMeta.abbreviations.munition")}`);
    }
    if (costs.length > 0) {
      description += ` ${t("unitMeta.costs", { costs: costs.join("/") })}`;
    }

    // Add population cap
    if (popCap > 0) {
      description += ` ${t("unitMeta.population", { popCap })}`;
    }

    // Add tactical role based on unit type and brief text
    if (resolvedSquad.ui.briefText) {
      const briefText = resolvedSquad.ui.briefText
        .replace(/\\r?\\n|\\r|\\n/g, " ")
        .replace(/\*/g, "")
        .trim();
      if (briefText && briefText.length > 0 && briefText !== "No text found") {
        // Truncate brief text to keep description under 160 characters
        const remainingLength = 160 - description.length - 1;
        if (remainingLength > 20) {
          const truncatedBrief =
            briefText.length > remainingLength
              ? briefText.substring(0, remainingLength - 3) + "..."
              : briefText;
          description += ` ${truncatedBrief}`;
        }
      }
    }

    return description.length > 160 ? description.substring(0, 157) + "..." : description;
  };

  // Enhanced keywords with unit-specific terms
  const createEnhancedKeywords = () => {
    const baseKeywords = [
      `${resolvedSquad.ui.screenName}`,
      `${resolvedSquad.ui.screenName} coh3`,
      `${resolvedSquad.ui.screenName} ${localizedRace}`,
      `${localizedRace} ${resolvedSquad.unitType.replace(/_/g, " ")}`,
      `coh3 ${resolvedSquad.unitType.replace(/_/g, " ")}`,
    ];

    // Add unit type specific keywords
    if (resolvedSquad.unitType === "vehicles") {
      baseKeywords.push(
        t("unitMeta.keywords.vehicles.tank"),
        t("unitMeta.keywords.vehicles.vehicle"),
        t("unitMeta.keywords.vehicles.armorStats"),
        t("unitMeta.keywords.vehicles.vehicleGuide"),
      );
    } else if (resolvedSquad.unitType === "infantry") {
      baseKeywords.push(
        t("unitMeta.keywords.infantry.infantry"),
        t("unitMeta.keywords.infantry.squadStats"),
        t("unitMeta.keywords.infantry.unitGuide"),
        t("unitMeta.keywords.infantry.infantryTactics"),
      );
    } else if (resolvedSquad.unitType === "team_weapons") {
      baseKeywords.push(
        t("unitMeta.keywords.teamWeapons.teamWeapon"),
        t("unitMeta.keywords.teamWeapons.supportWeapon"),
        t("unitMeta.keywords.teamWeapons.crewWeapon"),
        t("unitMeta.keywords.teamWeapons.artillery"),
      );
    } else if (resolvedSquad.unitType === "emplacements") {
      baseKeywords.push(
        t("unitMeta.keywords.emplacements.emplacement"),
        t("unitMeta.keywords.emplacements.defensiveStructure"),
        t("unitMeta.keywords.emplacements.fortification"),
      );
    }

    // Add faction-specific keywords
    baseKeywords.push(
      t("unitMeta.keywords.common.units", { raceId }),
      t("unitMeta.keywords.common.army", { raceId }),
    );

    return generateKeywordsString(baseKeywords);
  };

  // Only link sections which are rendered, in the order they appear on the page.
  const visibleBuildablesCount = buildables.filter(({ ui }) => ui.screenName).length;
  const sectionNavItems: UnitSectionNavItem[] = [
    { id: "stats", label: t("unitPage.stats") },
    ...(upgrades.length
      ? [{ id: "upgrades", label: t("common.upgrades"), count: upgrades.length }]
      : []),
    ...(abilities.length
      ? [{ id: "abilities", label: t("unitPage.abilities"), count: abilities.length }]
      : []),
    ...(visibleBuildablesCount
      ? [{ id: "construct", label: t("unitPage.construct"), count: visibleBuildablesCount }]
      : []),
    { id: "loadout", label: t("unitPage.loadout") },
    ...(abilityWeaponLoadouts.length
      ? [
          {
            id: "ability-weapons",
            label: t("unitPage.abilityWeapons"),
            count: abilityWeaponLoadouts.length,
          },
        ]
      : []),
  ];

  const metaDescription = createMetaDescription();
  const metaKeywords = createEnhancedKeywords();
  const finalStandName = t("unitMeta.finalStandName");
  // The <title> tag goes through the sitewide "%s | COH3 Stats" template (see `next-seo.config.ts`),
  // so it must NOT repeat the suffix itself - only `openGraph.title` (which bypasses the template).
  const pageTitle = isFinalStand
    ? `${resolvedSquad.ui.screenName} - ${finalStandName} ${localizedRace} ${resolvedSquad.unitType.replace(/_/g, " ")}`
    : `${resolvedSquad.ui.screenName} - ${localizedRace} ${resolvedSquad.unitType.replace(/_/g, " ")}`;
  const ogTitle = `${pageTitle} | COH3 Stats`;
  // Not the `asPath`, that has the query string on the client.
  const path = getExplorerUnitRoute(raceId, unitId);
  const unitIcon = getIconsPathOnCDN(`/icons/${resolvedSquad.ui.iconName}.png`);
  // The way to the unit in the Explorer, Final Stand units are listed on their own page.
  const breadcrumbTrail = [
    { name: t("common:mainMenu.explorer"), path: getExplorerRoute() },
    ...(isFinalStand
      ? [
          { name: t("common:mainMenu.explMenu.finalStand"), path: getExplorerFsRoute() },
          {
            name: t("finalStandUnitsPage.meta.title", { faction: localizedRace }),
            path: getExplorerFsUnitsRoute(raceId),
          },
        ]
      : [
          {
            name: localizedRace,
            path: getExplorerPatchRoute(getExplorerFactionRoute(raceId), patch),
          },
          {
            name: t("common:mainMenu.explMenu.units"),
            path: getExplorerPatchRoute(getExplorerFactionUnitsRoute(raceId), patch),
          },
        ]),
  ];

  return (
    <>
      <Head>
        {generateNextSeo({
          title: pageTitle,
          description: metaDescription,
          canonical: getLocalizedUrl(path, locale),
          // Final Stand units are DLC only content, we don't want them in the search results.
          noindex: isFinalStand,
          openGraph: {
            title: ogTitle,
            description: metaDescription,
            url: getLocalizedUrl(path, locale),
            // Flag the DLC in Open Graph, so link previews / crawlers know where the unit comes from.
            ...(isFinalStand
              ? {
                  type: "article",
                  article: {
                    section: finalStandName,
                    tags: [finalStandName, "Company of Heroes 3", "DLC"],
                  },
                }
              : {}),
            images: [
              {
                url: unitIcon,
                width: 256,
                height: 256,
                alt: `${resolvedSquad.ui.screenName} unit icon`,
              },
            ],
          },
          twitter: {
            cardType: "summary",
          },
          additionalMetaTags: [
            {
              name: "keywords",
              content: metaKeywords,
            },
            {
              name: "author",
              content: "COH3 Stats",
            },
            // The `robots` tag is rendered by generateNextSeo itself (see the `noindex` prop above).
          ],
          languageAlternates: generateLanguageAlternates(path),
        })}
      </Head>
      <PageJsonLd
        path={path}
        name={pageTitle}
        description={metaDescription}
        breadcrumbName={resolvedSquad.ui.screenName}
        trail={breadcrumbTrail}
        image={unitIcon}
      />
      <Container fluid pl={0} pr={0} pt={"md"} data-testid="unit-detail-container">
        <Group justify="flex-end" mb="sm">
          <ExplorerPatchSelector path={path} patch={patch} />
        </Group>
        <Grid columns={3} grow>
          <Grid.Col span={3}>
            <Group align="stretch" gap="xl">
              <Card
                p="md"
                radius="md"
                withBorder
                style={{ flex: 1 }}
                data-testid="unit-description-card"
              >
                <UnitDescriptionCard
                  faction={raceId}
                  desc={{
                    screen_name: resolvedSquad.ui.screenName,
                    help_text: resolvedSquad.ui.helpText,
                    brief_text: resolvedSquad.ui.briefText,
                    symbol_icon_name: resolvedSquad.ui.symbolIconName,
                    icon_name: resolvedSquad.ui.iconName,
                  }}
                  placement="singleUnit"
                  isFinalStand={isFinalStandUnit(resolvedSquad)}
                  isEnemy={isFinalStandEnemyUnit(resolvedSquad)}
                />
              </Card>
              <Box style={{ display: "flex", alignItems: "stretch" }} visibleFrom="sm">
                <Link
                  href={getExplorerPatchRoute(getExplorerFactionRoute(raceId), patch)}
                  data-testid="faction-link"
                >
                  <FactionIcon
                    name={raceId}
                    width={150}
                    style={{ height: "100%", objectFit: "contain" }}
                  />
                </Link>
              </Box>
            </Group>
          </Grid.Col>
        </Grid>
        {/* Outside of the grids, so it stays sticky for the whole page. */}
        <UnitSectionNav
          items={sectionNavItems}
          leftSection={
            <UnitIcon
              faction={raceId}
              iconName={resolvedSquad.ui.iconName}
              screenName={resolvedSquad.ui.screenName}
              size={30}
            />
          }
          rightSection={
            // The DPS tool lists only units with weapons, and hides Final Stand units by default.
            squadWeapons.length > 0 && !isFinalStand ? (
              <Button
                component="a"
                href={getDPSCalculatorRoute(resolvedSquad.id)}
                target="_blank"
                rel="noopener"
                variant="default"
                size="compact-md"
                radius="md"
                rightSection={<IconExternalLink size={16} />}
                visibleFrom="sm"
                data-testid="unit-open-dps"
              >
                {t("unitPage.openInDpsTool")}
              </Button>
            ) : undefined
          }
        />
        {/* The side column is 30% wide on desktop, on phones it goes above the stats. */}
        <Grid columns={10} grow>
          <Grid.Col span={{ base: 10, md: 7 }} order={{ base: 2, md: 1 }}>
            <Stack>
              <Card
                id="stats"
                className={unitSectionClassName}
                p={{ base: "xs", sm: "md" }}
                radius="md"
                withBorder
                data-testid="stats-card"
              >
                <UnitSquadCard
                  id={resolvedSquad.id}
                  type={resolvedSquad.unitType}
                  health={armorValues}
                  ui={{
                    armorIcon: resolvedSquad.ui.armorIcon,
                  }}
                  sight={sightValues}
                  moving={movingValues}
                  range={rangeValues}
                  capture={{
                    cap: resolvedSquad.capture_rate,
                    decap: resolvedSquad.capture_revert,
                  }}
                />
              </Card>
              <UnitUpgradeSection
                upgrades={upgrades}
                title={t("common.upgrades")}
                translateRequirements={translateRequirements}
              />

              <UnitAbilitySection
                abilities={abilities}
                title={t("unitPage.abilities")}
                translateRequirements={translateRequirements}
              />
            </Stack>
          </Grid.Col>
          <Grid.Col span={{ base: 10, md: 3 }} order={{ base: 1, md: 2 }}>
            <Stack>
              <UnitCostGroup
                totalCost={totalCost}
                totalUpkeepCost={totalUpkeepCost}
                reinforceCost={reinforceCost}
                isReinforceVisible={
                  defaultSquadMember.unitType !== "vehicles" &&
                  defaultSquadMember.unitType !== "emplacements"
                }
              />
              <Card p="md" radius="md" withBorder data-testid="hitpoints-card">
                {HitpointCard({
                  squad: resolvedSquad,
                  entities: resolvedEntities,
                  title: t("common.hitpoints"),
                })}
              </Card>
              <Card p="md" radius="md" withBorder data-testid="veterancy-card">
                <VeterancyCard
                  one={veterancyInfo.one}
                  two={veterancyInfo.two}
                  three={veterancyInfo.three}
                  four={veterancyInfo.four}
                  title={t("unitPage.veterancy")}
                />
              </Card>
              {formationPreview && (
                <Card p="md" radius="md" withBorder data-testid="formation-card">
                  {/* Keyed by the unit, so the squad size / situation reset on unit navigation */}
                  <FormationCard key={`${raceId}-${unitId}`} preview={formationPreview} />
                </Card>
              )}
              {/* Desktop only - on phones this column is above the stats, too prominent for a tip */}
              {ingameTips?.length > 0 && (
                <Box visibleFrom="md">
                  <IngameTipCard tips={ingameTips} seed={ingameTipSeed ?? 0} mb={0} />
                </Box>
              )}
            </Stack>
          </Grid.Col>
        </Grid>
        <Grid>
          <Grid.Col
            id="construct"
            className={unitSectionClassName}
            data-testid="can-construct-section"
          >
            {UnitBuildingSection(buildables, t("unitPage.construct"))}
          </Grid.Col>
          <Grid.Col id="loadout" className={unitSectionClassName} data-testid="loadout-section">
            {UnitWeaponSection(squadWeapons, t("unitPage.loadout"), t("unitPage.weaponNote"))}
          </Grid.Col>
          <Grid.Col>
            {UnitUpgradeWeaponSection(
              upgradeWeaponLoadouts,
              t("unitPage.upgradeWeapons"),
              upgrades,
              translateRequirements,
            )}
          </Grid.Col>
          <Grid.Col id="ability-weapons" className={unitSectionClassName}>
            {UnitAbilityWeaponSection(
              abilityWeaponLoadouts,
              t("unitPage.abilityWeapons"),
              abilities,
              translateRequirements,
              t,
            )}
          </Grid.Col>
        </Grid>
      </Container>
    </>
  );
};

const UnitUpgradeSection: React.FC<{
  upgrades: Array<
    UpgradesType & {
      resolvedDisplayRequirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>;
    }
  >;
  title: string;
  translateRequirements: (
    requirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>,
  ) => UnitUpgradeDisplayRequirement[];
}> = ({ upgrades, title, translateRequirements }) => {
  if (!upgrades?.length) return null;

  return (
    <Stack id="upgrades" className={unitSectionClassName} data-testid="upgrades-section">
      <Title order={4} data-testid="upgrades-heading">
        {title}
      </Title>
      <Stack>
        {Object.values(upgrades).map((upgrade) => (
          <Card
            key={upgrade.id}
            p={{ base: "xs", sm: "md" }}
            radius="md"
            withBorder
            data-testid={`upgrade-card-${upgrade.id}`}
          >
            <UnitUpgradeCard
              id={upgrade.id}
              desc={{
                screen_name: upgrade.ui.screenName,
                help_text: upgrade.ui.helpText,
                extra_text: upgrade.ui.extraText,
                brief_text: upgrade.ui.briefText,
                icon_name: upgrade.ui.iconName,
                extra_text_formatter: upgrade.ui.extraTextFormatter,
                brief_text_formatter: upgrade.ui.briefTextFormatter,
              }}
              time_cost={upgrade.cost}
              requirements={translateRequirements(upgrade.resolvedDisplayRequirements)}
            />
          </Card>
        ))}
      </Stack>
    </Stack>
  );
};

const UnitBuildingSection = (buildings: EbpsType[], title = "Can Construct") => {
  // Resolve unit buildables.
  if (!buildings || !buildings.length) return <></>;
  return (
    <Stack>
      <Title order={4} data-testid="can-construct-heading">
        {title}
      </Title>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
        {Object.values(buildings).map(({ id, ui, cost }) => {
          // If we are missing the name of the ability --> it's most likely broken
          if (ui.screenName) {
            return (
              <Card
                key={id}
                p="md"
                radius="md"
                withBorder
                data-testid={`constructable-card-${id}`}
              >
                <ConstructableCard
                  id={id}
                  desc={{
                    screen_name: ui.screenName,
                    help_text: ui.helpText,
                    extra_text: ui.extraText,
                    brief_text: ui.briefText,
                    icon_name: ui.iconName,
                    extra_text_formatter: "",
                    brief_text_formatter: "",
                  }}
                  time_cost={cost}
                />
              </Card>
            );
          } else {
            return null;
          }
        })}
      </SimpleGrid>
    </Stack>
  );
};

const UnitAbilitySection: React.FC<{
  abilities: Array<
    AbilitiesType & {
      resolvedDisplayRequirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>;
    }
  >;
  title: string;
  translateRequirements: (
    requirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>,
  ) => UnitUpgradeDisplayRequirement[];
}> = ({ abilities, title, translateRequirements }) => {
  const { t } = useTranslation(["explorer"]);

  if (!abilities?.length) return null;

  return (
    <Stack id="abilities" className={unitSectionClassName} data-testid="abilities-section">
      <Title order={4} data-testid="abilities-heading">
        {title}
      </Title>
      <Stack>
        {Object.values(abilities).map((ability) => (
          <Card
            key={ability.id}
            p={{ base: "xs", sm: "md" }}
            radius="md"
            withBorder
            data-testid={`ability-card-${ability.id}`}
          >
            <UnitUpgradeCard
              id={ability.id}
              desc={{
                screen_name: ability.ui.screenName,
                help_text: ability.ui.helpText,
                extra_text: ability.ui.extraText,
                brief_text: ability.ui.briefText,
                icon_name: ability.ui.iconName,
                extra_text_formatter: ability.ui.extraTextFormatter,
                brief_text_formatter: ability.ui.briefTextFormatter,
              }}
              time_cost={ability.cost}
              requirements={translateRequirements(ability.resolvedDisplayRequirements)}
              footerContent={
                <AbilityInfoRow ability={ability} numShots={ability.numShots ?? null} t={t} />
              }
            />
          </Card>
        ))}
      </Stack>
    </Stack>
  );
};

const UnitWeaponSection = (squadWeapons: WeaponMember[], title = "Loadout", weaponNote = "") => {
  return (
    <Stack>
      <Title order={4} data-testid="loadout-heading">
        {title}
      </Title>

      <Grid columns={2} grow>
        {squadWeapons.map(({ weapon_id, weapon, num }) => {
          return (
            <Grid.Col span={{ base: 2, md: 1 }} key={weapon_id}>
              <Card p="lg" radius="md" withBorder data-testid={`weapon-card-${weapon_id}`}>
                <WeaponLoadoutCardView weapon={weapon} count={num} />
              </Card>
            </Grid.Col>
          );
        })}
      </Grid>

      {/* Section: Small notes for players */}

      <List size="xs" pl="md">
        <List.Item>
          <Text fs="italic">{weaponNote}</Text>
        </List.Item>
      </List>
    </Stack>
  );
};

const UnitUpgradeWeaponSection = (
  upgradeWeaponLoadouts: UpgradeWeaponLoadout[],
  title = "Upgrade weapons",
  upgrades: Array<
    UpgradesType & {
      resolvedDisplayRequirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>;
    }
  >,
  translateRequirements: (
    requirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>,
  ) => UnitUpgradeDisplayRequirement[],
) => {
  if (!upgradeWeaponLoadouts?.length) return null;

  return (
    <Stack>
      <Title order={4}>{title}</Title>

      <Stack>
        {upgradeWeaponLoadouts.map(({ upgrade, weapons }) => (
          <Card
            key={upgrade.id}
            p="md"
            radius="md"
            withBorder
            c="gray.0"
            style={{
              background:
                "linear-gradient(135deg, rgba(9, 20, 38, 0.98) 0%, rgba(30, 96, 185, 0.72) 18%, rgba(27, 31, 34, 0.98) 30%)",
              borderColor: "rgba(74, 144, 245, 0.38)",
              boxShadow:
                "inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 0 18px rgba(74, 144, 245, 0.10)",
              color: "var(--mantine-color-gray-0)", // Keep readable in light mode; this card is always dark.
            }}
          >
            <Stack>
              <UnitUpgradeCard
                id={upgrade.id}
                desc={{
                  screen_name: upgrade.ui.screenName,
                  help_text: upgrade.ui.helpText,
                  extra_text: upgrade.ui.extraText,
                  brief_text: upgrade.ui.briefText,
                  icon_name: upgrade.ui.iconName,
                  extra_text_formatter: upgrade.ui.extraTextFormatter,
                  brief_text_formatter: upgrade.ui.briefTextFormatter,
                }}
                time_cost={upgrade.cost}
                requirements={translateRequirements(
                  upgrades.find((u) => u.id === upgrade.id)?.resolvedDisplayRequirements || [],
                )}
              />

              <Grid columns={2} grow>
                {weapons.map(({ weapon_id, weapon, num }) => (
                  <Grid.Col span={{ base: 2, md: 1 }} key={`${upgrade.id}-${weapon_id}`}>
                    <Card p="lg" radius="md" withBorder>
                      <WeaponLoadoutCardView weapon={weapon} count={num} />
                    </Card>
                  </Grid.Col>
                ))}
              </Grid>
            </Stack>
          </Card>
        ))}
      </Stack>
    </Stack>
  );
};

const AbilityInfoIcons = {
  range: "/icons/unit_status/bw2/range_boost.png",
  shots: "/icons/common/abilities/ability_british_counter_barrage.png",
  duration: "/icons/unit_status/bw2/ammo_swap.png",
  cooldown: "/icons/common/resources/resource_buildtime_extra.png",
} as const;

const formatShotCount = (numShots: number) => {
  return Number.isInteger(numShots) ? numShots : Number(numShots.toFixed(2));
};

const formatAbilityRange = (minRange: number | null, range: number) => {
  const formattedRange = Number.isInteger(range) ? range : Number(range.toFixed(2));

  if (minRange !== null && minRange > 0) {
    const formattedMinRange = Number.isInteger(minRange) ? minRange : Number(minRange.toFixed(2));

    return `${formattedMinRange} - ${formattedRange}`;
  }

  return formattedRange;
};

const formatSeconds = (seconds: number) => {
  return Number.isInteger(seconds) ? seconds : Number(seconds.toFixed(2));
};

const AbilityInfoStat = ({
  label,
  value,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  icon: string;
}) => (
  <Stack gap={0}>
    <Title order={6} tt="uppercase">
      {label}
    </Title>

    <Flex align="center" gap={4} mt={4} wrap="nowrap">
      <ImageWithFallback
        width={20}
        height={20}
        src={icon}
        alt={label}
        fallbackSrc={symbolPlaceholder}
        style={{ flexShrink: 0 }}
      />
      <Text>{value}</Text>
    </Flex>
  </Stack>
);

const AbilityInfoRow = ({
  ability,
  numShots,
  t,
}: {
  ability: AbilitiesType;
  numShots?: number | null;
  t: (key: string, options?: Record<string, unknown>) => string;
}) => {
  const items: React.ReactNode[] = [];
  const isToggle = ability.activation === "toggle";

  const isTargetedAbility = ability.activation === "targeted";

  if (isTargetedAbility && ability.range !== null && ability.range > 0) {
    items.push(
      <AbilityInfoStat
        key="range"
        icon={AbilityInfoIcons.range}
        label={t("unitPage.abilityInfoRange")}
        value={formatAbilityRange(ability.minRange ?? null, ability.range)}
      />,
    );
  }

  if (numShots !== null && numShots !== undefined && numShots > 0) {
    items.push(
      <AbilityInfoStat
        key="shots"
        icon={AbilityInfoIcons.shots}
        label={t("unitPage.abilityInfoShots")}
        value={formatShotCount(numShots)}
      />,
    );
  }

  if (isToggle) {
    const toggleOn = ability.toggledRechargeTimeOn;
    const toggleOff = ability.toggledRechargeTimeOff;

    if (toggleOn !== null && toggleOn > 0 && toggleOff !== null && toggleOff > 0) {
      if (toggleOn === toggleOff) {
        items.push(
          <AbilityInfoStat
            key="toggle"
            icon={AbilityInfoIcons.cooldown}
            label={t("unitPage.abilityInfoToggleCooldown")}
            value={`${formatSeconds(toggleOn)}s`}
          />,
        );
      } else {
        items.push(
          <AbilityInfoStat
            key="toggle-on"
            icon={AbilityInfoIcons.cooldown}
            label={t("unitPage.abilityInfoToggleOnCooldown")}
            value={`${formatSeconds(toggleOn)}s`}
          />,
        );

        items.push(
          <AbilityInfoStat
            key="toggle-off"
            icon={AbilityInfoIcons.cooldown}
            label={t("unitPage.abilityInfoToggleOffCooldown")}
            value={`${formatSeconds(toggleOff)}s`}
          />,
        );
      }
    } else if (toggleOn !== null && toggleOn > 0) {
      items.push(
        <AbilityInfoStat
          key="toggle-on"
          icon={AbilityInfoIcons.cooldown}
          label={t("unitPage.abilityInfoToggleOnCooldown")}
          value={`${formatSeconds(toggleOn)}s`}
        />,
      );
    } else if (toggleOff !== null && toggleOff > 0) {
      items.push(
        <AbilityInfoStat
          key="toggle-off"
          icon={AbilityInfoIcons.cooldown}
          label={t("unitPage.abilityInfoToggleOffCooldown")}
          value={`${formatSeconds(toggleOff)}s`}
        />,
      );
    }
  } else {
    if (ability.duration !== null && ability.duration > 0) {
      items.push(
        <AbilityInfoStat
          key="duration"
          icon={AbilityInfoIcons.duration}
          label={t("unitPage.abilityInfoDuration")}
          value={`${formatSeconds(ability.duration)}s`}
        />,
      );
    }

    if (ability.rechargeTime > 0) {
      items.push(
        <AbilityInfoStat
          key="cooldown"
          icon={AbilityInfoIcons.cooldown}
          label={t("unitPage.abilityInfoCooldown")}
          value={`${formatSeconds(ability.rechargeTime)}s`}
        />,
      );
    }
  }

  if (!items.length) return null;

  return (
    <Group gap="lg" wrap="wrap" justify="flex-start" align="flex-start">
      {items}
    </Group>
  );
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
        .filter(({ weapon }) => isDamageDealingWeapon(weapon));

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

const UnitAbilityWeaponSection = (
  abilityWeaponLoadouts: AbilityWeaponLoadout[],
  title = "Ability weapons",
  abilities: Array<
    AbilitiesType & {
      resolvedDisplayRequirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>;
    }
  >,
  translateRequirements: (
    requirements: Array<UnitUpgradeDisplayRequirement & { rank?: number }>,
  ) => UnitUpgradeDisplayRequirement[],
  // Passed in, this is called as a plain function so it must not use hooks itself.
  t: (key: string, options?: Record<string, unknown>) => string,
) => {
  if (!abilityWeaponLoadouts?.length) return null;

  return (
    <Stack>
      <Title order={4}>{title}</Title>

      <Stack>
        {abilityWeaponLoadouts.map(({ ability, weapons, numShots }, idx) => (
          <Card
            key={`${ability.id}-${idx}-ability-card`}
            p="md"
            radius="md"
            withBorder
            c="gray.0"
            style={{
              background:
                "linear-gradient(135deg, rgba(34, 22, 12, 0.98) 0%, rgba(128, 72, 30, 0.70) 18%, rgba(27, 31, 34, 0.98) 30%)",
              borderColor: "rgba(245, 159, 66, 0.34)",
              boxShadow:
                "inset 0 1px 0 rgba(255, 255, 255, 0.035), 0 0 18px rgba(245, 159, 66, 0.08)",
              color: "var(--mantine-color-gray-0)",
            }}
          >
            <Stack>
              <UnitUpgradeCard
                id={`${ability.id}-${idx}-upgrade-card`}
                desc={{
                  screen_name: ability.ui.screenName,
                  help_text: ability.ui.helpText,
                  extra_text: ability.ui.extraText,
                  brief_text: ability.ui.briefText,
                  icon_name: ability.ui.iconName,
                  extra_text_formatter: ability.ui.extraTextFormatter,
                  brief_text_formatter: ability.ui.briefTextFormatter,
                }}
                time_cost={ability.cost}
                footerContent={<AbilityInfoRow ability={ability} numShots={numShots} t={t} />}
                requirements={translateRequirements(
                  abilities.find((a) => a.id === ability.id)?.resolvedDisplayRequirements || [],
                )}
              />

              {weapons.length ? (
                <Grid columns={2} grow>
                  {weapons.map(({ weapon_id, weapon, num }) => (
                    <Grid.Col span={{ base: 2, md: 1 }} key={`${ability.id}-${weapon_id}`}>
                      <Card p="lg" radius="md" withBorder>
                        <WeaponLoadoutCardView
                          weapon={weapon}
                          count={num}
                          context={{
                            source: "ability",
                            abilityNumShots: numShots,
                          }}
                        />
                      </Card>
                    </Grid.Col>
                  ))}
                </Grid>
              ) : null}
            </Stack>
          </Card>
        ))}
      </Stack>
    </Stack>
  );
};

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
  const historical = patch === config.latestPatch ? undefined : await getDpsData(patch);
  const { abilitiesData, ebpsData, sbpsData, upgradesData, weaponData } =
    historical ?? (await getMappings(locale));

  const squad = sbpsData.find((x) => x.id === unitId);
  // Only the precomputed positions go to the client.
  let formationPreview: SquadFormationPreview | null = null;
  if (squad?.formation) {
    try {
      formationPreview = getSquadFormationPreview(
        squad,
        ebpsData,
        historical?.formationData ?? (await getFormationData()),
      );
    } catch (error) {
      // The formation card is optional, don't fail the whole unit page because of it.
      console.warn(`Formation data unavailable for unit ${unitId}`, error);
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
  };
};

export const getStaticProps: GetStaticProps = async ({ locale = "en", params }) => ({
  props: await getUnitDetailProps(locale, params?.raceId as raceType, params?.unitId as string),
  revalidate: false,
});

export const getStaticPaths: GetStaticPaths<{ unitId: string }> = async () => {
  // If FULL_BUILD is not enabled, return empty paths to minimize build time
  if (!config.FULL_BUILD) {
    return {
      paths: [],
      fallback: "blocking", // All pages will be generated on-demand
    };
  }

  const { sbpsData } = await getMappings();

  const unitPaths = [];

  const factions = ["american", "british", "german", "dak", "afrika_korps"];

  for (const faction of factions) {
    const units = sbpsData.filter((squad: any) => squad.faction.includes(faction));
    for (const unit of units) {
      const factionAsRaceID = faction === "afrika_korps" ? "dak" : faction;

      unitPaths.push({
        params: {
          raceId: factionAsRaceID,
          unitId: unit.id,
        },
      });
    }
  }
  return {
    paths: unitPaths,
    fallback: "blocking", //indicates the type of fallback
  };
};

export default UnitDetail;
