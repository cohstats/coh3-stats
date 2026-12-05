import { InternalStandings, ProcessedActivityByDate } from "../../../../../src/coh3/coh3-types";
import dynamic from "next/dynamic";
import { Group, Paper, Text } from "@mantine/core";
import React from "react";

import classes from "../../Players.module.css";

const DynamicFactionSummaryChart = dynamic(() => import("./faction-summary-SunBurst-chart"), {
  ssr: false,
});

const DynamicFactionsPieChart = dynamic(() => import("./factions-pie-chart"), {
  ssr: false,
});

const DynamicGameTypesPieChart = dynamic(() => import("./game-types-pie-chart"), {
  ssr: false,
});

const ActivityLastMonths = dynamic(() => import("./activity-last-months-widget"), {
  ssr: false,
});

// const DynamicGameTypesRadarChart = dynamic(() => import("./game-types-radar-chart"), {
//   ssr: false,
// });

// const DynamicFactionWinRateSunBurstChart = dynamic(() => import("./faction-winrate-sun-burst-chart"), {
//   ssr: false,
// });

const StandingsSummaryCharts = ({
  playerStandings,
  activityByDate,
  activityHidden,
}: {
  playerStandings: InternalStandings;
  activityByDate: ProcessedActivityByDate | null | undefined;
  activityHidden: boolean;
}) => {
  const chartHeight = 160;

  return (
    <Group justify={"space-between"} data-testid="standings-summary-charts">
      <Paper radius="md">
        <Group m="xs" gap={"xs"}>
          <Text span fw={500}>
            Factions and game types
          </Text>
        </Group>
        <Group gap={"xs"} justify={"center"}>
          <div className={classes["summary-charts"]} data-testid="chart-factions-pie">
            <DynamicFactionsPieChart playerStandings={playerStandings} />
          </div>
          <div className={classes["summary-charts"]} data-testid="chart-faction-summary-sunburst">
            <DynamicFactionSummaryChart playerStandings={playerStandings} />
          </div>
          <div className={classes["summary-charts"]} data-testid="chart-game-types-pie">
            <DynamicGameTypesPieChart playerStandings={playerStandings} />
          </div>
          {/*<div*/}
          {/*  style={{*/}
          {/*    height: chartHeight,*/}
          {/*    width: 180,*/}
          {/*  }}*/}
          {/*>*/}
          {/*  <DynamicFactionWinRateSunBurstChart playerStandings={playerStandings} />*/}
          {/*</div>*/}
          {/*<div*/}
          {/*  style={{*/}
          {/*    height: chartHeight,*/}
          {/*    width: 180,*/}
          {/*  }}*/}
          {/*>*/}
          {/*  <DynamicGameTypesRadarChart playerStandings={playerStandings} />*/}
          {/*</div>*/}
        </Group>
      </Paper>
      <Paper radius="md">
        <Group m="xs" gap={"xs"}>
          <Text span fw={500}>
            {" "}
            Activity
          </Text>
          <Text span size={"sm"}>
            {" "}
            in the last 4 months
          </Text>
        </Group>

        <div
          style={{
            height: chartHeight,
            width: 380,
          }}
          data-testid="chart-activity-last-months"
        >
          <ActivityLastMonths activityByDate={activityByDate} hidden={activityHidden} />
        </div>
      </Paper>
    </Group>
  );
};

export default StandingsSummaryCharts;
