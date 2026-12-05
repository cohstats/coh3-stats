import React from "react";
import { Alert, Center } from "@mantine/core";
import { IconLock } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";

/**
 * Shown in place of a player card section the Player made private (Privacy Setting).
 * `compact` is for the small widgets on the Standings tab.
 */
const HiddenByPlayer = ({ compact = false }: { compact?: boolean }) => {
  const { t } = useTranslation("players");

  return (
    <Center p={compact ? "xs" : "md"} data-testid="hidden-by-player">
      <Alert
        icon={<IconLock size={compact ? "1rem" : "1.5rem"} />}
        title={t("card.hiddenByPlayer.title")}
        color="gray"
        variant="light"
        w={compact ? "100%" : undefined}
        miw={compact ? undefined : 300}
      >
        {t("card.hiddenByPlayer.message")}
      </Alert>
    </Center>
  );
};

export default HiddenByPlayer;
