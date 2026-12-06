import React, { useEffect, useState } from "react";
import {
  Burger,
  Container,
  Group,
  Title,
  Divider,
  Drawer,
  ScrollArea,
  HoverCard,
  Stack,
  Anchor,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import Image from "next/image";
import Link from "next/link";
import { IconChevronDown } from "@tabler/icons-react";
import { ColorSchemeToggle } from "../other/color-scheme-toggle";
import { SearchButton } from "./components/search-button";
import { OnlinePlayers } from "../online-players";
import ExplorerMenu from "./components/ExplorerMenu";
import LeaderboardsMenu from "./components/LeaderboardsMenu";
import LeaderboardsMenuMobile from "./components/LeaderboardsMenuMobile";
import {
  getAboutRoute,
  getDesktopAppRoute,
  getLeaderBoardRoute,
  getLiveGamesRoute,
  getNewsRoute,
  getTournamentsRoute,
  getWikiRoute,
} from "../../src/routes";
import StatisticsMenu from "./components/StatisticsMenu";
import OtherMenu from "./components/OtherMenu";
import config from "../../config";

import classes from "./Header.module.css";
import LanguageSwitcher from "./components/language-switcher";
import { TFunction, useTranslation } from "next-i18next/pages";
import LinkWithOutPrefetch from "../LinkWithOutPrefetch";
import AccountButton from "./components/account-button";

export interface HeaderProps {
  // children?: React.ReactNode;
}

interface MobileViewProps {
  t: TFunction;
}

const MobileView: React.FC<MobileViewProps> = ({ t }) => {
  const [opened, { toggle, close }] = useDisclosure(false);

  return (
    <>
      <Burger
        opened={opened}
        onClick={toggle}
        className={classes.burger}
        size="sm"
        aria-label="Toggle menu"
      />
      <Drawer
        opened={opened}
        onClose={close}
        size="100%"
        padding="md"
        title="Navigation"
        className={classes.hiddenDesktop}
        zIndex={100}
      >
        <ScrollArea style={{ height: "calc(100vh - 60px)" }} mx="-md">
          <Divider my="sm" />
          <Stack px="md">
            <Group>
              <AccountButton t={t} close={close} />
            </Group>
            <Group grow>
              <SearchButton redirectOnClick={true} close={close} t={t} />
            </Group>
            <LeaderboardsMenuMobile classes={classes} close={close} t={t} />

            <StatisticsMenu classes={classes} close={close} t={t} view="mobile" />

            <ExplorerMenu close={close} classes={classes} t={t} view="mobile" />

            <Anchor
              component={Link}
              href={getWikiRoute()}
              className={classes.link}
              onClick={() => close()}
            >
              {t("mainMenu.wiki")}
            </Anchor>

            <Anchor
              component={Link}
              href={getLiveGamesRoute()}
              className={classes.link}
              onClick={() => close()}
            >
              {t("mainMenu.liveGames")}
            </Anchor>

            <Anchor
              component={Link}
              href={getDesktopAppRoute()}
              className={classes.link}
              onClick={() => close()}
            >
              {t("mainMenu.desktopApp")}
            </Anchor>

            <Anchor
              component={Link}
              href={getTournamentsRoute()}
              className={classes.link}
              onClick={() => close()}
            >
              {t("mainMenu.tournaments")}
            </Anchor>

            <Anchor
              component={Link}
              href={getNewsRoute()}
              className={classes.link}
              onClick={() => close()}
            >
              {t("mainMenu.news")}
            </Anchor>

            <OtherMenu close={close} classes={classes} t={t} view="mobile" />

            <Anchor
              component={Link}
              href={getAboutRoute()}
              className={classes.link}
              onClick={() => close()}
            >
              {t("mainMenu.about")}{" "}
            </Anchor>

            <Anchor component={Link} href={config.DONATION_LINK} className={classes.link}>
              <Image
                src="/kofi_s_logo_nolabel.webp"
                width={22}
                height={22}
                alt={"donate button"}
                unoptimized
                style={{ marginRight: "5px" }}
              />
              {t("mainMenu.supportUs")}
            </Anchor>
          </Stack>

          <Divider my="sm" />

          <Group px="md">
            <ColorSchemeToggle onClick={() => close()} />
            <LanguageSwitcher />
          </Group>
        </ScrollArea>
      </Drawer>
    </>
  );
};

interface DesktopViewProps {
  t: TFunction;
}

const DesktopView: React.FC<DesktopViewProps> = ({ t }) => {
  return (
    <>
      <Group className={classes.hiddenMobile} gap={0}>
        <HoverCard width={400} position="bottom" radius="md" shadow="md">
          <HoverCard.Target>
            <div>
              <Anchor component={Link} href={getLeaderBoardRoute()} className={classes.link}>
                <Group gap={3}>
                  {t("mainMenu.leaderboards")}
                  <IconChevronDown size={16} />
                </Group>
              </Anchor>
            </div>
          </HoverCard.Target>
          <HoverCard.Dropdown style={{ overflow: "hidden" }}>
            <LeaderboardsMenu t={t} />
          </HoverCard.Dropdown>
        </HoverCard>
        <StatisticsMenu classes={classes} t={t} view="desktop" />
        <ExplorerMenu classes={classes} close={() => null} t={t} view="desktop" />
        <Anchor component={Link} href={getWikiRoute()} className={classes.link}>
          {t("mainMenu.wiki")}
        </Anchor>
        <Anchor
          component={LinkWithOutPrefetch}
          href={getLiveGamesRoute()}
          className={classes.link}
        >
          {t("mainMenu.liveGames")}
        </Anchor>
        <Anchor component={Link} href={getDesktopAppRoute()} className={classes.link}>
          {t("mainMenu.desktopApp")}
        </Anchor>
        <Anchor component={Link} href={getTournamentsRoute()} className={classes.link}>
          {t("mainMenu.tournaments")}
        </Anchor>
        <Anchor component={Link} href={getNewsRoute()} className={classes.link}>
          {t("mainMenu.news")}
        </Anchor>
        <OtherMenu classes={classes} close={() => null} t={t} view="desktop" />
        <Anchor component={Link} href={getAboutRoute()} className={classes.link}>
          {t("mainMenu.about")}
        </Anchor>
        <Anchor component={Link} href={config.DONATION_LINK} className={classes.link}>
          <Image
            src="/kofi_s_logo_nolabel.webp"
            width={22}
            height={22}
            alt={"donate button"}
            unoptimized
            style={{ marginRight: "5px" }}
          />
          {t("mainMenu.supportUs")}
        </Anchor>
      </Group>

      <Group gap={5} className={classes.hiddenMobile} justify="flex-end">
        <OnlinePlayers t={t} />
        <SearchButton t={t} />
        <ColorSchemeToggle />
        <LanguageSwitcher />
        <AccountButton t={t} />
      </Group>
    </>
  );
};

// Same breakpoint as .hiddenMobile in Header.module.css
const MOBILE_MEDIA_QUERY = "(max-width: 64em)";

/**
 * Returns undefined until mounted, so SSR and hydration render both views (CSS hides
 * the other one). After mount only the matching view stays in the tree, which keeps
 * the hidden view's components out of the mobile interactions (INP).
 */
const useIsMobile = (): boolean | undefined => {
  const [isMobile, setIsMobile] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
    setIsMobile(mediaQuery.matches);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    mediaQuery.addEventListener("change", onChange);
    return () => mediaQuery.removeEventListener("change", onChange);
  }, []);

  return isMobile;
};

export const Header: React.FC<HeaderProps> = () => {
  const { t } = useTranslation("common");
  const isMobile = useIsMobile();

  return (
    <>
      <header className={classes.headerRoot}>
        <Container className={classes.container} fluid>
          <Anchor component={Link} href={"/"} className={classes.link}>
            <Group gap="xs">
              <Image
                src="/logo/android-icon-48x48.png"
                width={30}
                height={30}
                alt={"COH3 Stats logo"}
                unoptimized
              />

              <Title order={1} size="h3">
                COH3 Stats
              </Title>
            </Group>
          </Anchor>
          {isMobile !== true && <DesktopView t={t} />}
          {isMobile !== false && <MobileView t={t} />}
        </Container>
      </header>
    </>
  );
};
