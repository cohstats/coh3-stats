import { useRouter } from "next/router";
import { GetStaticPaths, GetStaticProps, NextPage } from "next";
import Head from "next/head";
import { generateNextSeo } from "next-seo/pages";
import { IconBarrierBlock, IconSearch } from "@tabler/icons-react";
import {
  Anchor,
  Card,
  Flex,
  Grid,
  Group,
  Stack,
  Text,
  Title,
  Container,
  TextInput,
} from "@mantine/core";

import { raceType, raceTypeArray } from "../../../../../src/coh3/coh3-types";
import {
  generateLanguageAlternates,
  generateKeywordsString,
  getLocalizedUrl,
} from "../../../../../src/seo-utils";
import { localizedNames } from "../../../../../src/coh3/coh3-data";
import { getMappings } from "../../../../../src/unitStats/mappings";
import { isFinalStandUnit, omitSquadFormation, SbpsType } from "../../../../../src/unitStats";
import FactionIcon from "../../../../../components/faction-icon";
import { UnitDescriptionCard } from "../../../../../components/unit-cards/unit-description-card";
import LinkWithOutPrefetch from "../../../../../components/LinkWithOutPrefetch";
import { FinalStandUnitsSwitch } from "../../../../../components/final-stand-units-switch";
import { FactionSwitch } from "../../../../../components/faction-switch";
import unitListCardClasses from "../../../../../components/unit-cards/unit-list-card.module.css";
import {
  getExplorerFactionRoute,
  getExplorerFactionUnitsRoute,
  getExplorerFsUnitsRoute,
  getExplorerUnitRoute,
  getExplorerRoute,
} from "../../../../../src/routes";
import { getUnitListLinks } from "../../../../../src/structured-data";
import PageJsonLd from "../../../../../components/page-json-ld";
import { useEffect, useState } from "react";
import { AnalyticsExplorerFactionUnitsView } from "../../../../../src/firebase/analytics";
import { getUnitStatsCOH3Descriptions } from "../../../../../src/unitStats/descriptions";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import nextI18NextConfig from "../../../../../next-i18next.config";
import config from "../../../../../config";
import { useTranslation } from "next-i18next/pages";

import { ExplorerPatchSelector } from "../../../../../components/explorer-patch-selector";
import { getExplorerPatchRoute } from "../../../../../src/explorer/explorerPatch";
import { getDpsData } from "../../../../../src/unitStats/dpsData.server";

interface UnitDetailProps {
  patch: string;
  units: SbpsType[];
  raceToFetch: raceType;
  descriptions: Record<string, Record<string, string | null>>;
}

const ExplorerUnits: NextPage<UnitDetailProps> = ({
  units,
  raceToFetch,
  descriptions,
  patch,
}) => {
  const { locale = "en" } = useRouter();
  const { t } = useTranslation("explorer");
  const { t: tCommon } = useTranslation("common");
  const localizedRace = localizedNames[raceToFetch];
  const [searchValue, setSearchValue] = useState("");

  useEffect(() => {
    AnalyticsExplorerFactionUnitsView(raceToFetch);
  }, []);

  const pageTitle = `${localizedRace} Units - COH3 Explorer`;
  const pageDescription = `Browse all ${localizedRace} units in Company of Heroes 3 and see their stats, costs and weapons.`;
  const path = getExplorerFactionUnitsRoute(raceToFetch);
  const factionIcon = `${config.SITE_URL}/icons/general/${raceToFetch}.webp`;
  const metaKeywords = generateKeywordsString([
    `${localizedRace} coh3`,
    `Unit List ${localizedRace}`,
  ]);

  // Final Stand (DLC / co-op vs AI) units have their own dedicated page - see `FinalStandUnitsSwitch`.
  const filteredUnits = units.filter((unit) => {
    if (isFinalStandUnit(unit)) return false;
    if (!searchValue) return true;
    const searchLower = searchValue.toLowerCase();
    return (
      unit.ui.screenName?.toLowerCase().includes(searchLower) ||
      unit.ui.helpText?.toLowerCase().includes(searchLower) ||
      unit.ui.briefText?.toLowerCase().includes(searchLower)
    );
  });

  // Split filtered units into 4 categories
  const infantryUnits = filteredUnits.filter((unit) => unit.unitType === "infantry");
  const teamWeaponUnits = filteredUnits.filter((unit) => unit.unitType === "team_weapons");
  const vehicleUnits = filteredUnits.filter((unit) => unit.unitType === "vehicles");
  const emplacementUnits = filteredUnits.filter((unit) => unit.unitType === "emplacements");

  // Helper function to render a unit category
  const renderUnitCategory = (title: string, units: SbpsType[]) => {
    if (units.length === 0) return null;

    return (
      <Stack gap="md">
        <Title order={3}>{title}</Title>
        <Grid>
          {units.map(({ id, ui }) => {
            if (ui.screenName) {
              return (
                <Grid.Col key={id} span={{ xs: 12, md: 6 }}>
                  <Anchor
                    c="undefined"
                    underline={"never"}
                    style={{
                      "&:hover": {
                        textDecoration: "none",
                      },
                    }}
                    component={LinkWithOutPrefetch}
                    href={getExplorerPatchRoute(getExplorerUnitRoute(raceToFetch, id), patch)}
                  >
                    <Card
                      p={{ base: "xs", sm: "md" }}
                      radius="md"
                      withBorder
                      className={unitListCardClasses.card}
                    >
                      <UnitDescriptionCard
                        faction={raceToFetch}
                        desc={{
                          screen_name: ui.screenName,
                          help_text: ui.helpText,
                          brief_text: ui.briefText,
                          symbol_icon_name: ui.symbolIconName,
                          icon_name: ui.iconName,
                        }}
                        placement="list"
                      />
                    </Card>
                  </Anchor>
                </Grid.Col>
              );
            } else {
              return null;
            }
          })}
        </Grid>
      </Stack>
    );
  };

  return (
    <>
      <Head>
        {generateNextSeo({
          title: pageTitle,
          description: pageDescription,
          canonical: getLocalizedUrl(path, locale),
          openGraph: {
            title: pageTitle,
            description: pageDescription,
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
              content: metaKeywords,
            },
          ],
          languageAlternates: generateLanguageAlternates(path),
        })}
      </Head>
      <PageJsonLd
        path={path}
        name={pageTitle}
        description={pageDescription}
        breadcrumbName={tCommon("mainMenu.explMenu.units")}
        trail={[
          { name: t("common:mainMenu.explorer"), path: getExplorerRoute() },
          {
            name: localizedRace,
            path: getExplorerPatchRoute(getExplorerFactionRoute(raceToFetch), patch),
          },
        ]}
        image={factionIcon}
        // What the page lists without a search, the Final Stand units have their own page.
        items={getUnitListLinks(
          units.filter((unit) => !isFinalStandUnit(unit)),
          raceToFetch,
        )}
      />
      <Container fluid p={0} mih={"80vh"}>
        <Flex direction="row" align="flex-start" justify="space-between" gap="md" wrap="wrap">
          <Flex direction="row" align="center" gap="md">
            <FactionIcon name={raceToFetch} width={80}></FactionIcon>
            <Stack gap="xs">
              <Title order={1} size={"h2"}>
                {localizedRace} - {tCommon("finalStand.multiplayerUnits")}
              </Title>
              {descriptions[raceToFetch]?.description && (
                <Text size="md">{descriptions[raceToFetch].description}</Text>
              )}
            </Stack>
          </Flex>
          <FactionSwitch
            races={raceTypeArray}
            activeRace={raceToFetch}
            getHref={(race) => getExplorerPatchRoute(getExplorerFactionUnitsRoute(race), patch)}
          />
        </Flex>

        <Stack mt={32}>
          <Flex
            direction="row"
            align="center"
            justify="space-between"
            gap="md"
            wrap="wrap"
            rowGap="sm"
          >
            <Title order={2}>{tCommon("finalStand.multiplayerUnits")}</Title>
            <Group gap="lg" wrap="wrap">
              <ExplorerPatchSelector path={path} patch={patch} />
              <FinalStandUnitsSwitch
                checked={false}
                standardHref={getExplorerPatchRoute(path, patch)}
                finalStandHref={getExplorerFsUnitsRoute(raceToFetch)}
              />
              <TextInput
                placeholder="Search units"
                leftSection={<IconSearch size="1rem" />}
                value={searchValue}
                onChange={(event) => setSearchValue(event.currentTarget.value)}
                style={{ maxWidth: 300 }}
              />
            </Group>
          </Flex>

          {renderUnitCategory("Infantry", infantryUnits)}
          {renderUnitCategory("Team Weapons", teamWeaponUnits)}
          {renderUnitCategory("Vehicles", vehicleUnits)}
          {renderUnitCategory("Emplacements", emplacementUnits)}
        </Stack>
        <Flex direction="row" align="center" gap={16} mt={24}>
          <IconBarrierBlock size={50} />
          <Text c="orange.6" fs="italic">
            {t("unitPage.importantNote")}
          </Text>
        </Flex>
      </Container>
    </>
  );
};

export const getFactionUnitsProps = async (
  locale: string,
  raceToFetch: raceType,
  patch = config.latestPatch,
) => {
  const { sbpsData } =
    patch === config.latestPatch ? await getMappings(locale) : await getDpsData(patch);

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
    descriptions: getUnitStatsCOH3Descriptions(locale),
    ...(await serverSideTranslations(locale, ["common", "explorer"])),
  };
};

export const getStaticProps: GetStaticProps = async ({ locale = "en", params }) => ({
  props: await getFactionUnitsProps(locale, (params?.raceId as raceType) || "american"),
  revalidate: false,
});

export const getStaticPaths: GetStaticPaths<{ raceId: string }> = async () => {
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

export default ExplorerUnits;
