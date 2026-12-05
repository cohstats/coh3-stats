import {
  Box,
  Center,
  Container,
  Flex,
  Grid,
  Group,
  Loader,
  Select,
  Skeleton,
  Space,
  Text,
  Title,
} from "@mantine/core";
import React, { useEffect, useRef } from "react";
import { getFactionSide } from "../../../../src/coh3/helpers";
import { localizedGameTypes, localizedNames } from "../../../../src/coh3/coh3-data";
import {
  FactionSide,
  leaderBoardType,
  leaderBoardTypeArray,
  PlayerDetailedStatsResponse,
  raceType,
  raceTypeArray,
} from "../../../../src/coh3/coh3-types";
import InnerDetailedStats from "./inner-detailed-stats";
import FactionIcon from "../../../../components/faction-icon";
import { TFunction } from "next-i18next/pages";
import { useRouter } from "next/router";
import { getPlayerDetailedStats } from "../../../../src/apis/coh3stats-api";
import { playerTabKeys } from "../../../../src/players/player-stats";
import { InitialTabData, usePlayerTabData } from "../../../../src/players/use-player-tab-data";
import HiddenByPlayer from "../components/hidden-by-player";
import HistoryCharts from "./history-charts";
import ErrorCard from "../../../../components/error-card";

/**
 * Placeholder in the shape of InnerDetailedStats (maps, faction matrix + game time, history
 * charts) so the first load doesn't push the rest of the page around.
 */
const DetailedStatsSkeleton = () => (
  <Container size={"xl"} p={0} data-testid="detailed-stats-skeleton">
    <Box pos="relative">
      <Center pos="absolute" top={150} left={0} right={0} style={{ zIndex: 1 }}>
        <Loader />
      </Center>
      <Skeleton height={150} radius="md" mb="md" />
      <Grid justify="center">
        <Grid.Col span={{ base: 12, xs: 6 }}>
          <Skeleton height={340} radius="md" />
        </Grid.Col>
        <Grid.Col span={{ base: 12, xs: 6 }}>
          <Skeleton height={340} radius="md" />
        </Grid.Col>
      </Grid>
      <Space h={"md"} />
      <Grid justify="center">
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Skeleton height={480} radius="md" />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Skeleton height={480} radius="md" />
        </Grid.Col>
      </Grid>
    </Box>
  </Container>
);

const DetailedStatsTab = ({
  profileID,
  initial,
  t,
}: {
  profileID: string;
  // Rendered on the server when the page was opened on this tab
  initial?: InitialTabData<PlayerDetailedStatsResponse> | null;
  t: TFunction;
}) => {
  const { push, query } = useRouter();

  // Initialize state from URL query parameters or use defaults
  const factionFromQuery = query.faction as string;
  const typeFromQuery = query.type as string;

  const initialFaction =
    factionFromQuery && raceTypeArray.includes(factionFromQuery as raceType)
      ? (factionFromQuery as raceType)
      : "german";

  const initialGameMode =
    typeFromQuery && leaderBoardTypeArray.includes(typeFromQuery as leaderBoardType)
      ? (typeFromQuery as leaderBoardType)
      : "1v1";

  const [selectedFaction, setSelectedFaction] = React.useState<raceType>(initialFaction);
  const [selectedGameMode, setSelectedGameMode] =
    React.useState<leaderBoardType>(initialGameMode);

  // Follow the URL: a missing or invalid filter means the default. The tab can mount before a tab
  // switch drops the old filters from the query, it has to fall back once they are gone.
  useEffect(() => {
    setSelectedFaction(initialFaction);
    setSelectedGameMode(initialGameMode);
  }, [initialFaction, initialGameMode]);

  const FactionSide = getFactionSide(selectedFaction);

  const { data, isLoading, error } = usePlayerTabData(
    playerTabKeys.detailed(profileID, selectedGameMode, selectedFaction),
    () => getPlayerDetailedStats(profileID, selectedGameMode, selectedFaction),
    initial,
  );

  // Last loaded stats, shown dimmed while another faction / game type loads
  const lastLoaded = useRef<{
    profileID: string;
    data: PlayerDetailedStatsResponse;
    factionSide: FactionSide;
  } | null>(null);
  if (!isLoading && !error && data) {
    // Privacy is per player: once the stats come back hidden, the earlier public ones are dropped
    // so they can't show again under the loader
    if (data.hidden) {
      lastLoaded.current = null;
    } else if (data.statGroup) {
      lastLoaded.current = { profileID, data, factionSide: FactionSide };
    }
  }
  // Never show the stats of another player
  const shownData = lastLoaded.current?.profileID === profileID ? lastLoaded.current : null;

  return (
    <>
      <Container fluid p={0} pt={"md"} data-testid="player-detailed-stats-tab">
        <Flex gap="md" wrap="wrap" justify="space-between" align="center">
          <Title order={3} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            Detailed Statistics for {localizedGameTypes[selectedGameMode]}{" "}
            <FactionIcon name={selectedFaction} width={30} />
          </Title>
          <Group justify="center">
            <Select
              data-testid="detailed-stats-faction-select"
              value={selectedFaction}
              label="Faction"
              placeholder={"Select faction"}
              defaultValue={"german"}
              data={Object.entries(localizedNames).map(([key, value]) => ({
                value: key,
                label: value,
              }))}
              onChange={(value) => {
                const newFaction = (value as raceType) || "german";
                setSelectedFaction(newFaction);
                push({ query: { ...query, faction: newFaction } }, undefined, {
                  shallow: true,
                });
              }}
              w={200}
              withCheckIcon={false}
              allowDeselect={false}
            />
            <Select
              data-testid="detailed-stats-game-type-select"
              value={selectedGameMode}
              label="Game Type"
              placeholder={"Select Game Type"}
              defaultValue={"1v1"}
              data={Object.entries(localizedGameTypes).map(([key, value]) => ({
                value: key,
                label: value,
              }))}
              onChange={(value) => {
                const newGameMode = (value as leaderBoardType) || "1v1";
                setSelectedGameMode(newGameMode);
                push({ query: { ...query, type: newGameMode } }, undefined, {
                  shallow: true,
                });
              }}
              w={120}
              withCheckIcon={false}
              allowDeselect={false}
            />
          </Group>
        </Flex>
        <Space h={"lg"} />
        {isLoading && shownData ? (
          // Switching faction / game type: keep the previous stats under an overlay, no layout jump
          <Box pos="relative" data-testid="detailed-stats-reloading">
            <Center pos="sticky" top="40vh" h={0} style={{ zIndex: 10, overflow: "visible" }}>
              <Loader />
            </Center>
            {/* inert: not focusable with the keyboard either while it is stale */}
            <Box style={{ opacity: 0.4, pointerEvents: "none" }} aria-hidden inert>
              <InnerDetailedStats
                stats={shownData.data.statGroup || null}
                leaderboardStats={shownData.data.leaderboardStats || null}
                factionSide={shownData.factionSide}
                t={t}
              />
            </Box>
          </Box>
        ) : isLoading ? (
          <DetailedStatsSkeleton />
        ) : error ? (
          <ErrorCard title={t("card.error.loadingError")} body={t("card.tabDataError")} />
        ) : data?.hidden ? (
          <>
            <HiddenByPlayer />
            {/* Only the stat group is private, the leaderboard history stays public */}
            <Space h={"md"} />
            <Flex gap={"md"} wrap="wrap" justify="center">
              <HistoryCharts leaderboardStats={data.leaderboardStats || null} />
            </Flex>
          </>
        ) : (
          <InnerDetailedStats
            stats={data?.statGroup || null}
            leaderboardStats={data?.leaderboardStats || null}
            factionSide={FactionSide}
            t={t}
          />
        )}
        <Space h={"lg"} />
        <Space h={"lg"} />
        <Flex justify="center">
          <Text span size={"sm"} c="dimmed" style={{ textAlign: "center" }}>
            Detailed stats are updated every 24 hours. It's possible that some games are not
            included in the stats.
            <br />
            Stats are being calculated from October 2023.
          </Text>
        </Flex>
      </Container>
    </>
  );
};

export default DetailedStatsTab;
