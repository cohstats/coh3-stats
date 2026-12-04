import React from "react";
import Link from "next/link";
import { Avatar, Button, Divider, NavLink, ScrollArea, Stack, Text } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import { AuthUser } from "../../src/auth/auth-store";
import { getSteamAvatarUrl } from "../../src/apis/player-settings-api";
import { getPlayerCardRoute, SettingsSection } from "../../src/routes";
import { SETTINGS_SECTIONS } from "./settings-sections";
import classes from "./Settings.module.css";

/** Avatar and alias of the logged-in User, links to their player card */
const SettingsUserLink = ({ user, alias }: { user: AuthUser; alias: string | null }) => {
  const { t } = useTranslation("settings");
  const name = alias || t("menu.profileFallback", { profileID: user.profileID });

  return (
    <Link
      href={getPlayerCardRoute(user.profileID)}
      className={classes.userLink}
      title={t("menu.viewCard")}
      data-testid="settings-menu-user"
    >
      <Avatar src={getSteamAvatarUrl(user.avatarHash)} alt="" radius="xl" size="md" />
      <div style={{ minWidth: 0 }}>
        <Text fw={600} truncate>
          {name}
        </Text>
        <Text size="xs" c="dimmed">
          {t("menu.viewCard")}
        </Text>
      </div>
    </Link>
  );
};

/** Desktop: sticky column with NavLinks */
export const SettingsDesktopMenu = ({
  user,
  alias,
  current,
}: {
  user: AuthUser;
  alias: string | null;
  current: SettingsSection;
}) => {
  const { t } = useTranslation("settings");

  return (
    <nav aria-label={t("menu.label")}>
      <Stack gap={4}>
        <SettingsUserLink user={user} alias={alias} />
        <Divider my="xs" />
        {SETTINGS_SECTIONS.map((section) => (
          <NavLink
            key={section.key}
            component={Link}
            href={section.route}
            label={t(section.labelKey)}
            leftSection={<section.icon size={18} stroke={1.6} />}
            active={section.key === current}
            aria-current={section.key === current ? "page" : undefined}
            data-testid={`settings-menu-${section.key}`}
          />
        ))}
      </Stack>
    </nav>
  );
};

/** Phones: user row, then a horizontally scrollable tab strip */
export const SettingsMobileMenu = ({
  user,
  alias,
  current,
}: {
  user: AuthUser;
  alias: string | null;
  current: SettingsSection;
}) => {
  const { t } = useTranslation("settings");

  return (
    <Stack gap="xs">
      <SettingsUserLink user={user} alias={alias} />
      <ScrollArea type="never" scrollbars="x">
        <nav aria-label={t("menu.label")} className={classes.tabStrip}>
          {SETTINGS_SECTIONS.map((section) => (
            <Button
              key={section.key}
              component={Link}
              href={section.route}
              size="compact-md"
              variant={section.key === current ? "light" : "subtle"}
              color={section.key === current ? undefined : "gray"}
              leftSection={<section.icon size={16} stroke={1.6} />}
              className={classes.tabStripItem}
              aria-current={section.key === current ? "page" : undefined}
              data-testid={`settings-tab-${section.key}`}
            >
              {t(section.labelKey)}
            </Button>
          ))}
        </nav>
      </ScrollArea>
    </Stack>
  );
};
