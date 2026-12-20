import React, { useState } from "react";
import Link from "next/link";
import { Avatar, Button, Card, Group, Stack, Table, Text } from "@mantine/core";
import { IconBrandSteam, IconLogout } from "@tabler/icons-react";
import RelicIcon from "../../components/icon/relic-icon";
import classes from "./Settings.module.css";
import { useTranslation } from "next-i18next/pages";
import { getSteamAvatarUrl } from "../../src/apis/player-settings-api";
import { getPlayerCardRoute } from "../../src/routes";
import { useSettingsContext } from "./settings-context";
import { SettingsSectionHeader } from "./settings-section-parts";

export const AccountSection = () => {
  const { t } = useTranslation("settings");
  const { user, alias, logout } = useSettingsContext();
  const [loggingOut, setLoggingOut] = useState(false);

  const onLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <SettingsSectionHeader title={t("sections.account")} description={t("account.intro")} />
      <Stack gap="lg">
        <Card withBorder padding="lg">
          {/* The whole row links to the player card, same as the user link in the menu */}
          <Link
            href={getPlayerCardRoute(user.profileID)}
            className={`${classes.userLink} ${classes.userLinkLarge}`}
            title={t("account.viewCard")}
            data-testid="account-player-card-link"
          >
            <Avatar src={getSteamAvatarUrl(user.avatarHash)} alt="" radius="xl" size="lg" />
            <Stack gap={2} style={{ minWidth: 0 }}>
              <Text fw={600} size="lg" truncate data-testid="account-alias">
                {alias || t("menu.profileFallback", { profileID: user.profileID })}
              </Text>
              <Text size="sm" c="dimmed">
                {t("account.viewCard")}
              </Text>
            </Stack>
          </Link>
          <Table mt="md" withRowBorders={false} verticalSpacing={4}>
            <Table.Tbody>
              <Table.Tr>
                <Table.Th w={160}>
                  <Group gap="xs" wrap="nowrap">
                    <IconBrandSteam size={17} aria-hidden />
                    {t("account.steamId")}
                  </Group>
                </Table.Th>
                <Table.Td data-testid="account-steam-id">{user.steamID}</Table.Td>
              </Table.Tr>
              <Table.Tr>
                <Table.Th w={160}>
                  <Group gap="xs" wrap="nowrap">
                    <span aria-hidden style={{ display: "inline-flex" }}>
                      <RelicIcon size={17} />
                    </span>
                    {t("account.profileId")}
                  </Group>
                </Table.Th>
                <Table.Td data-testid="account-profile-id">{user.profileID}</Table.Td>
              </Table.Tr>
            </Table.Tbody>
          </Table>
        </Card>

        <Card withBorder padding="lg">
          <Stack gap="sm" align="flex-start">
            <Text fw={600}>{t("account.logoutTitle")}</Text>
            <Text size="sm" c="dimmed">
              {t("account.logoutDescription")}
            </Text>
            <Button
              color="red"
              variant="light"
              leftSection={<IconLogout size={16} />}
              onClick={onLogout}
              loading={loggingOut}
              data-testid="account-logout"
            >
              {t("account.logout")}
            </Button>
          </Stack>
        </Card>
      </Stack>
    </>
  );
};

export default AccountSection;
