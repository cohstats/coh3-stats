import React from "react";
import Link from "next/link";
import { Avatar, Button, Tooltip, UnstyledButton } from "@mantine/core";
import { IconBrandSteam, IconUser } from "@tabler/icons-react";
import { TFunction } from "next-i18next/pages";
import { useAuth } from "../../../src/auth/useAuth";
import { getSteamAvatarUrl } from "../../../src/apis/player-settings-api";
import { getSettingsRoute } from "../../../src/routes";

interface AccountButtonProps {
  t: TFunction;
  /** Closes the mobile drawer */
  close?: () => void;
}

/**
 * Header entry for the Steam login: "Sign In" for anonymous visitors, the Steam avatar
 * (link to the account settings) when logged in.
 *
 * The "Sign In" button is always rendered and only made invisible, and the avatar sits in the
 * same grid cell on its left edge. So the slot is always as wide as the button (in every
 * language) and the rest of the header doesn't move while loading, logging in or out.
 */
export const AccountButton: React.FC<AccountButtonProps> = ({ t, close }) => {
  const { status, user, login } = useAuth();
  const showSignIn = status === "unauthenticated";
  const showAvatar = status === "authenticated" && !!user;
  const accountLabel = t("mainMenu.accountSettings", "Account settings");

  return (
    <div style={{ display: "grid", alignItems: "center" }}>
      <Button
        variant="default"
        radius="md"
        leftSection={<IconBrandSteam size={18} />}
        onClick={() => {
          close?.();
          login();
        }}
        data-testid="header-sign-in"
        aria-hidden={!showSignIn}
        tabIndex={showSignIn ? 0 : -1}
        style={{ gridArea: "1 / 1", visibility: showSignIn ? "visible" : "hidden" }}
      >
        {t("mainMenu.signIn", "Sign In")}
      </Button>

      {showAvatar && (
        <Tooltip label={accountLabel} withArrow>
          <UnstyledButton
            component={Link}
            href={getSettingsRoute("account")}
            aria-label={accountLabel}
            data-testid="header-account-avatar"
            onClick={() => close?.()}
            style={{
              gridArea: "1 / 1",
              justifySelf: "start",
              display: "flex",
              borderRadius: "50%",
            }}
          >
            <Avatar src={getSteamAvatarUrl(user.avatarHash)} alt="" radius="xl" size={32}>
              <IconUser size={18} />
            </Avatar>
          </UnstyledButton>
        </Tooltip>
      )}
    </div>
  );
};

export default AccountButton;
