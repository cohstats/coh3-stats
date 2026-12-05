import React from "react";
import { Stack, Text } from "@mantine/core";
import { IconLock } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";

/**
 * Shown in place of a player card section the Player made private (Privacy Setting): a lock and
 * "Private" in the middle, no colored background. `compact` is for the small widgets on the
 * Standings tab.
 */
const HiddenByPlayer = ({ compact = false }: { compact?: boolean }) => {
  const { t } = useTranslation("players");

  return (
    <Stack
      align="center"
      justify="center"
      gap={compact ? 4 : "xs"}
      py={compact ? "md" : 60}
      c="dimmed"
      title={t("card.hiddenByPlayer.message")}
      data-testid="hidden-by-player"
    >
      <IconLock size={compact ? 24 : 40} stroke={1.5} aria-hidden />
      <Text fw={600} size={compact ? "sm" : "lg"}>
        {t("card.hiddenByPlayer.label")}
      </Text>
    </Stack>
  );
};

export default HiddenByPlayer;
