import { Alert, Button, Select, Stack, Tooltip } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import { useState } from "react";
import config from "../../../../config";

interface PatchSelectorProps {
  patchList: string[];
  patchVersion: string;
  inheritedPatch?: string;
  label?: string;
  disabled?: boolean;
  onPatchChange: (patch: string) => Promise<void | false>;
}

export const INHERIT_PATCH = "comparison";

export const PatchSelector = ({
  patchList,
  patchVersion,
  inheritedPatch,
  label,
  disabled,
  onPatchChange,
}: PatchSelectorProps) => {
  const { t } = useTranslation("explorer");
  const [requested, setRequested] = useState<string>();
  const [failure, setFailure] = useState<"failed" | "unitUnavailable">();
  const [loading, setLoading] = useState(false);
  const selected = inheritedPatch ? INHERIT_PATCH : patchVersion;
  const isHistoricalPatch = patchVersion !== config.latestPatch;
  const inputWidth = label ? 220 : 90;

  const selectPatch = async (patch: string) => {
    setFailure(undefined);
    if (patch === selected) {
      setRequested(undefined);
      return;
    }
    setRequested(patch);
    setLoading(true);
    try {
      if ((await onPatchChange(patch)) === false) setFailure("unitUnavailable");
      else setRequested(undefined);
    } catch (error) {
      console.error("Failed to load patch:", patch, error);
      setFailure("failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Stack gap="xs" align="flex-end">
      <Tooltip label={t("dpsCompareUi.patch.label")}>
        <Select
          w={isHistoricalPatch && !label ? 115 : inputWidth}
          styles={{ wrapper: { maxWidth: inputWidth, marginInlineStart: "auto" } }}
          aria-label={t("dpsCompareUi.patch.label")}
          description={isHistoricalPatch ? t("dpsCompareUi.patch.incompleteData") : undefined}
          descriptionProps={{ ta: "right" }}
          inputWrapperOrder={["label", "input", "description", "error"]}
          label={label}
          placeholder="Patch"
          onChange={(value) => {
            if (value) void selectPatch(value);
          }}
          data={
            label
              ? [{ value: INHERIT_PATCH, label: t("dpsCompareUi.patch.inherit") }, ...patchList]
              : patchList
          }
          value={requested ?? selected}
          disabled={disabled || loading}
          withCheckIcon={false}
          allowDeselect={false}
        />
      </Tooltip>
      {failure && requested && (
        <Alert color="red" p="xs">
          <Stack gap="xs" align="flex-start">
            {t(`dpsCompareUi.patch.${failure}`, {
              requested,
              loaded: inheritedPatch || patchVersion,
            })}
            {failure === "failed" && (
              <Button
                size="compact-xs"
                variant="light"
                disabled={disabled}
                onClick={() => void selectPatch(requested)}
              >
                {t("dpsCompareUi.patch.retry")}
              </Button>
            )}
          </Stack>
        </Alert>
      )}
    </Stack>
  );
};
