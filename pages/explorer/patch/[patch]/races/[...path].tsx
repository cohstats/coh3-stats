import type { GetServerSideProps, InferGetServerSidePropsType } from "next";
import { Alert, Button, Group, Stack } from "@mantine/core";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { useTranslation } from "next-i18next/pages";
import { useRouter } from "next/router";
import config from "../../../../../config";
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

export const getServerSideProps: GetServerSideProps<HistoricalPageProps> = async ({
  params,
  locale = "en",
  res,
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
    return { redirect: { destination: currentPath, permanent: false } };
  }
  try {
    if (unit) {
      const { _nextI18Next, ...data } = await getUnitDetailProps(locale, raceId, unit, patch);
      return { props: { kind: "unit", data, _nextI18Next } };
    }
    if (section) {
      const { _nextI18Next, ...data } = await getFactionUnitsProps(locale, raceId, patch);
      return { props: { kind: "units", data, _nextI18Next } };
    }
    const { _nextI18Next, ...data } = await getFactionDetailProps(locale, raceId, patch);
    return { props: { kind: "faction", data, _nextI18Next } };
  } catch (error) {
    console.error(`Failed to load Explorer patch ${patch} for ${currentPath}:`, error);
    res.setHeader("Cache-Control", "no-store");
    return {
      props: {
        kind: "error",
        path: currentPath,
        patch,
        ...(await serverSideTranslations(locale, ["common", "explorer"])),
      },
    };
  }
};

const HistoricalExplorerPage = (
  props: InferGetServerSidePropsType<typeof getServerSideProps>,
) => {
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
