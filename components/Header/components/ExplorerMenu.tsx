import {
  Accordion,
  Anchor,
  Divider,
  Flex,
  Grid,
  Group,
  HoverCard,
  Image,
  Stack,
  Text,
} from "@mantine/core";
import {
  IconChevronDown,
  IconMap2,
  IconMedal,
  IconStars,
  IconTable,
  IconUsersGroup,
  IconBinaryTree,
} from "@tabler/icons-react";
import React from "react";
import { useRouter } from "next/router";
import config from "../../../config";
import { raceType } from "../../../src/coh3/coh3-types";
import { getExplorerPatchRoute } from "../../../src/explorer/explorerPatch";
import FactionIcon from "../../faction-icon";
import {
  getChallengesRoute,
  getDPSCalculatorRoute,
  getExplorerFactionRoute,
  getExplorerFactionUnitsRoute,
  getExplorerFsPerksRoute,
  getExplorerFsUnitsRoute,
  getExplorerFsTechRoute,
  getExplorerMapsRoute,
  getExplorerMapsTableRoute,
  getUnitBrowserRoute,
  getWeaponsRoute,
} from "../../../src/routes";
import { localizedNames } from "../../../src/coh3/coh3-data";
import { getIconsPathOnCDN, internalSlash } from "../../../src/utils";
import LinkWithOutPrefetch from "../../LinkWithOutPrefetch";

interface ExplorerMenuProps {
  view: "mobile" | "desktop";
  classes: Record<string, string>;
  close: () => void;
  t: (key: string) => string;
}

const explorerFactionLink = (
  faction: raceType,
  close: () => void,
  t: (key: string) => string,
  patch: string,
) => {
  const name = faction !== "dak" ? localizedNames[faction] : "DAK";
  const factionRoute = getExplorerPatchRoute(getExplorerFactionRoute(faction), patch);
  const unitsRoute = getExplorerPatchRoute(getExplorerFactionUnitsRoute(faction), patch);

  return (
    <Stack gap={4}>
      <Flex direction="row" align="center" gap={"xs"}>
        <FactionIcon name={faction} width={22} />
        <Anchor c="orange" component={LinkWithOutPrefetch} href={factionRoute} onClick={close}>
          <Text lineClamp={1} fw={500}>
            {name}
          </Text>
        </Anchor>
      </Flex>
      <Divider></Divider>
      <Stack gap={4}>
        <Group gap={4}>
          <Image
            w={20}
            h={20}
            fit="contain"
            src={getIconsPathOnCDN(`/icons/races/common/symbols/building_hq.webp`)}
            alt=""
            fallbackSrc={"https://placehold.co/20x20?text=X"}
          />
          <Anchor c="orange" component={LinkWithOutPrefetch} href={factionRoute} onClick={close}>
            {t("mainMenu.explMenu.buildings")}
          </Anchor>
        </Group>
        <Group gap={4}>
          <Image
            w={20}
            h={20}
            fit="contain"
            src={getIconsPathOnCDN(`/icons/races/common/symbols/building_barracks.webp`)}
            alt=""
            fallbackSrc={"https://placehold.co/20x20?text=X"}
          />
          <Anchor c="orange" component={LinkWithOutPrefetch} href={unitsRoute} onClick={close}>
            {t("mainMenu.explMenu.units")}
          </Anchor>
        </Group>
      </Stack>
      <Divider />
      <Stack gap={4}>
        <Text fw={700}>{t("mainMenu.explMenu.finalStand")}</Text>
        <Group gap={4}>
          <IconBinaryTree size={20} color="var(--mantine-color-teal-6)" />
          <Anchor
            c="teal"
            component={LinkWithOutPrefetch}
            href={getExplorerFsTechRoute(faction)}
            onClick={close}
          >
            {t("mainMenu.explMenu.fsTech")}
          </Anchor>
        </Group>
        <Group gap={4}>
          <IconStars size={20} color="var(--mantine-color-teal-6)" />
          <Anchor
            c="teal"
            component={LinkWithOutPrefetch}
            href={getExplorerFsPerksRoute(faction)}
            onClick={close}
          >
            {t("mainMenu.explMenu.fsPerks")}
          </Anchor>
        </Group>
        <Group gap={4}>
          <IconUsersGroup size={20} color="var(--mantine-color-teal-6)" />
          <Anchor
            c="teal"
            component={LinkWithOutPrefetch}
            href={getExplorerFsUnitsRoute(faction)}
            onClick={close}
          >
            {t("mainMenu.explMenu.fsUnits")}
          </Anchor>
        </Group>
      </Stack>
    </Stack>
  );
};

const DPSLink = ({ close, t }: { close?: () => void; t: (key: string) => string }) => {
  return (
    <Group gap={4}>
      <Image
        w={20}
        h={20}
        fit="contain"
        src={getIconsPathOnCDN("/icons/races/common/symbols/hmg.png")}
        alt=""
        fallbackSrc={"https://placehold.co/20x20?text=X"}
      />
      <Text fw={500}>
        <Anchor
          c="orange"
          component={LinkWithOutPrefetch}
          href={getDPSCalculatorRoute()}
          onClick={close}
        >
          {t("mainMenu.explMenu.dpsCalculator")}
        </Anchor>
      </Text>
    </Group>
  );
};

const UnitBrowserLink = ({ close, t }: { close?: () => void; t: (key: string) => string }) => {
  return (
    <Group gap={4}>
      <Image
        w={20}
        h={20}
        fit="contain"
        src={internalSlash("/unitStats/weaponClass/supportinfantry_icn.png")}
        alt=""
        fallbackSrc={"https://placehold.co/20x20?text=X"}
      />
      <Text fw={500}>
        <Anchor
          c="orange"
          component={LinkWithOutPrefetch}
          href={getUnitBrowserRoute()}
          onClick={close}
        >
          {t("mainMenu.explMenu.unitBrowser")}
        </Anchor>
      </Text>
    </Group>
  );
};

const ChallengesLink = ({ close, t }: { close?: () => void; t: (key: string) => string }) => {
  return (
    <Group gap={4}>
      <IconMedal size={20} />
      <Text fw={500}>
        <Anchor
          c="orange"
          component={LinkWithOutPrefetch}
          href={getChallengesRoute()}
          onClick={close}
        >
          {t("mainMenu.explMenu.challenges")}
        </Anchor>
      </Text>
    </Group>
  );
};

const WeaponsLink = ({ close, t }: { close?: () => void; t: (key: string) => string }) => {
  return (
    <Group gap={4}>
      <Image
        w={20}
        h={20}
        fit="contain"
        src={getIconsPathOnCDN("/icons/unit_status/bw2/generic_infantry_boost.png")}
        alt=""
        fallbackSrc={"https://placehold.co/20x20?text=X"}
      />
      <Text fw={500}>
        <Anchor
          c="orange"
          component={LinkWithOutPrefetch}
          href={getWeaponsRoute()}
          onClick={close}
        >
          {t("mainMenu.explMenu.weapons")}
        </Anchor>
      </Text>
    </Group>
  );
};

const MapsLink = ({ close, t }: { close?: () => void; t: (key: string) => string }) => {
  return (
    <Group gap={4}>
      <IconMap2 size={20} />
      <Text fw={500}>
        <Anchor
          c="orange"
          component={LinkWithOutPrefetch}
          href={getExplorerMapsRoute()}
          onClick={close}
        >
          {t("mainMenu.explMenu.maps")}
        </Anchor>
      </Text>
    </Group>
  );
};

const MapsTableLink = ({ close, t }: { close?: () => void; t: (key: string) => string }) => {
  return (
    <Group gap={4}>
      <IconTable size={20} />
      <Text fw={500}>
        <Anchor
          c="orange"
          component={LinkWithOutPrefetch}
          href={getExplorerMapsTableRoute()}
          onClick={close}
        >
          {t("mainMenu.explMenu.mapsTable")}
        </Anchor>
      </Text>
    </Group>
  );
};

const ExplorerMenu: React.FC<ExplorerMenuProps> = ({ classes, close, t, view }) => {
  const { pathname, query } = useRouter();
  const patch =
    pathname === "/explorer/patch/[patch]/races/[...path]" &&
    typeof query.patch === "string" &&
    Object.hasOwn(config.patches, query.patch)
      ? query.patch
      : config.latestPatch;

  const mobileView = (
    <Group className={classes.hiddenDesktop} grow>
      <Accordion chevronPosition="right">
        <Accordion.Item value="explorer_menu">
          <Accordion.Control className={classes.link}>
            <Text fw="500">{t("mainMenu.explorer")}</Text>
          </Accordion.Control>
          <Accordion.Panel>
            <Stack>
              {explorerFactionLink("german", close, t, patch)}
              {explorerFactionLink("american", close, t, patch)}
              {explorerFactionLink("dak", close, t, patch)}
              {explorerFactionLink("british", close, t, patch)}
            </Stack>
            <Divider my="sm" />
            <Stack gap={4}>
              <Text fw={700}>{t("mainMenu.explMenu.tools")}</Text>
              <DPSLink close={close} t={t} />
              <UnitBrowserLink close={close} t={t} />
              <ChallengesLink close={close} t={t} />
              <WeaponsLink close={close} t={t} />
              <MapsLink close={close} t={t} />
              <MapsTableLink close={close} t={t} />
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </Group>
  );

  const desktopView = (
    <Group className={classes.hiddenMobile}>
      <HoverCard width={910} position="bottom" radius="md" shadow="md">
        <HoverCard.Target>
          <Anchor href={"/explorer"} component={LinkWithOutPrefetch} className={classes.link}>
            <Group gap={3}>
              {t("mainMenu.explorer")}
              <IconChevronDown className={classes.hiddenMobile} size={16} />
            </Group>
          </Anchor>
        </HoverCard.Target>
        <HoverCard.Dropdown style={{ overflow: "hidden" }}>
          <Grid gap={8} columns={4}>
            <Grid.Col span={3}>
              <Grid columns={4} align="center">
                <Grid.Col span={1}>
                  {explorerFactionLink("german", () => null, t, patch)}
                </Grid.Col>
                <Grid.Col span={1}>
                  {explorerFactionLink("american", () => null, t, patch)}
                </Grid.Col>
                <Grid.Col span={1}>{explorerFactionLink("dak", () => null, t, patch)}</Grid.Col>
                <Grid.Col span={1}>
                  {explorerFactionLink("british", () => null, t, patch)}
                </Grid.Col>
              </Grid>
            </Grid.Col>
            <Grid.Col span={1}>
              <Stack gap={4}>
                <Text fw={700}>{t("mainMenu.explMenu.tools")}</Text>
                <Divider />
                <DPSLink close={() => null} t={t} />
                <UnitBrowserLink close={() => null} t={t} />
                <ChallengesLink close={() => null} t={t} />
                <WeaponsLink close={() => null} t={t} />
                <MapsLink close={() => null} t={t} />
                <MapsTableLink close={() => null} t={t} />
              </Stack>
            </Grid.Col>
          </Grid>
        </HoverCard.Dropdown>
      </HoverCard>
    </Group>
  );

  return view === "mobile" ? mobileView : desktopView;
};

export default ExplorerMenu;
