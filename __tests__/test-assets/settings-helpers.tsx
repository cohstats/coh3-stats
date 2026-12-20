/**
 * Shared setup for the settings and login page tests: real English texts, browser APIs jsdom
 * lacks, and a page renderer with the app's providers.
 */
import React from "react";
import { render } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { AuthProvider } from "../../src/auth/AuthProvider";
import { NextPageWithLayout } from "../../src/page-layout";
import settingsTexts from "../../public/locales/en/settings.json";
import playersTexts from "../../public/locales/en/players.json";

const RESOURCES: Record<string, unknown> = {
  settings: settingsTexts,
  players: playersTexts,
  common: {},
};

/** `t` of next-i18next backed by the English JSON files, so the tests read what users read */
export const makeT =
  (defaultNamespace = "common") =>
  (key: string, options?: Record<string, unknown>) => {
    const [namespace, path] = key.includes(":") ? key.split(":") : [defaultNamespace, key];
    const value = path
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        RESOURCES[namespace],
      );
    if (options?.returnObjects) return value;
    if (typeof value !== "string") return key;
    return value.replace(/{{(\w+)}}/g, (_, name) => String(options?.[name] ?? ""));
  };

/** Mantine needs these, jsdom doesn't have them */
export const installBrowserMocks = () => {
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }
  if (!(global as any).ResizeObserver) {
    (global as any).ResizeObserver = class {
      observe() {
        return undefined;
      }
      unobserve() {
        return undefined;
      }
      disconnect() {
        return undefined;
      }
    };
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined;
  }
};

const withProviders = (ui: React.ReactNode) => (
  <MantineProvider>
    <Notifications />
    <AuthProvider>{ui}</AuthProvider>
  </MantineProvider>
);

export const renderWithProviders = (ui: React.ReactElement) => render(withProviders(ui));

/** The tree `_app` renders for a page: the page inside its own layout */
export const pageTree = (Page: NextPageWithLayout) => {
  const getLayout = Page.getLayout ?? ((page: React.ReactElement) => page);
  return withProviders(getLayout(<Page />));
};

export const renderPage = (Page: NextPageWithLayout) => render(pageTree(Page));
