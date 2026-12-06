import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { generateNextSeo } from "next-seo/pages";
import { useTranslation } from "next-i18next/pages";
import { Card, Container, Divider, Group, Skeleton, Stack } from "@mantine/core";
import { useAuth } from "../../src/auth/useAuth";
import { AuthRequiredError } from "../../src/auth/auth-store";
import { storeReturnPath } from "../../src/auth/return-path";
import { LOGIN_PAGE_PATH } from "../../src/auth/steam-openid";
import { fetchOwnPlayerSettings, fetchPlayerAlias } from "../../src/apis/player-settings-api";
import { OwnPlayerSettingsResponse } from "../../src/players/player-settings";
import { createPageSEO } from "../../src/seo-utils";
import { getSettingsRoute } from "../../src/routes";
import { SettingsContext, SettingsContextValue, SettingsLoadState } from "./settings-context";
import { SettingsDesktopMenu, SettingsMobileMenu } from "./settings-menu";
import { getSectionFromPathname, SETTINGS_SECTIONS } from "./settings-sections";
import classes from "./Settings.module.css";

/** Text-line skeleton as tall as the text it stands in for */
const LineSkeleton = ({
  height,
  width,
  hiddenFrom,
}: {
  height: number;
  width?: number | string;
  /** For lines that only exist where the text wraps (phones) */
  hiddenFrom?: "md";
}) => (
  <Skeleton
    height={height * 0.7}
    width={width}
    my={height * 0.15}
    radius="sm"
    hiddenFrom={hiddenFrom}
  />
);

/**
 * Built from the same components and sizes as the menu and the account section (the default
 * section), so the page doesn't jump when the real content replaces it.
 */
const SettingsSkeleton = () => (
  <div className={classes.layout} data-testid="settings-skeleton" aria-busy="true">
    <Stack gap={4} className={classes.desktopMenu}>
      {/* User link: avatar md + two text lines, padding xs */}
      <Group gap="sm" p="xs" wrap="nowrap">
        <Skeleton height={38} circle />
        <Stack gap={0} style={{ flex: 1 }}>
          <LineSkeleton height={24} width="70%" />
          <LineSkeleton height={19} width="55%" />
        </Stack>
      </Group>
      <Divider my="xs" />
      {SETTINGS_SECTIONS.map((section) => (
        <Skeleton key={section.key} height={40} />
      ))}
    </Stack>

    <div className={classes.mobileMenu}>
      <Stack gap="xs">
        <Group gap="sm" p="xs" wrap="nowrap">
          <Skeleton height={38} circle />
          <Stack gap={0} style={{ flex: 1 }}>
            <LineSkeleton height={24} width="50%" />
            <LineSkeleton height={19} width="35%" />
          </Stack>
        </Group>
        <Group gap="xs" wrap="nowrap">
          {SETTINGS_SECTIONS.map((section) => (
            <Skeleton key={section.key} height={33} width={110} radius="md" />
          ))}
        </Group>
      </Stack>
    </div>

    <div className={classes.content}>
      {/* SettingsSectionHeader: h2 title + dimmed intro */}
      <Stack gap={4} mb="lg">
        <LineSkeleton height={35} width={180} />
        <LineSkeleton height={25} width="75%" />
        <LineSkeleton height={20} width="45%" hiddenFrom="md" />
      </Stack>
      <Stack gap="lg">
        {/* Account card: avatar lg + alias, then the Steam ID / Profile ID table */}
        <Card withBorder padding="lg">
          <Group gap="md" wrap="nowrap">
            <Skeleton height={56} circle />
            <Stack gap={2} style={{ flex: 1 }}>
              <LineSkeleton height={28} width="40%" />
              <LineSkeleton height={22} width="30%" />
            </Stack>
          </Group>
          <Stack gap={0} mt="md">
            <LineSkeleton height={30} width="60%" />
            <LineSkeleton height={30} width="50%" />
          </Stack>
        </Card>
        {/* Log out card: title, description, button */}
        <Card withBorder padding="lg">
          <Stack gap="sm">
            <LineSkeleton height={25} width={90} />
            <Stack gap={0}>
              <LineSkeleton height={20} width="65%" />
              <LineSkeleton height={20} width="40%" hiddenFrom="md" />
            </Stack>
            <Skeleton height={36} width={110} radius="sm" />
          </Stack>
        </Card>
      </Stack>
    </div>
  </div>
);

/**
 * Wraps every settings section (kept mounted between them, see `getSettingsLayout`). Owns:
 * - the auth guard: skeleton while loading, anonymous visitors go to /login and come back here
 * - the single settings fetch and its state, shared with the sections through the context
 * - the menu
 */
export const SettingsLayout = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const { t } = useTranslation("settings");
  const { status, user, logout: authLogout } = useAuth();
  const profileID = status === "authenticated" ? user?.profileID : undefined;

  const current = getSectionFromPathname(router.pathname);
  const currentSection = SETTINGS_SECTIONS.find((section) => section.key === current);

  // Set while logging out, so the guard doesn't send the user to /login meanwhile
  const leaving = useRef(false);

  // Guard: not logged in (or the Session ended while the page was open) → login, then back here
  useEffect(() => {
    if (status !== "unauthenticated" || leaving.current) return;
    storeReturnPath(router.asPath);
    router.replace(LOGIN_PAGE_PATH);
  }, [status]);

  const [settings, setSettingsState] = useState<SettingsLoadState>({ status: "loading" });
  const [reloadCounter, setReloadCounter] = useState(0);
  const version = useRef(0);

  useEffect(() => {
    if (!profileID) return;
    let active = true;
    setSettingsState({ status: "loading" });

    fetchOwnPlayerSettings()
      .then((result) => {
        if (!active) return;
        version.current++;
        setSettingsState({
          status: "ready",
          data: result.kind === "ok" ? result.data : null,
          version: version.current,
        });
      })
      .catch((error) => {
        // AuthRequiredError: the auth state is reset already and the guard redirects
        if (!active || error instanceof AuthRequiredError) return;
        setSettingsState({ status: "error" });
      });

    return () => {
      active = false;
    };
  }, [profileID, reloadCounter]);

  const [alias, setAlias] = useState<string | null>(null);
  useEffect(() => {
    if (!profileID) return;
    let active = true;
    setAlias(null);
    fetchPlayerAlias(profileID).then((result) => {
      if (active) setAlias(result);
    });
    return () => {
      active = false;
    };
  }, [profileID]);

  const reload = useCallback(() => setReloadCounter((value) => value + 1), []);

  // Saves of all sections run one after another: the server then stores them in the order they
  // were started, and the last answer always holds every save
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const queueSave = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = saveQueue.current.then(task, task);
    saveQueue.current = run.catch(() => undefined);
    return run;
  }, []);

  // The forms are keyed by `version`, bumping it resets them to the new data
  const setSettings = useCallback(
    (
      data: OwnPlayerSettingsResponse | null,
      { resetForms = true }: { resetForms?: boolean } = {},
    ) => {
      if (resetForms) version.current++;
      setSettingsState({ status: "ready", data, version: version.current });
    },
    [],
  );

  const logout = useCallback(async () => {
    leaving.current = true;
    try {
      await authLogout();
      await router.push("/");
    } finally {
      leaving.current = false;
    }
  }, [authLogout, router]);

  const contextValue = useMemo<SettingsContextValue | null>(
    () =>
      status === "authenticated" && user
        ? { user, alias, settings, reload, queueSave, setSettings, logout }
        : null,
    [status, user, alias, settings, reload, queueSave, setSettings, logout],
  );

  const sectionLabel = t(currentSection?.labelKey ?? "sections.account");
  const seo = {
    ...createPageSEO(t, "settings", getSettingsRoute(current), router.locale, {
      section: sectionLabel,
    }),
    noindex: true,
    nofollow: true,
  };

  return (
    <>
      <Head>{generateNextSeo(seo)}</Head>
      <Container size="lg" py="md" data-testid="settings-layout">
        {!contextValue ? (
          <SettingsSkeleton />
        ) : (
          <SettingsContext.Provider value={contextValue}>
            <div className={classes.layout}>
              <aside className={`${classes.desktopMenu} ${classes.sticky}`}>
                <SettingsDesktopMenu user={contextValue.user} alias={alias} current={current} />
              </aside>
              <div className={classes.mobileMenu}>
                <SettingsMobileMenu user={contextValue.user} alias={alias} current={current} />
              </div>
              <div className={classes.content}>{children}</div>
            </div>
          </SettingsContext.Provider>
        )}
      </Container>
    </>
  );
};

/** `getLayout` of the settings pages, keeps the layout (and the loaded settings) mounted */
export const getSettingsLayout = (page: React.ReactElement) => (
  <SettingsLayout>{page}</SettingsLayout>
);

export default SettingsLayout;
