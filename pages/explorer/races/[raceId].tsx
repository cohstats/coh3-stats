import { GetStaticPaths, GetStaticProps, NextPage } from "next";
import Head from "next/head";
import { generateNextSeo } from "next-seo/pages";
import { useRouter } from "next/router";
import { Button, Card, Flex, Stack, Text, Title, Container } from "@mantine/core";
import { IconArrowRight } from "@tabler/icons-react";
import { localizedNames } from "../../../src/coh3/coh3-data";
import { raceType, raceTypeArray } from "../../../src/coh3/coh3-types";
import { BuildingCard } from "../../../components/unit-cards/building-description-card";
import FactionIcon from "../../../components/faction-icon";
import { FactionSwitch } from "../../../components/faction-switch";
import { BuildingType } from "../../../src/coh3";
import type { BattlegroupResolvedType } from "../../../src/unitStats";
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
import { getExplorerPatchRoute } from "../../../src/explorer/explorerPatch";
import Link from "next/link";
import { useEffect } from "react";
import { AnalyticsExplorerFactionView } from "../../../src/firebase/analytics";
import { useTranslation } from "next-i18next/pages";
import nextI18NextConfig from "../../../next-i18next.config";
import config from "../../../config";
import PageJsonLd from "../../../components/page-json-ld";

import {
  getFactionDetailProps,
  type PreCalculatedBuilding,
} from "../../../src/explorer/faction-data.server";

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

        <Button
          component={Link}
          href={getExplorerPatchRoute(getExplorerFactionUnitsRoute(raceToFetch), patch)}
          variant="default"
          radius="md"
          mt="md"
          rightSection={<IconArrowRight size={16} />}
        >
          {t("common:finalStand.multiplayerUnits")}
        </Button>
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

export const getStaticProps: GetStaticProps = async ({ locale = "en", params }) => ({
  props: await getFactionDetailProps(locale, (params?.raceId as raceType) || "american"),
  revalidate: false,
});

export default RaceDetail;
