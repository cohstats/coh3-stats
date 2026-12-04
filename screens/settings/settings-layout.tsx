import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { generateNextSeo } from "next-seo/pages";
import { useTranslation } from "next-i18next/pages";
import { Container, Skeleton, Stack } from "@mantine/core";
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

const SettingsSkeleton = () => (
  <div className={classes.layout} data-testid="settings-skeleton" aria-busy="true">
    <Stack gap="sm" className={classes.desktopMenu}>
      <Skeleton height={48} />
      <Skeleton height={36} />
      <Skeleton height={36} />
      <Skeleton height={36} />
    </Stack>
    <Stack gap="md">
      <Skeleton height={32} width="40%" />
      <Skeleton height={20} />
      <Skeleton height={20} />
      <Skeleton height={20} width="70%" />
    </Stack>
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

  // Saves are numbered when they start, so a response that arrives after a newer save's response
  // can't replace the newer settings
  const saveCounter = useRef(0);
  const lastAppliedSave = useRef(0);
  const beginSave = useCallback(() => ++saveCounter.current, []);

  // The forms are keyed by `version`, bumping it resets them to the new data
  const setSettings = useCallback(
    (
      data: OwnPlayerSettingsResponse | null,
      { resetForms = true, saveId }: { resetForms?: boolean; saveId?: number } = {},
    ) => {
      if (saveId !== undefined) {
        if (saveId < lastAppliedSave.current) return;
        lastAppliedSave.current = saveId;
      }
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
        ? { user, alias, settings, reload, beginSave, setSettings, logout }
        : null,
    [status, user, alias, settings, reload, beginSave, setSettings, logout],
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
