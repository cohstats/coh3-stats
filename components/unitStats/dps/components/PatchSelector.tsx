import { Alert, Button, Flex, Select, Stack, Text, Tooltip } from "@mantine/core";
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
  const warning =
    patchVersion === config.latestPatch ? undefined : t("dpsCompareUi.patch.incompleteData");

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
    <Stack gap="xs" align="flex-end" maw="100%">
      <Flex gap={6} align={label ? "flex-end" : "center"} wrap="nowrap" maw="100%">
        {warning && (
          <Text
            c="dimmed"
            size="xs"
            lh={1.15}
            ta="right"
            maw={{ base: 76, xs: 115 }}
            miw={0}
            mb={label ? 4 : undefined}
            style={{ overflowWrap: "anywhere" }}
          >
            {warning}
          </Text>
        )}
        <Tooltip label={t("dpsCompareUi.patch.label")}>
          <Select
            w={label ? { base: 190, xs: 220 } : 90}
            miw={label ? 150 : 90}
            aria-label={t("dpsCompareUi.patch.label")}
            aria-description={warning}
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
      </Flex>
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
