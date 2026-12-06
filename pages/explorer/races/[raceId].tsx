import { GetStaticPaths, GetStaticProps, NextPage } from "next";
import Head from "next/head";
import { generateNextSeo } from "next-seo/pages";
import { useRouter } from "next/router";
import { Card, Flex, Stack, Text, Title, Container } from "@mantine/core";
import { localizedNames } from "../../../src/coh3/coh3-data";
import { raceType, raceTypeArray } from "../../../src/coh3/coh3-types";
import {
  BuildingCard,
  BuildingSchema,
} from "../../../components/unit-cards/building-description-card";
import FactionIcon from "../../../components/faction-icon";
import { FactionSwitch } from "../../../components/faction-switch";
import { BuildingType } from "../../../src/coh3";
import {
  SbpsType,
  EbpsType,
  UpgradesType,
  filterMultiplayerBuildings,
  AbilitiesType,
  getResolvedUpgrades,
  getResolvedSquads,
  HalfTrackDeploymentUnitsAfrikaKorps,
  getResolvedAbilities,
  resolveBattlegroupBranches,
  BattlegroupResolvedType,
  ResourceValues,
  omitSquadFormation,
} from "../../../src/unitStats";
import { BattlegroupCard } from "../../../components/unit-cards/battlegroup-card";
import {
  generateKeywordsString,
  generateLanguageAlternates,
  getLocalizedUrl,
} from "../../../src/seo-utils";
import {
  getExplorerRoute,
  getExplorerFactionRoute,
  getExplorerFactionUnitsRoute,
} from "../../../src/routes";
import { ExplorerPatchSelector } from "../../../components/explorer-patch-selector";
import {
  getExplorerPatchRoute,
  historicalDisplayLocale,
} from "../../../src/explorer/explorerPatch";
import { getDpsData } from "../../../src/unitStats/dpsData.server";
import { getBattlegroupStats } from "../../../src/unitStats/mappingBattlegroups";
import { isMissingMappingFile } from "../../../src/unitStats/mappingFileErrors";
import Link from "next/link";
import { getMappings } from "../../../src/unitStats/mappings";
import { useEffect } from "react";
import { AnalyticsExplorerFactionView } from "../../../src/firebase/analytics";
import { getUnitStatsCOH3Descriptions } from "../../../src/unitStats/descriptions";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { useTranslation } from "next-i18next/pages";
import nextI18NextConfig from "../../../next-i18next.config";
import config from "../../../config";
import PageJsonLd from "../../../components/page-json-ld";

// New interface for pre-calculated building data
interface PreCalculatedBuilding {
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

interface RaceDetailProps {
  patch: string;
  raceId: raceType;
  descriptions: {
    raceDescription: string | null;
    buildings: string | null;
  };
  resolvedBattlegroups: BattlegroupResolvedType[];
  preCalculatedBuildings: PreCalculatedBuilding[]; // New prop for pre-calculated buildings
}

const RaceDetail: NextPage<RaceDetailProps> = ({
  patch,
  raceId: raceToFetch,
  descriptions,
  resolvedBattlegroups,
  preCalculatedBuildings,
}) => {
  const { locale = "en" } = useRouter();

  const { t } = useTranslation(["explorer"]);

  const localizedRace = localizedNames[raceToFetch];
  // Not the `asPath`, that has the query string on the client.
  const path = getExplorerFactionRoute(raceToFetch);
  const factionIcon = `${config.SITE_URL}/icons/general/${raceToFetch}.webp`;

  useEffect(() => {
    AnalyticsExplorerFactionView(raceToFetch);
  }, []);

  // Get localized SEO content
  const seoTitle = t("factionPage.meta.title", { faction: localizedRace });
  const seoDescription = t("factionPage.meta.description", { faction: localizedRace });
  const seoKeywords = t("factionPage.meta.keywords", {
    faction: localizedRace,
    returnObjects: true,
  }) as string[];

  return (
    <>
      <Head>
        {generateNextSeo({
          title: seoTitle,
          description: seoDescription,
          canonical: getLocalizedUrl(path, locale),
          openGraph: {
            title: seoTitle,
            description: seoDescription,
            url: getLocalizedUrl(path, locale),
            images: [
              {
                url: factionIcon,
                width: 64,
                height: 64,
                alt: `${localizedRace} faction icon`,
              },
            ],
          },
          additionalMetaTags: [
            {
              name: "keywords",
              content: generateKeywordsString(seoKeywords),
            },
          ],
          languageAlternates: generateLanguageAlternates(path),
        })}
      </Head>
      <PageJsonLd
        path={path}
        name={seoTitle}
        description={seoDescription}
        breadcrumbName={localizedRace}
        image={factionIcon}
        trail={[{ name: t("common:mainMenu.explorer"), path: getExplorerRoute() }]}
      />
      <Container fluid p={0}>
        <Flex direction="row" align="flex-start" justify="space-between" gap="md" wrap="wrap">
          <Flex direction="row" align="center" gap="md">
            <FactionIcon name={raceToFetch} width={80} />
            <Stack gap="xs">
              <Title order={1} size="h2">
                {localizedRace} - {t("factionPage.factionOverview")}
              </Title>
              {descriptions.raceDescription && (
                <Text size="md">{descriptions.raceDescription}</Text>
              )}
            </Stack>
          </Flex>
          <Stack align="flex-end">
            <FactionSwitch
              races={raceTypeArray}
              activeRace={raceToFetch}
              getHref={(race) => getExplorerPatchRoute(getExplorerFactionRoute(race), patch)}
            />
            <ExplorerPatchSelector path={path} patch={patch} />
          </Stack>
        </Flex>

        <Link href={getExplorerPatchRoute(getExplorerFactionUnitsRoute(raceToFetch), patch)}>
          {t("common:finalStand.multiplayerUnits")}
        </Link>
        {/* Battlegroups Section */}
        {resolvedBattlegroups.length > 0 && (
          <Stack mt={32}>
            <Title order={2} size="h2">
              {t("common.battleGroups")}
            </Title>

            <BattlegroupCard
              race={raceToFetch}
              resolvedBattlegroups={resolvedBattlegroups}
              patch={patch}
            />
          </Stack>
        )}

        {/* Buildings Section */}
        <Stack mt={32}>
          <Title order={2} size="h2">
            {descriptions.buildings || "Buildings"}
          </Title>

          <BuildingMapping
            preCalculatedBuildings={preCalculatedBuildings}
            t={t}
            faction={raceToFetch}
            patch={patch}
          />
        </Stack>

        {/*<Flex direction="row" gap={16} mt={24}>*/}
        {/*  <IconBarrierBlock size={35} />*/}
        {/*  <Text c="orange.6" fs="italic">*/}
        {/*    Important Note: This section may contain some inacurracies regarding the unit costs.*/}
        {/*    We&apos;re still working on redefining the calculation for infantry, so feel free to*/}
        {/*    report any bug.*/}
        {/*  </Text>*/}
        {/*</Flex>*/}
      </Container>
    </>
  );
};

/**
 * Updated BuildingMapping function that uses pre-calculated data
 * @param preCalculatedBuildings
 * @param faction
 * @param t
 * @constructor
 */
const BuildingMapping = ({
  preCalculatedBuildings,
  faction,
  patch,
  t,
}: {
  preCalculatedBuildings: PreCalculatedBuilding[];
  faction: raceType;
  patch: string;
  t: (key: string) => string;
}) => {
  return (
    <Stack>
      {preCalculatedBuildings.map((building) => (
        <Card key={building.id} p="sm" radius="md" withBorder>
          <BuildingCard
            faction={faction}
            patch={patch}
            types={building.unitTypes as BuildingType[]}
            desc={building.desc}
            units={building.units}
            upgrades={building.upgrades}
            time_cost={building.time_cost}
            health={building.health}
            t={t}
          />
        </Card>
      ))}
    </Stack>
  );
};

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

// Generates paths for all race types and supported locales
export const getStaticPaths: GetStaticPaths<{ raceId: string }> = async () => {
  // If FULL_BUILD is not enabled, only generate English locale paths to minimize build time
  if (!config.FULL_BUILD) {
    return {
      paths: [],
      fallback: "blocking", // All pages will be generated on-demand
    };
  }

  // Get all supported locales from the config
  const { locales } = nextI18NextConfig.i18n;

  // Define the race IDs
  const raceIds = ["dak", "american", "british", "german"];

  // Generate paths for all combinations of race IDs and locales
  const paths = raceIds.flatMap((raceId) =>
    locales.map((locale: string) => ({
      params: { raceId },
      locale,
    })),
  );

  return {
    paths,
    fallback: "blocking", // can also be true or 'blocking'
  };
};

export const getFactionDetailProps = async (
  locale: string,
  raceId: raceType,
  patch = config.latestPatch,
) => {
  const current = patch === config.latestPatch ? await getMappings(locale) : undefined;
  const mappings = current ?? (await getDpsData(patch));
  const { ebpsData, upgradesData, abilitiesData } = mappings;
  const battlegroupData =
    current?.battlegroupData ??
    (await getBattlegroupStats(historicalDisplayLocale(patch), patch).catch((error) => {
      if (isMissingMappingFile(error)) return [];
      throw error;
    }));
  // The resolved squads go to the client, they don't need the raw formation tables.
  const sbpsData = mappings.sbpsData.map(omitSquadFormation);

  const descriptions = getUnitStatsCOH3Descriptions(locale);

  // Pass sbpsData to resolve function - it will pre-calculate everything
  const resolvedBattlegroups = resolveBattlegroupBranches(
    raceId,
    battlegroupData,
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

export const getStaticProps: GetStaticProps = async ({ locale = "en", params }) => ({
  props: await getFactionDetailProps(locale, (params?.raceId as raceType) || "american"),
  revalidate: false,
});

export default RaceDetail;
