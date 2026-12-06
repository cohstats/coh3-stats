import React from "react";
import { Box, Flex, Tooltip, ActionIcon, Image, Space } from "@mantine/core";
import { PatchSelector } from "./PatchSelector";
import { UnitSearch } from "../unitSearch";
import type { CustomizableUnit } from "../../../../src/unitStats/dpsCommon";
import type { DpsUnitOption } from "../../../../src/unitStats/dpsData";
import type { EbpsType } from "../../../../src/unitStats/mappingEbps";
import { getFactionIcon } from "../../../../src/unitStats";

interface UnitSelectionPanelProps {
  unitFilter: string[];
  unitSelectionList: DpsUnitOption[];
  getUnit: (id: string) => CustomizableUnit | undefined;
  ebpsData: EbpsType[];
  patchList: string[];
  patchVersion: string;
  position: number;
  disabled?: boolean;
  selectedUnitId?: string;
  onFilterToggle: (
    filterValue: string,
    unitIndex: number,
    unitFilter: string[],
    unitSelectionList: DpsUnitOption[],
  ) => void;
  onPatchChange: (value: string, index: number) => Promise<void>;
  onUnitSelect: (selection: string | null, index: number) => void;
}

const generateFilterButtons = (
  unitFilter: string[],
  callback: (
    filterValue: string,
    unitIndex: number,
    unitFilter: string[],
    unitSelectionList: DpsUnitOption[],
  ) => void,
  index: number,
  unitSelectionList: DpsUnitOption[],
) => {
  const factions = ["afrika_korps", "american", "british_africa", "german"];
  const filterButtons: React.ReactElement[] = [];

  for (const faction of factions) {
    const source = getFactionIcon(faction);
    filterButtons.push(
      <Tooltip key={faction + index} label="Filter">
        <ActionIcon
          key={faction + index}
          size="lg"
          variant={unitFilter.includes(faction) ? "default" : "transparent"}
          onClick={() => callback(faction, index, unitFilter, unitSelectionList)}
        >
          <Image src={source} alt="Filter" w={25} h={25} />
        </ActionIcon>
      </Tooltip>,
    );
  }

  return filterButtons;
};

export const UnitSelectionPanel: React.FC<UnitSelectionPanelProps> = ({
  unitFilter,
  unitSelectionList,
  getUnit,
  ebpsData,
  patchList,
  patchVersion,
  position,
  disabled,
  selectedUnitId,
  onFilterToggle,
  onPatchChange,
  onUnitSelect,
}) => {
  return (
    <>
      <Flex gap="xs" align="flex-start" wrap="wrap">
        <Flex gap={{ base: 6, xs: "sm" }}>
          {generateFilterButtons(unitFilter, onFilterToggle, position, unitSelectionList)}
        </Flex>
        <Box ml="auto" maw="100%">
          <PatchSelector
            patchList={patchList}
            patchVersion={patchVersion}
            disabled={disabled}
            onPatchChange={(value) => onPatchChange(value, position)}
          />
        </Box>
      </Flex>
      <Space h="sm" />
      <UnitSearch
        key={`Search${position}`}
        searchData={unitSelectionList}
        getUnit={getUnit}
        ebpsData={ebpsData}
        onSelect={onUnitSelect}
        value={selectedUnitId ?? null}
        position={position === 1 ? 0 : 1}
        disabled={disabled}
        testId={`dps-unit-search-${position}`}
      />
    </>
  );
};
