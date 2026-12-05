import {
  platformType,
  PlayerNemesisItem,
  PlayerNemesisResponse,
} from "../../../src/coh3/coh3-types";
import { DataTable, DataTableSortStatus } from "mantine-datatable";
import {
  Anchor,
  Card,
  Container,
  List,
  Space,
  Title,
  Text,
  Group,
  Avatar,
  Stack,
  Flex,
  Loader,
  Center,
  Alert,
  Skeleton,
} from "@mantine/core";
import Link from "next/link";
import EllipsisText from "../../../components/other/ellipsis-text";
import React, { useMemo } from "react";
import {
  getPlayerNemesisStats,
  getPlayerProfileOrNull,
  triggerPlayerNemesisAliasesUpdate,
} from "../../../src/apis/coh3stats-api";
import CountryFlag from "../../../components/country-flag";

import LinkWithOutPrefetch from "../../../components/LinkWithOutPrefetch";
import { getPlayerCardRoute } from "../../../src/routes";
import { IconInfoTriangle } from "@tabler/icons-react";
import config from "../../../config";
import { useTranslation } from "next-i18next/pages";
import DynamicTimeAgo from "../../../components/other/dynamic-timeago";
import NemesisCountriesSummary from "./nemesis-countries-summary";
import { filterAndSortNemesis, NemesisRecord } from "../../../src/players/nemesis";
import { playerTabKeys } from "../../../src/players/player-stats";
import { InitialTabData, usePlayerTabData } from "../../../src/players/use-player-tab-data";
import HiddenByPlayer from "./components/hidden-by-player";
import ErrorCard from "../../../components/error-card";

// Simplified interface for what we actually need in StomperCard
interface StomperPlayerData {
  relicID: number;
  name: string;
  country: string;
  avatarmedium: string | null;
}

interface IndividualNemesis {
  diff: number;
  player: {
    w: number;
    l: number;
    alias: string;
    profile_id: string;
  } | null;
}

const findStompers = (nemesis: Array<PlayerNemesisItem>) => {
  const data = nemesis;

  const topStomper: IndividualNemesis = {
    diff: 0,
    player: null,
  };

  const topVictim: IndividualNemesis = {
    diff: 0,
    player: null,
  };

  for (const player of data) {
    const diff = player.w - player.l;
    if (diff < topStomper.diff) {
      topStomper.diff = diff;
      topStomper.player = player;
    }
    if (diff > topVictim.diff) {
      topVictim.diff = diff;
      topVictim.player = player;
    }
  }

  return {
    topStomper,
    topVictim,
  };
};

const StomperCard = ({
  stomper,
}: {
  stomper:
    | {
        data: IndividualNemesis;
        playerData: StomperPlayerData;
      }
    | null
    | undefined;
}) => {
  const { t } = useTranslation("players");

  if (!stomper) {
    return (
      <Center>
        <Text span c="dimmed">
          {t("nemesis.noNemesis")}
        </Text>
      </Center>
    );
  }

  const wins = stomper.data.player?.w || 0;
  const losses = stomper.data.player?.l || 0;
  const winRate = ((wins / (wins + losses)) * 100).toFixed(0) + "%";

  return (
    <Anchor
      component={LinkWithOutPrefetch}
      href={getPlayerCardRoute(stomper.playerData.relicID || "")}
      style={{ textDecoration: "none" }}
    >
      <Card p="0">
        <Flex justify="space-between">
          <Group>
            <Avatar
              src={stomper.playerData.avatarmedium}
              imageProps={{ loading: "lazy" }}
              alt={stomper.playerData.name}
              size={50}
              radius="xs"
            />
            <Flex justify="flex-start" align="flex-start" direction="column" wrap="wrap">
              <Group gap="xs">
                <CountryFlag countryCode={stomper.playerData.country || ""} />
                <Text span fz="xl">
                  {stomper.playerData.name}
                </Text>
              </Group>
              <Text span size="sm" c="dimmed">
                <Group gap="xs">
                  <span>
                    {t("nemesis.wins")}: {wins}
                  </span>
                  <span>
                    {t("nemesis.losses")}: {losses}
                  </span>
                </Group>
              </Text>
            </Flex>
          </Group>
          <div>
            <Text span fz="xl">
              <Group>
                <div>
                  {stomper.data.diff > 0 && (
                    <span style={{ color: "green" }}> +{stomper.data.diff}</span>
                  )}
                  {stomper.data.diff < 0 && (
                    <span style={{ color: "red" }}> {stomper.data.diff}</span>
                  )}
                </div>
                <div>{winRate}</div>
              </Group>
            </Text>
          </div>
        </Flex>
      </Card>
    </Anchor>
  );
};

const NO_NEMESIS: Array<PlayerNemesisItem> = [];

const NemesisTab = ({
  initial,
  platform,
  profileID,
}: {
  // Rendered on the server when the page was opened on this tab
  initial?: InitialTabData<PlayerNemesisResponse> | null;
  platform: platformType;
  profileID: string;
}) => {
  const { t } = useTranslation("players");
  const {
    data: nemesisResponse,
    isLoading: isNemesisLoading,
    error: nemesisError,
  } = usePlayerTabData(
    playerTabKeys.nemesis(profileID),
    () => getPlayerNemesisStats(profileID),
    initial,
  );
  const data = nemesisResponse?.nemesis || NO_NEMESIS;

  const [sortStatus, setSortStatus] = React.useState<DataTableSortStatus<NemesisRecord>>({
    columnAccessor: "total",
    direction: "desc",
  });

  const [selectedCountry, setSelectedCountry] = React.useState<string | null>(null);

  React.useEffect(() => {
    setSelectedCountry(null);
  }, [profileID]);

  const sortedData = useMemo(
    () =>
      filterAndSortNemesis(data, {
        columnAccessor: sortStatus.columnAccessor as string,
        direction: sortStatus.direction,
        country: selectedCountry,
      }),
    [data, sortStatus, selectedCountry],
  );

  const [stomperData, setStomperData] = React.useState<{
    topStomper: {
      data: IndividualNemesis;
      playerData: StomperPlayerData;
    } | null;
    topVictim: {
      data: IndividualNemesis;
      playerData: StomperPlayerData;
    } | null;
  } | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(data.length !== 0);

  const stompers = useMemo(() => {
    return findStompers(data);
  }, [data]);

  React.useEffect(() => {
    (async () => {
      setIsLoading(true);
      setStomperData(null);
      try {
        let PromiseTopStomperData;
        let PromiseTopVictimData;

        if (stompers.topStomper.player?.profile_id) {
          PromiseTopStomperData = getPlayerProfileOrNull(stompers.topStomper.player?.profile_id);
        }

        if (stompers.topVictim.player?.profile_id) {
          PromiseTopVictimData = getPlayerProfileOrNull(stompers.topVictim.player?.profile_id);
        }

        const [topStomperData, topVictimData] = await Promise.all([
          PromiseTopStomperData,
          PromiseTopVictimData,
        ]);
        setStomperData({
          topStomper: topStomperData?.playerProfile
            ? {
                data: stompers.topStomper,
                playerData: {
                  relicID: topStomperData.playerProfile.profile_id,
                  name: topStomperData.playerProfile.alias,
                  country: topStomperData.playerProfile.country,
                  avatarmedium: topStomperData.playerProfile.steam_avatar || null,
                },
              }
            : null,
          topVictim: topVictimData?.playerProfile
            ? {
                data: stompers.topVictim,
                playerData: {
                  relicID: topVictimData.playerProfile.profile_id,
                  name: topVictimData.playerProfile.alias,
                  country: topVictimData.playerProfile.country,
                  avatarmedium: topVictimData.playerProfile.steam_avatar || null,
                },
              }
            : null,
        });
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [stompers]);

  // Once per player, as soon as we know they have any nemesis
  const hasNemesis = data.length > 0;
  React.useEffect(() => {
    if (hasNemesis) {
      triggerPlayerNemesisAliasesUpdate(profileID).then().catch(console.error);
    }
  }, [profileID, hasNemesis]);

  if (nemesisError) {
    return <ErrorCard title={t("card.error.loadingError")} body={t("card.tabDataError")} />;
  }

  if (nemesisResponse?.hidden) {
    return <HiddenByPlayer />;
  }

  // While the nemesis load, the layout is rendered with placeholders so the page doesn't jump
  const stompersLoading = isNemesisLoading || isLoading;

  if (platform !== "steam")
    return (
      <Container size={"sm"} p={"md"}>
        <Center>
          <Alert
            icon={<IconInfoTriangle size="2rem" />}
            title={t("nemesis.alerts.steamOnly.title")}
            color="yellow"
            miw={450}
          >
            {t("nemesis.alerts.steamOnly.message")}
            <br />
            <br />
            {t("nemesis.alerts.steamOnly.voteMessage")}{" "}
            <Anchor component={Link} href={config.DISCORD_INVITE_LINK} target="_blank">
              Discord
            </Anchor>
            .
          </Alert>
        </Center>
      </Container>
    );

  return (
    <>
      <Container size={"md"} pl={0} pr={0} data-testid="player-nemesis-tab">
        <Space h={"lg"} />
        <Title order={1} size={"h2"}>
          {t("nemesis.title")}
        </Title>
        <Flex wrap={"wrap"}>
          <Card m={"xs"} padding="sm" radius="md" ml={0} withBorder style={{ flexGrow: 1 }}>
            <List size="sm">
              <List.Item>{t("nemesis.rules.trigger")}</List.Item>
              <List.Item>{t("nemesis.rules.triggerCondition")}</List.Item>
              <List.Item>{t("nemesis.rules.aliases")}</List.Item>
              <List.Item>{t("nemesis.rules.counting")}</List.Item>
              <List.Item>{t("nemesis.rules.updateTime")}</List.Item>
              <List.Item>{t("nemesis.rules.steamOnly")}</List.Item>
            </List>
          </Card>
          <Stack gap={0}>
            <Card
              m={"xs"}
              padding="xs"
              radius="md"
              mr={0}
              withBorder
              style={{ overflow: "visible", minWidth: 370, minHeight: 115 }}
            >
              <Card.Section>
                <Group m={"xs"} gap={"xs"}>
                  <Title order={4}>Top Nemesis -</Title>
                  {!stompersLoading && <>{stomperData?.topStomper?.data.player?.alias}*</>}
                </Group>
              </Card.Section>
              {stompersLoading && (
                <Center mx="auto">
                  <Loader />
                </Center>
              )}
              {!stompersLoading && <StomperCard stomper={stomperData?.topStomper} />}
            </Card>
            <Card
              m={"xs"}
              padding="sm"
              radius="md"
              withBorder
              mr={0}
              style={{ overflow: "visible", minWidth: 370, minHeight: 115 }}
            >
              <Card.Section>
                <Group m="xs" gap={"xs"}>
                  <Title order={4}>Top Victim -</Title>
                  {!stompersLoading && <>{stomperData?.topVictim?.data.player?.alias}*</>}
                </Group>
              </Card.Section>
              {stompersLoading && (
                <Center mx="auto">
                  <Loader />
                </Center>
              )}
              {!stompersLoading && <StomperCard stomper={stomperData?.topVictim} />}
            </Card>
          </Stack>
        </Flex>
        <Space h={"lg"} />
        {isNemesisLoading ? (
          // Roughly the height of the countries summary card
          <Skeleton height={115} radius="md" />
        ) : (
          <NemesisCountriesSummary
            nemesis={data}
            selectedCountry={selectedCountry}
            onSelectCountry={setSelectedCountry}
          />
        )}
        <Space h={"md"} />
        <DataTable
          minHeight={450}
          records={sortedData}
          fetching={isNemesisLoading}
          sortStatus={sortStatus}
          onSortStatusChange={setSortStatus}
          noRecordsText={isNemesisLoading ? "" : "No 1v1 nemesis tracked"}
          withTableBorder={true}
          borderRadius="md"
          striped={true}
          verticalSpacing={4}
          // @ts-ignore
          columns={[
            {
              accessor: "alias",
              sortable: true,
              textAlign: "left",
              title: "Alias",
              width: "100%",
              render: ({ alias, profile_id, c }) => {
                return (
                  <Anchor
                    key={profile_id}
                    component={LinkWithOutPrefetch}
                    href={getPlayerCardRoute(profile_id)}
                  >
                    <Group gap="xs">
                      <CountryFlag countryCode={c} />
                      <EllipsisText text={alias} />
                    </Group>
                  </Anchor>
                );
              },
            },
            {
              accessor: "w",
              sortable: true,
              textAlign: "center",
              title: "Wins",
            },
            {
              accessor: "l",
              sortable: true,
              textAlign: "center",
              title: "Losses",
            },
            {
              accessor: "diff",
              sortable: true,
              textAlign: "center",
              title: "Diff",
              render: ({ w, l }) => {
                const diff = w - l;
                const color = diff > 0 ? "green" : "red";
                const sign = diff > 0 ? "+" : "";
                return <span style={{ color }}>{`${sign}${diff}`}</span>;
              },
            },
            {
              accessor: "wl",
              sortable: true,
              textAlign: "center",
              title: "Ratio",
              render: ({ w, l }) => {
                const winrate = (w / (w + l)) * 100;
                return winrate.toFixed(0) + "%";
              },
            },
            {
              accessor: "total",
              sortable: true,
              textAlign: "center",
              title: "Total",
              render: ({ w, l }) => {
                return w + l;
              },
            },
            {
              accessor: "lastmatchdate",
              sortable: true,
              textAlign: "center",
              title: "Last Match",
              width: 150,
              render: ({ lm }) => {
                return lm ? <DynamicTimeAgo timestamp={lm} /> : "-";
              },
            },
          ]}
          idAccessor={"profile_id"}
        />
      </Container>
    </>
  );
};

export default NemesisTab;
