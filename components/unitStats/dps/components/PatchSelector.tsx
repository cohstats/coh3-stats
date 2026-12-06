import { Alert, Button, Select, Stack, Tooltip } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import { useState } from "react";

interface PatchSelectorProps {
  patchList: string[];
  patchVersion: string;
  disabled?: boolean;
  onPatchChange: (patch: string) => Promise<void>;
}

export const PatchSelector = ({
  patchList,
  patchVersion,
  disabled,
  onPatchChange,
}: PatchSelectorProps) => {
  const { t } = useTranslation("explorer");
  const [requested, setRequested] = useState<string>();
  const [failed, setFailed] = useState(false);

  const selectPatch = async (patch: string) => {
    setFailed(false);
    if (patch === patchVersion) {
      setRequested(undefined);
      return;
    }
    setRequested(patch);
    try {
      await onPatchChange(patch);
      setRequested(undefined);
    } catch (error) {
      console.error("Failed to load DPS patch:", patch, error);
      setFailed(true);
    }
  };

  return (
    <Stack gap="xs" align="flex-end">
      <Tooltip label={t("dpsCompareUi.patch.label")}>
        <Select
          w={90}
          aria-label={t("dpsCompareUi.patch.label")}
          placeholder="Patch"
          onChange={(value) => {
            if (value) void selectPatch(value);
          }}
          data={patchList}
          value={requested ?? patchVersion}
          disabled={disabled}
          withCheckIcon={false}
          allowDeselect={false}
        />
      </Tooltip>
      {failed && requested && (
        <Alert color="red" p="xs">
          <Stack gap="xs" align="flex-start">
            {t("dpsCompareUi.patch.failed", { requested, loaded: patchVersion })}
            <Button size="compact-xs" variant="light" onClick={() => void selectPatch(requested)}>
              {t("dpsCompareUi.patch.retry")}
            </Button>
          </Stack>
        </Alert>
      )}
    </Stack>
  );
};
