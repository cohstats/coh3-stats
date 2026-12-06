import {
  Stack,
  Card,
  Divider,
  Grid,
  Title,
  Accordion,
  Box,
  Anchor,
  Switch,
  Flex,
  Tooltip,
  Select,
  HoverCard,
  Image,
  BackgroundImage,
  Text,
  Group,
} from "@mantine/core";
import Link from "next/link";
import { useRouter } from "next/router";
import { raceType } from "../../src/coh3/coh3-types";
import {
  AbilitiesType,
  UpgradesType,
  BattlegroupResolvedBranchType,
  hasCost,
  BattlegroupArrows,
  BattlegroupBackgrounds,
  BattlegroupResolvedType,
} from "../../src/unitStats";
import { UnitUpgradeCard } from "./unit-upgrade-card";
import { useToggle } from "@mantine/hooks";
import { IconBaselineDensityLarge, IconLane } from "@tabler/icons-react";
import { getExplorerUnitRoute } from "../../src/routes";
import config from "../../config";
import { getExplorerPatchRoute } from "../../src/explorer/explorerPatch";
import ImageWithFallback, { iconPlaceholder } from "../placeholders";
import { getIconsPathOnCDN } from "../../src/utils";
import { UnitCostCard } from "./unit-cost-card";
import { Fragment } from "react";

import classes from "./Unit.module.css";

const groupBy = <T, K extends string | number>(arr: T[], fn: (item: T) => K) => {
  return arr.reduce<Record<K, T[]>>(
    (prev, curr) => {
      const groupKey = fn(curr);
      const group = prev[groupKey] || [];
      group.push(curr);
      return { ...prev, [groupKey]: group };
    },
    {} as Record<K, T[]>,
  );
};

interface BattlegroupCardProps {
  race: raceType;
  resolvedBattlegroups: BattlegroupResolvedType[];
  patch?: string;
}

export const BattlegroupCard: React.FC<BattlegroupCardProps> = ({
  race,
  resolvedBattlegroups,
  patch = config.latestPatch,
}) => {
  // Workarounds are now applied server-side in resolveBattlegroupBranches
  // No need for client-side mutations anymore

  // Options to toggle between comparison or full width mode for desktop.
  const [value, toggle] = useToggle([1, 2]);
  const router = useRouter();
  const unitHref = (unit: string) =>
    getExplorerPatchRoute(getExplorerUnitRoute(race, unit), patch);
  const navigate = (href: string) => void router.push(href);

  return (
    <Stack>
      {resolvedBattlegroups.map(({ id, name, uiParent, branches }) => {
        return (
          <Card key={id} p="sm" radius="md" withBorder>
            {/* Header Section */}
            <Flex justify="space-between" align="center">
              <UnitUpgradeCard
                id={id}
                desc={{
                  screen_name: name,
                  help_text: "",
                  extra_text: "",
                  extra_text_formatter: "",
                  brief_text: uiParent.briefText,
                  icon_name: uiParent.iconName,
                  brief_text_formatter: "",
                }}
                time_cost={{}}
              />
              <Tooltip
                className={classes.hiddenMobile}
                label="Toggle between comparison or default mode."
              >
                <Group gap={"xs"}>
                  <IconLane size={28} />
                  <Switch
                    checked={value === 2}
                    onChange={() => toggle()}
                    // color={value === 2 ? "blue.6" : "yellow.6"}
                    label={""}
                  />
                  <IconBaselineDensityLarge size={24} />
                </Group>
              </Tooltip>
            </Flex>

            {/* Branches Section */}
            <Divider my={12} size="md"></Divider>

            <Grid columns={2} gap={0}>
              <Grid.Col span={value}>
                <Accordion p={0} chevronPosition="right" variant="filled">
                  <Accordion.Item value="left_branch">
                    <Accordion.Control>
                      <Title order={4}>{branches.LEFT.name}</Title>
                    </Accordion.Control>
                    <Accordion.Panel>
                      {BattlegroupBranchMapping(
                        branches.LEFT,
                        race,
                        value === 1,
                        unitHref,
                        navigate,
                      )}
                    </Accordion.Panel>
                  </Accordion.Item>
                </Accordion>
              </Grid.Col>

              <Grid.Col span={value}>
                <Accordion p={0} chevronPosition="right" variant="filled">
                  <Accordion.Item value="right_branch">
                    <Accordion.Control>
                      <Title order={4}>{branches.RIGHT.name}</Title>
                    </Accordion.Control>
                    <Accordion.Panel>
                      {BattlegroupBranchMapping(
                        branches.RIGHT,
                        race,
                        value === 1,
                        unitHref,
                        navigate,
                      )}
                    </Accordion.Panel>
                  </Accordion.Item>
                </Accordion>
              </Grid.Col>
            </Grid>
          </Card>
        );
      })}
    </Stack>
  );
};

const BattlegroupBranchMapping = (
  branch: BattlegroupResolvedBranchType,
  faction: raceType,
  compact: boolean,
  unitHref: (unit: string) => string,
  navigate: (href: string) => void,
) => {
  const groupedRows = groupBy(branch.upgrades, (item) => item.upg.uiPosition.row);

  const factionBackgroundSrc = BattlegroupBackgrounds[faction];

  // Create a series of grid elements per row.
  const bgCallInCard = ({ upg, ability }: { upg: UpgradesType; ability: AbilitiesType }) => {
    const costs = {
      manpower: ability.cost.manpower,
      munition: ability.cost.munition,
      fuel: ability.cost.fuel,
      popcap: ability.cost.popcap,
      time_seconds: ability.rechargeTime,
      command: upg.cost.command,
    };

    const spaceRegex = /\\n\\n|\\r?\\n|\\r/g;
    const specialRegex = /\*/g;
    const bulletRegex = /\\n•/g;

    const briefTextFormatter = ability.ui.briefTextFormatter || upg.ui.briefTextFormatter;
    const briefText =
      upg.ui.briefText
        ?.replace(bulletRegex, "\n• ")
        ?.replace(spaceRegex, "\n")
        ?.replace(specialRegex, "") ||
      briefTextFormatter
        ?.replace(bulletRegex, "\n• ")
        ?.replace(spaceRegex, "\n")
        ?.replace(specialRegex, "");

    const extraTextFormatter = ability.ui.extraTextFormatter || upg.ui.extraTextFormatter;
    const extraText = extraTextFormatter
      .replace(bulletRegex, "\n• ")
      ?.replace(spaceRegex, "\n")
      ?.replace(specialRegex, "");

    return (
      <Box p="sm" w="100%" h="100%" className={classes.bgCardBorder}>
        <Flex direction="column" h="100%" gap={16} justify="space-between">
          <Flex direction="row" gap={16}>
            <BackgroundImage
              w={80}
              h={80}
              src={getIconsPathOnCDN(factionBackgroundSrc)}
              radius="md"
            >
              <ImageWithFallback
                width={80}
                height={80}
                src={`/icons/${upg.ui.iconName}.webp`}
                alt={ability.ui.screenName || upg.ui.screenName || ""}
                fallbackSrc={iconPlaceholder}
              ></ImageWithFallback>
            </BackgroundImage>

            <Stack gap={2} justify="center">
              <Title order={6} style={{ textTransform: "capitalize" }} c="yellow.5" lineClamp={1}>
                {ability.ui.helpText || "Ability / Call In"}
              </Title>
              <Title order={5} style={{ textTransform: "capitalize" }} lineClamp={2}>
                {ability.ui.screenName || upg.ui.screenName}
              </Title>
            </Stack>
          </Flex>

          <Tooltip.Floating
            multiline
            style={{ whiteSpace: "pre-line" }}
            label={briefText}
            w={600}
          >
            <Stack gap={8} justify="flex-start" style={{ flexGrow: 1 }}>
              <Text
                fz="sm"
                lineClamp={7}
                style={{ whiteSpace: "pre-line", textAlign: "justify" }}
              >
                {briefText}
              </Text>
              <Text
                fz="sm"
                lineClamp={7}
                style={{ whiteSpace: "pre-line", textAlign: "justify", fontStyle: "italic" }}
              >
                {extraText}
              </Text>
            </Stack>
          </Tooltip.Floating>
          <Flex>{hasCost(costs) ? UnitCostCard(costs) : <></>}</Flex>
        </Flex>
      </Box>
    );
  };

  const anchorLinkOrSelect = ({
    spawnItemsResolved,
    upg,
    ability,
  }: {
    spawnItemsResolved: { id: string; screenName: string }[];
    upg: UpgradesType;
    ability: AbilitiesType;
  }) => {
    // Use pre-resolved data - no more sbpsData.find() lookup needed!
    const mappedSpawnItems = spawnItemsResolved.map(({ id, screenName }) => ({
      value: id,
      label: screenName,
    }));

    if (mappedSpawnItems.length > 1) {
      return (
        <HoverCard width={280} shadow="md" position="top">
          <HoverCard.Target>{bgCallInCard({ upg, ability })}</HoverCard.Target>
          <HoverCard.Dropdown>
            <Select
              label="Select squad / emplacement"
              placeholder="Pick one"
              data={mappedSpawnItems}
              onChange={(val) => {
                if (val) navigate(unitHref(val));
              }}
            />
          </HoverCard.Dropdown>
        </HoverCard>
      );
    } else if (mappedSpawnItems.length === 1) {
      return (
        <Anchor
          underline={"never"}
          style={{
            textDecoration: "none",
            color: "inherit",
            "&:hover": {
              textDecoration: "none",
            },
          }}
          component={Link}
          href={unitHref(spawnItemsResolved[0].id)}
        >
          {bgCallInCard({ upg, ability })}
        </Anchor>
      );
    } else {
      return bgCallInCard({ upg, ability });
    }
  };

  return (
    <Stack align="center">
      <Title order={4} c="orange.5" style={{ textTransform: "uppercase" }}>
        {branch.name}
      </Title>

      {Object.entries(groupedRows).map(([rowIndex, branchUpgrades], currIdx, ogArray) => {
        const nextItem = ogArray[currIdx + 1];
        let arrowOptionSrc = BattlegroupArrows.AVAILABLE_1X1;
        if (nextItem?.[1].length === 2) {
          if (branchUpgrades.length === 1) {
            arrowOptionSrc = BattlegroupArrows.AVAILABLE_1X2;
          } else {
            arrowOptionSrc = BattlegroupArrows.AVAILABLE_2X2;
          }
        } else {
          if (branchUpgrades.length === 2) {
            arrowOptionSrc = BattlegroupArrows.AVAILABLE_2X1;
          }
        }
        const rowNumber = parseInt(rowIndex);
        return (
          <Stack key={`${rowIndex}_${branch.name}`} gap={0} w="100%">
            <Grid columns={branchUpgrades.length === 1 ? 4 : 2} grow>
              {branchUpgrades.map(({ upg, ability, spawnItemsResolved }) => {
                return (
                  <Fragment key={upg.id}>
                    <Grid.Col
                      key={`${upg.id}-card`}
                      offset={branchUpgrades.length === 1 && !compact ? 1 : 0}
                      span={branchUpgrades.length === 1 && !compact ? 2 : 1}
                    >
                      {spawnItemsResolved.length
                        ? anchorLinkOrSelect({ spawnItemsResolved, upg, ability })
                        : bgCallInCard({ upg, ability })}
                    </Grid.Col>
                    {branchUpgrades.length === 1 && !compact ? (
                      <Grid.Col key={`${upg.id}-spacing`} span={1}></Grid.Col>
                    ) : (
                      <></>
                    )}
                  </Fragment>
                );
              })}
            </Grid>
            {/* Avoid the last row spawning arrows with this small check */}
            {rowNumber < 3 ? (
              <Flex justify="center">
                <Image
                  fit="scale-down"
                  height={128}
                  style={{ margin: "auto" }}
                  src={getIconsPathOnCDN(arrowOptionSrc)}
                  alt={"Battle group arrow option"}
                />
              </Flex>
            ) : (
              <></>
            )}
          </Stack>
        );
      })}
    </Stack>
  );
};
