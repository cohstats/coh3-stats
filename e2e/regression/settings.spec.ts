import { test, expect } from "@playwright/test";
import { TEST_PLAYER } from "../fixtures/test-data";

/**
 * Settings pages (docs/specs/settings-pages.md). Only the anonymous side is covered here, the
 * logged-in flows need a real Steam account and are covered by the Jest page tests.
 */

const SETTINGS_PATHS = [
  "/settings",
  "/settings/account",
  "/settings/privacy",
  "/settings/socials",
  "/settings/background",
];

test.describe("Settings", () => {
  test("an anonymous visit ends on the login page", async ({ page }) => {
    await page.goto("/settings/privacy");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Sign in through Steam" })).toBeVisible();
    // The way back after the login
    expect(
      await page.evaluate(() => window.sessionStorage.getItem("coh3stats.auth.returnPath")),
    ).toBe("/settings/privacy");
  });

  for (const path of SETTINGS_PATHS) {
    test(`${path} is not indexable`, async ({ request }) => {
      // The served HTML, before the client-side redirect to the login
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const html = await response.text();
      expect(html).toMatch(/<meta name="robots" content="noindex,nofollow"/);
    });
  }

  test("robots.txt disallows the settings pages", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /settings");
    expect(robots).toContain("Disallow: /*/settings");
  });

  test("the player card links to the settings", async ({ page }) => {
    await page.goto(`/players/${TEST_PLAYER.profileId}`);

    const settings = page.getByTestId("player-tab-settings");
    await expect(settings).toHaveAttribute("href", "/settings");
    await expect(settings).not.toHaveAttribute("data-active", "true");
    // Reachable with the keyboard, unlike Mantine's inactive tabs
    await expect(settings).toHaveAttribute("tabindex", "0");

    await settings.click();
    // Anonymous visitor: settings → login
    await expect(page).toHaveURL(/\/login$/);
  });
});
