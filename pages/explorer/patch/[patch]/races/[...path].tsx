import type { GetStaticPaths, GetStaticProps, InferGetStaticPropsType } from "next";
import { Alert, Button, Group, Stack } from "@mantine/core";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { useTranslation } from "next-i18next/pages";
import { useRouter } from "next/router";
import config from "../../../../../config";
import nextI18NextConfig from "../../../../../next-i18next.config";
import { getMappings } from "../../../../../src/unitStats/mappings";
import { raceTypeArray, type raceType } from "../../../../../src/coh3/coh3-types";
import { ExplorerPatchSelector } from "../../../../../components/explorer-patch-selector";
import FactionDetail from "../../../races/[raceId]";
import FactionUnits from "../../../races/[raceId]/units";
import UnitDetail from "../../../races/[raceId]/units/[unitId]";

import { getUnitDetailProps } from "../../../../../src/explorer/unit-detail-data.server";
import {
  getFactionDetailProps,
  getFactionUnitsProps,
} from "../../../../../src/explorer/faction-data.server";

type PageData<Loader extends (...args: never[]) => Promise<object>> = Omit<
  Awaited<ReturnType<Loader>>,
  "_nextI18Next"
>;
type HistoricalPageProps = (
  | { kind: "faction"; data: PageData<typeof getFactionDetailProps> }
  | { kind: "units"; data: PageData<typeof getFactionUnitsProps> }
  | { kind: "unit"; data: PageData<typeof getUnitDetailProps> }
  | { kind: "error"; patch: string; path: string }
) &
  Awaited<ReturnType<typeof serverSideTranslations>>;

type HistoricalPageParams = { patch: string; path: string[] };

// A failed (or partly failed) load is cached only briefly, so a visit after this many seconds tries again.
const FAILED_LOAD_REVALIDATE_SECONDS = 60;

// Older patches are never generated at build time. Each page is rendered on its first
// request and then cached; the data of an older patch does not change.
export const getStaticPaths: GetStaticPaths<HistoricalPageParams> = async () => ({
  paths: [],
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps<HistoricalPageProps, HistoricalPageParams> = async ({
  params,
  locale = "en",
}) => {
  const patch = params?.patch;
  const path = params?.path;
  if (typeof patch !== "string" || !Object.hasOwn(config.patches, patch) || !Array.isArray(path))
    return { notFound: true };
  const [race, section, unit] = path;
  if (
    !raceTypeArray.includes(race as raceType) ||
    path.length > 3 ||
    (section !== undefined && section !== "units")
  ) {
    return { notFound: true };
  }
  const raceId = race as raceType;
  const currentPath = `/explorer/races/${path.map(encodeURIComponent).join("/")}`;
  if (patch === config.latestPatch) {
    // Next.js does not add the locale to a redirect, keep the visitor's language.
    const localePrefix = locale === nextI18NextConfig.i18n.defaultLocale ? "" : `/${locale}`;
    return { redirect: { destination: `${localePrefix}${currentPath}`, permanent: false } };
  }
  try {
    if (unit) {
      const { _nextI18Next, ...data } = await getUnitDetailProps(locale, raceId, unit, patch);
      // A unit of the latest patch that is missing in this one gets the "unavailable in patch" page,
      // so the visitor can pick another patch. Anything else is a 404.
      if ("error" in data.calculatedData) {
        const { sbpsData } = await getMappings(locale);
        if (!sbpsData.some((squad) => squad.id === unit)) return { notFound: true };
      }
      return {
        props: { kind: "unit", data, _nextI18Next },
        // Without the temporary formation failure the page never changes.
        revalidate: data.formationPreviewFailed ? FAILED_LOAD_REVALIDATE_SECONDS : false,
      };
    }
    if (section) {
      const { _nextI18Next, ...data } = await getFactionUnitsProps(locale, raceId, patch);
      return { props: { kind: "units", data, _nextI18Next }, revalidate: false };
    }
    const { _nextI18Next, ...data } = await getFactionDetailProps(locale, raceId, patch);
    return { props: { kind: "faction", data, _nextI18Next }, revalidate: false };
  } catch (error) {
    console.error(`Failed to load Explorer patch ${patch} for ${currentPath}:`, error);
    return {
      revalidate: FAILED_LOAD_REVALIDATE_SECONDS,
      props: {
        kind: "error",
        path: currentPath,
        patch,
        ...(await serverSideTranslations(locale, ["common", "explorer"])),
      },
    };
  }
};

const HistoricalExplorerPage = (props: InferGetStaticPropsType<typeof getStaticProps>) => {
  const router = useRouter();
  const { t } = useTranslation("explorer");
  switch (props.kind) {
    case "faction":
      return <FactionDetail {...props.data} />;
    case "units":
      return <FactionUnits {...props.data} />;
    case "unit":
      return <UnitDetail {...props.data} />;
    case "error":
      return (
        <Stack align="flex-start">
          <ExplorerPatchSelector patch={props.patch} path={props.path} />
          <Alert color="red">
            <Group>
              {t("historicalPatch.failed", { patch: props.patch })}
              <Button onClick={() => router.reload()}>{t("dpsCompareUi.patch.retry")}</Button>
            </Group>
          </Alert>
        </Stack>
      );
  }
};

export default HistoricalExplorerPage;
