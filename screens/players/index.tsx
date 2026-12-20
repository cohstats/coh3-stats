import { PlayerCardDataType, ProcessedPlayerProfile } from "../../src/coh3/coh3-types";
import type { PrivacyKey } from "../../src/players/player-settings";
import type { PlayerTabsInitialData } from "../../src/players/player-stats";
import { calculatePlayerSummary, PlayerSummaryType } from "../../src/players/utils";
import { localizedNames } from "../../src/coh3/coh3-data";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";
import { useTranslation } from "next-i18next/pages";
import {
  AnalyticsPlayerCardActivityView,
  AnalyticsPlayerCardDetailedStatsView,
  AnalyticsPlayerCardMatchView,
  AnalyticsPlayerCardNemesisView,
  AnalyticsPlayerCardTournamentsView,
  AnalyticsPlayerCardView,
} from "../../src/firebase/analytics";
import {
  Anchor,
  Avatar,
  Container,
  Group,
  Space,
  Stack,
  Tabs,
  Title,
  Tooltip,
} from "@mantine/core";
import { IconLock } from "@tabler/icons-react";
import Head from "next/head";
import { generateNextSeo } from "next-seo/pages";
import { createPlayerSEO } from "../../src/seo-utils";
import Link from "next/link";
import { Steam } from "../../components/icon/steam";
import { PSNIcon } from "../../components/icon/psn";
import { XboxIcon } from "../../components/icon/xbox";
import ErrorCard from "../../components/error-card";
import { isBrowserEnv } from "../../src/utils";
import CountryFlag from "../../components/country-flag";
import PlayerIdIcon from "./tabs/components/player-id-icon";
import PlayerSummary from "./tabs/components/player-summary";
import PlayerSocialLinks from "./tabs/components/player-social-links";
import PlayerCardBackground from "./tabs/components/player-card-background";
import { useOwnPlayerProfile } from "../../src/players/use-own-player-profile";
import { toBackgroundSetting } from "../../src/players/player-backgrounds";
import DetailedStatsTab from "./tabs/detailed-stats-tab/detailed-stats-tab";
import PlayerRecentMatchesTab from "./tabs/recent-matches-tab/player-recent-matches-tab";
import PlayerStandingsTab from "./tabs/standings-tab/player-standings-tab";
import ActivityTab from "./tabs/activity-tab/activity-tab";
import NemesisTab from "./tabs/nemesis-tab";
import TournamentsTab from "./tabs/tournaments-tab/tournaments-tab";
import type { PlayerTournamentsData } from "../../src/players/tournaments";
import TeamsStandingsTab from "./tabs/teams-standings-tab/teams-standings-tab";
import TeamDetailsTab from "./tabs/team-details-tab/team-details-tab";
import HiddenByPlayer from "./tabs/components/hidden-by-player";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import config from "../../config";
import { getPlayerCardRoute, getSettingsRoute } from "../../src/routes";
import PageJsonLd from "../../components/page-json-ld";
import { getPlayerJsonLd } from "../../src/structured-data";

const SETTINGS_TAB_VALUE = "settings";

/** Tabs that show one Privacy Setting, disabled when the Player made it private */
const PRIVATE_TAB_KEYS: Partial<Record<string, PrivacyKey>> = {
  standingsDetails: "detailedStats",
  teamsStandings: "teamStandings",
  activity: "activity",
  nemesis: "nemesis",
};

/**
 * A player card tab. A tab the Player made private stays visible but can't be opened, a tooltip
 * says why. It isn't a disabled button, so the tooltip still gets the hover.
 */
const PlayerTab = ({
  value,
  label,
  isPrivate,
  privateLabel,
}: {
  value: string;
  label: string;
  isPrivate: boolean;
  privateLabel: string;
}) => {
  if (!isPrivate) {
    return (
      <Tabs.Tab value={value} data-testid={`player-tab-${value}`}>
        {label}
      </Tabs.Tab>
    );
  }
  return (
    // Also on keyboard focus and touch, the tab can't be opened so this is the only explanation
    <Tooltip label={privateLabel} withArrow events={{ hover: true, focus: true, touch: true }}>
      <Tabs.Tab
        value={value}
        data-testid={`player-tab-${value}`}
        mod={{ disabled: true, private: true }}
        aria-disabled
        leftSection={<IconLock size={14} aria-hidden />}
      >
        {label}
      </Tabs.Tab>
    </Tooltip>
  );
};

/**
 * Last item of the tab row: a link to the visitor's own settings (or the login first). It never
 * becomes the active tab, the tab change handler ignores it.
 */
const SettingsTabLink = ({ label }: { label: string }) => {
  // Tabs.Tab renders a polymorphic UnstyledButton, its typings only allow button props.
  // An inactive tab gets tabIndex -1 and the arrow keys skip non-`tab` roles, so the link sets
  // its own tabIndex to stay reachable with the keyboard.
  const linkProps = {
    component: Link,
    href: getSettingsRoute(),
    role: "link",
    tabIndex: 0,
  } as Record<string, unknown>;
  return (
    <Tabs.Tab value={SETTINGS_TAB_VALUE} data-testid="player-tab-settings" {...linkProps}>
      {label}
    </Tabs.Tab>
  );
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const createPlayerHeadDescription = (
  playerData: PlayerCardDataType,
  playerSummary: PlayerSummaryType,
): string => {
  return `Player card for player ${playerData.info.name} - coh3stats.com
  Best ALLIES ELO ${playerSummary.bestAlliesElo.bestElo} in ${
    playerSummary.bestAlliesElo.inMode
  } as ${localizedNames[playerSummary.bestAlliesElo.inFaction]}.
  Best AXIS ELO ${playerSummary.bestAxisElo.bestElo} in ${playerSummary.bestAxisElo.inMode} as ${
    localizedNames[playerSummary.bestAxisElo.inFaction]
  }.
  Total games ${playerSummary.totalGames} with Win Rate ${Math.round(
    playerSummary.winRate * 100,
  )}%.
  Last match ${new Date(playerSummary.lastMatchDate * 1000).toLocaleString()}`;
};

/**
 *
 * Example url http://localhost:3000/players/26631
 * For player card ^^
 *
 * For player card with matches http://localhost:3000/players/26631?view=recentMatches
 *
 * @param playerID
 * @param data
 * @param error
 * @constructor
 */

// @ts-ignore
const PlayerCard = ({
  playerID,
  playerDataAPI,
  error,
  playerProfile: publicPlayerProfile,
  initialTabsData,
  tournamentData,
}: {
  playerID: string;
  playerDataAPI: PlayerCardDataType | null;
  error: string;
  // From /players/:id/profile, null when it failed to load
  playerProfile: ProcessedPlayerProfile | null;
  // Data of the tab the page was opened on (deep link)
  initialTabsData: PlayerTabsInitialData;
  // Loaded with SSR only for the tournaments view
  tournamentData: PlayerTournamentsData | null;
}) => {
  const { push, query, asPath, locale, defaultLocale } = useRouter();
  const { view } = query;
  const { t } = useTranslation("players");

  const playerData = playerDataAPI;
  // The logged-in Player sees their own card uncached, with what they just saved
  const playerProfile = useOwnPlayerProfile(playerID, publicPlayerProfile);
  // Default to steam
  const platform = playerData?.platform || "steam";

  // This adds username to the url
  useEffect(() => {
    const cleanName = playerData?.info.name.replace(/[^a-zA-Z0-9-_]/g, "");

    if ((cleanName && asPath.includes(cleanName)) || cleanName === undefined) return;

    // Use History API to update URL without affecting browser history
    if (isBrowserEnv()) {
      const originalUrl = new URL(asPath, window.location.origin);
      const originalQuery = originalUrl.searchParams;

      // Construct the path with locale prefix if not default locale
      const localePrefix = locale && locale !== defaultLocale ? `/${locale}` : "";
      const newURL = new URL(
        `${localePrefix}/players/${playerID}/${cleanName}`,
        window.location.origin,
      );
      newURL.search = originalQuery.toString();

      // Use history.replaceState to update URL without affecting navigation
      window.history.replaceState(
        { ...window.history.state, as: newURL.toString(), url: newURL.pathname + newURL.search },
        "",
        newURL.toString(),
      );
    }
    // view is needed, because the non-shallow navigation to the tournaments tab drops the name from the url
  }, [playerID, locale, defaultLocale, view]);

  useEffect(() => {
    if (view === "recentMatches") {
      AnalyticsPlayerCardMatchView(playerID);
    } else if (view === "standingsDetails") {
      AnalyticsPlayerCardDetailedStatsView(playerID);
    } else if (view === "activity") {
      AnalyticsPlayerCardActivityView(playerID);
    } else if (view === "nemesis") {
      AnalyticsPlayerCardNemesisView(playerID);
    } else if (view === "tournaments") {
      AnalyticsPlayerCardTournamentsView(playerID);
    } else if (view === "teamsStandings") {
      // You can add analytics tracking for the new tab if needed
      AnalyticsPlayerCardView(playerID);
    } else if (view === "teamDetails") {
      // Analytics tracking for team details tab
      AnalyticsPlayerCardView(playerID);
    } else {
      AnalyticsPlayerCardView(playerID);
    }
  }, [playerID, view]);

  // The active tab is switched right away, router query is updated only after the navigation
  // finishes - for the non-shallow tournaments tab that is after SSR, so the tab shows its loader meanwhile
  const currentView = (view as string) || "standings";
  const [activeTab, setActiveTab] = useState(currentView);
  useEffect(() => {
    // Sync with the url, eg on browser back / forward
    setActiveTab(currentView);
  }, [currentView]);

  // Unknown privacy (the profile failed to load) keeps the tabs open, the tab data fail closed
  const privateSettings = playerProfile?.settings.private;
  const isTabPrivate = (tab: string) => {
    const key = PRIVATE_TAB_KEYS[tab];
    return !!key && !!privateSettings?.[key];
  };

  const tabChangeFunction = async (value: any) => {
    // "Settings" is a link to /settings, not a view of the card
    if (value === SETTINGS_TAB_VALUE) return;
    // Private tabs can't be opened (click or arrow keys)
    if (isTabPrivate(value)) return;
    setActiveTab(value);
    // Keep only the route param, the filters of the old tab (faction, type, team) don't apply to the new one
    await push({ query: { playerID: query.playerID, view: value } }, undefined, {
      // Tournament data are loaded with SSR, so we need to run getServerSideProps for this tab
      shallow: value !== "tournaments",
    });
  };

  if (error || !playerData) {
    return (
      <Container size="lg">
        <ErrorCard title={t("card.error.title")} body={error} />
      </Container>
    );
  }

  const viewTitleKeys = {
    recentMatches: "card.titleWithView.recentMatches",
    standingsDetails: "card.titleWithView.standingsDetails",
    activity: "card.titleWithView.activity",
    nemesis: "card.titleWithView.nemesis",
    teamsStandings: "card.titleWithView.teamsStandings",
    teamDetails: "card.titleWithView.teamDetails",
    tournaments: "card.titleWithView.tournaments",
  };

  const playerSummary = calculatePlayerSummary(playerData.standings);
  // Only what the Player picked; a missing profile or an old backend without the field = off
  const cardBackground = toBackgroundSetting(playerProfile?.settings.background);

  // Create SEO props for player page
  const seoProps = createPlayerSEO(t, playerData, playerSummary, platform, locale);

  // The Steam profile and avatar are shown only for the Steam players with a Steam id
  const steamProfileUrl =
    platform === "steam"
      ? playerData.steamData?.profileurl ||
        (playerData.info.steamID
          ? `https://steamcommunity.com/profiles/${playerData.info.steamID}`
          : undefined)
      : undefined;

  // Override title based on current view
  const pageTitle = t(viewTitleKeys[view as keyof typeof viewTitleKeys] || "card.title", {
    name: playerData.info.name,
  });

  return (
    <>
      <Head>
        {generateNextSeo({
          ...seoProps,
          title: pageTitle,
        })}
      </Head>
      <PageJsonLd
        path={getPlayerCardRoute(playerData.info.relicID)}
        name={seoProps.title ?? ""}
        description={seoProps.description}
        breadcrumbName={playerData.info.name}
        type="ProfilePage"
        mainEntity={getPlayerJsonLd({
          name: playerData.info.name,
          relicId: playerData.info.relicID,
          image: platform === "steam" ? playerData.steamData?.avatarmedium : undefined,
          steamProfileUrl,
        })}
      />
      <Container fluid p={0} pos="relative" data-testid="player-card">
        {cardBackground && (
          <PlayerCardBackground left={cardBackground.left} right={cardBackground.right} />
        )}
        <Container
          fluid
          pos="relative"
          pl={{ base: 1, xs: "md" }}
          pr={{ base: 1, xs: "md" }}
          pb={{ base: "xs", md: 0 }}
        >
          <Group justify={"space-between"}>
            <Group>
              <Avatar
                src={playerData.steamData?.avatarmedium}
                imageProps={{ loading: "lazy" }}
                alt={playerData.info.name}
                radius="sm"
                size="xl"
                mt={5}
                data-testid="player-avatar"
              />
              <Stack gap={"xs"}>
                <Group>
                  <CountryFlag
                    countryCode={playerData.info.country || "xx"}
                    width={40}
                    height={30}
                  />
                  <Title data-testid="player-name"> {playerData.info.name}</Title>
                </Group>
                <Group gap={"xs"}>
                  <PlayerIdIcon
                    relicID={playerData.info.relicID}
                    steamID={playerData.info.steamID || undefined}
                  />
                  {platform === "steam" && (
                    <Anchor
                      component={Link}
                      href={
                        playerData.steamData?.profileurl ||
                        `https://steamcommunity.com/profiles/${playerData.info.steamID}`
                      }
                      target="_blank"
                    >
                      <Steam label="Steam Profile" />
                    </Anchor>
                  )}
                  {platform === "psn" && <PSNIcon label="Play Station player" />}
                  {platform === "xbox" && <XboxIcon label="XBOX player" />}
                  <PlayerSocialLinks socials={playerProfile?.settings.socials} />
                </Group>
              </Stack>
            </Group>
            <PlayerSummary
              playerSummary={playerSummary}
              highestRankTier={playerData.highestRankTier}
            />
          </Group>
        </Container>
        <Tabs
          pos="relative"
          variant={"outline"}
          keepMounted={false}
          value={activeTab}
          onChange={tabChangeFunction}
        >
          {/* Room between the header icons and the tabs, phones already get the header's bottom padding */}
          <Tabs.List justify="center" mt={{ base: 5, md: "md" }} data-testid="player-tabs">
            <Tabs.Tab value={"standings"} data-testid="player-tab-standings">
              {t("tabs.standings")}
            </Tabs.Tab>
            <PlayerTab
              value={"standingsDetails"}
              label={t("tabs.standingsDetails")}
              isPrivate={isTabPrivate("standingsDetails")}
              privateLabel={t("tabs.private")}
            />
            <PlayerTab
              value={"teamsStandings"}
              label={t("tabs.teamsStandings")}
              isPrivate={isTabPrivate("teamsStandings")}
              privateLabel={t("tabs.private")}
            />
            {/*Team Details tab is hidden on purpose, you can get there only with details*/}
            {/*<Tabs.Tab value={"teamDetails"}>{t("tabs.teamDetails", "Team Details")}</Tabs.Tab>*/}
            <Tabs.Tab value={"recentMatches"} data-testid="player-tab-recentMatches">
              {t("tabs.recentMatches")}
            </Tabs.Tab>
            <PlayerTab
              value={"activity"}
              label={t("tabs.activity")}
              isPrivate={isTabPrivate("activity")}
              privateLabel={t("tabs.private")}
            />
            <PlayerTab
              value={"nemesis"}
              label={t("tabs.nemesis")}
              isPrivate={isTabPrivate("nemesis")}
              privateLabel={t("tabs.private")}
            />
            <Tabs.Tab value={"tournaments"} data-testid="player-tab-tournaments">
              {t("tabs.tournaments")}
            </Tabs.Tab>
            <SettingsTabLink label={t("tabs.settings")} />
          </Tabs.List>

          <Tabs.Panel value="standings">
            <PlayerStandingsTab
              playerStandings={playerData.standings}
              playerProfile={playerProfile}
              platform={platform}
              profileID={playerID}
            />
          </Tabs.Panel>
          <Tabs.Panel value="standingsDetails">
            <DetailedStatsTab profileID={playerID} initial={initialTabsData?.detailed} t={t} />
          </Tabs.Panel>
          <Tabs.Panel value={"recentMatches"}>
            <Space h="lg" />
            <PlayerRecentMatchesTab
              profileID={playerID}
              customGamesHidden={
                playerProfile ? playerProfile.settings.private.customMatches : null
              }
            />
          </Tabs.Panel>
          <Tabs.Panel value={"activity"}>
            <ActivityTab
              profileID={playerID}
              initial={initialTabsData?.activity}
              platform={platform}
            />
          </Tabs.Panel>
          <Tabs.Panel value={"nemesis"}>
            <NemesisTab
              initial={initialTabsData?.nemesis}
              platform={platform}
              profileID={playerID}
            />
          </Tabs.Panel>
          <Tabs.Panel value={"teamsStandings"}>
            <TeamsStandingsTab
              profileID={playerID}
              hidden={playerProfile ? playerProfile.settings.private.teamStandings : null}
              t={t}
            />
          </Tabs.Panel>
          <Tabs.Panel value={"tournaments"}>
            <TournamentsTab tournamentData={tournamentData} playerName={playerData.info.name} />
          </Tabs.Panel>
          <Tabs.Panel value={"teamDetails"}>
            {/* Team details are part of the team standings, guarded the same way */}
            {!playerProfile ? (
              <ErrorCard title={t("card.error.loadingError")} body={t("card.tabDataError")} />
            ) : playerProfile.settings.private.teamStandings ? (
              <HiddenByPlayer />
            ) : (
              <TeamDetailsTab profileID={playerID} />
            )}
          </Tabs.Panel>
        </Tabs>
      </Container>
    </>
  );
};

export default PlayerCard;
