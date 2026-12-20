import { ReactElement } from "react";
import { TFunction } from "next-i18next/pages";
import { generateNextSeo } from "next-seo/pages";
import {
  createLeaderboardSEO,
  createPageSEO,
  createPlayerSEO,
  getLeaderboardCanonicalPath,
  getLocalizedUrl,
  getOpenGraphLocale,
  generateKeywordsString,
  generateLanguageAlternates,
  _defaultKeywords,
} from "../../src/seo-utils";
import { PlayerCardDataType } from "../../src/coh3/coh3-types";
import { PlayerSummaryType } from "../../src/players/utils";
import config from "../../config";
import nextI18NextConfig from "../../next-i18next.config";

// Returns the key itself, or a keywords array for `returnObjects`
const t = ((key: string, options?: { returnObjects?: boolean }) =>
  options?.returnObjects ? ["first keyword", "second keyword"] : key) as unknown as TFunction;

type HeadElement = ReactElement<Record<string, string>>;

const renderTags = (...args: Parameters<typeof generateNextSeo>) =>
  generateNextSeo(...args) as HeadElement[];

const findTags = (tags: HeadElement[], type: string, attributes: Record<string, string>) =>
  tags.filter(
    (tag) =>
      tag.type === type &&
      Object.entries(attributes).every(([name, value]) => tag.props[name] === value),
  );

describe("generateKeywordsString", () => {
  test("should return the default keywords if no keywords are passed", () => {
    const result = generateKeywordsString();
    expect(result).toBe(_defaultKeywords.join(", "));
  });

  test("should return the default keywords if an empty array is passed", () => {
    const result = generateKeywordsString([]);
    expect(result).toBe(_defaultKeywords.join(", "));
  });

  test("Should correctly contact new keywords with the default keywords", () => {
    const result = generateKeywordsString(["new", "keywords"]);
    expect(result).toBe("new, keywords, " + _defaultKeywords.join(", "));
  });
});

describe("generateLanguageAlternates", () => {
  test("should prefix every locale except the default one and add x-default", () => {
    const alternates = generateLanguageAlternates("/explorer/maps");

    expect(alternates).toContainEqual({
      hrefLang: "en",
      href: `${config.SITE_URL}/explorer/maps`,
    });
    expect(alternates[alternates.length - 1]).toEqual({
      hrefLang: "x-default",
      href: `${config.SITE_URL}/explorer/maps`,
    });
    for (const { hrefLang, href } of alternates) {
      if (hrefLang === "en" || hrefLang === "x-default") continue;
      expect(href).toBe(`${config.SITE_URL}/${hrefLang}/explorer/maps`);
    }
  });
});

describe("getLocalizedUrl", () => {
  test("should prefix every locale except the default one", () => {
    expect(getLocalizedUrl("/explorer/maps", "en")).toBe(`${config.SITE_URL}/explorer/maps`);
    expect(getLocalizedUrl("/explorer/maps", "de")).toBe(`${config.SITE_URL}/de/explorer/maps`);
    expect(getLocalizedUrl("", "de")).toBe(`${config.SITE_URL}/de`);
  });
});

describe("createLeaderboardSEO", () => {
  test("should use the raw mode in the canonical and the localized one in the title", () => {
    const tWithOptions = jest.fn((key: string) => key) as unknown as TFunction;
    const seo = createLeaderboardSEO(tWithOptions, "german", "2v2", "steam", "europe");

    // The page only accepts the raw mode, `type=2+vs+2` answers with 400
    expect(seo.canonical).toBe(
      `${config.SITE_URL}/leaderboards?race=german&type=2v2&platform=steam&region=europe`,
    );
    expect(seo.canonical).toBe(
      `${config.SITE_URL}${getLeaderboardCanonicalPath("german", "2v2", "steam", "europe")}`,
    );
    expect(tWithOptions).toHaveBeenCalledWith("leaderboards:meta.title", {
      faction: "Wehrmacht",
      mode: "2 vs 2",
    });
    expect(seo.title).toBe("leaderboards:meta.title");
  });

  test("should keep the leaderboard query in the localized canonical and the alternates", () => {
    const seo = createLeaderboardSEO(t, "german", "2v2", "steam", "europe", "de");
    const path = getLeaderboardCanonicalPath("german", "2v2", "steam", "europe");

    expect(seo.canonical).toBe(`${config.SITE_URL}/de${path}`);
    expect(seo.openGraph?.url).toBe(seo.canonical);
    expect(seo.languageAlternates).toEqual(generateLanguageAlternates(path));
  });
});

describe("createPageSEO", () => {
  test("should make a translated page its own canonical", () => {
    const seo = createPageSEO(t, "search", "/search", "de");

    expect(seo.canonical).toBe(`${config.SITE_URL}/de/search`);
    expect(seo.openGraph?.url).toBe(seo.canonical);
    expect(createPageSEO(t, "home", "", "de").canonical).toBe(`${config.SITE_URL}/de`);
  });
});

describe("createPageSEO with generateNextSeo", () => {
  const tags = renderTags(createPageSEO(t, "search", "/search"));

  test("should render the title, description and canonical", () => {
    expect(findTags(tags, "title", {})[0].props.children).toBe("search:meta.title");
    expect(findTags(tags, "meta", { name: "description" })).toHaveLength(1);
    expect(findTags(tags, "link", { rel: "canonical" })[0].props.href).toBe(
      `${config.SITE_URL}/search`,
    );
  });

  test("should render one indexable robots tag", () => {
    const robots = findTags(tags, "meta", { name: "robots" });
    expect(robots).toHaveLength(1);
    expect(robots[0].props.content).toBe("index,follow");
  });

  test("should render the keywords and the language alternates", () => {
    expect(findTags(tags, "meta", { name: "keywords" })[0].props.content).toBe(
      generateKeywordsString(["first keyword", "second keyword"]),
    );
    const alternates = findTags(tags, "link", { rel: "alternate" });
    expect(alternates.map((tag) => tag.key)).toContain("languageAlternate-x-default");
    expect(alternates).toHaveLength(generateLanguageAlternates("/search").length);
  });
});

describe("sitewide defaults with generateNextSeo", () => {
  test("should not set a sitewide canonical or og:url", () => {
    // A default would point every page without its own canonical (404, error pages) to the homepage
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nextSeo = require("next-seo/pages") as typeof import("next-seo/pages");
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const defaultSEO = require("../../next-seo.config").default;

      const tags = nextSeo.generateDefaultSeo(defaultSEO) as HeadElement[];
      expect(findTags(tags, "link", { rel: "canonical" })).toHaveLength(0);
      expect(findTags(tags, "meta", { property: "og:url" })).toHaveLength(0);
    });
  });

  test("should apply the titleTemplate from the default SEO to the page title", () => {
    // The defaults are module state in next-seo, a fresh copy keeps the template out of the other tests
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nextSeo = require("next-seo/pages") as typeof import("next-seo/pages");
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const defaultSEO = require("../../next-seo.config").default;

      // Same order as `_app`: the defaults are generated before the page tags
      nextSeo.generateDefaultSeo(defaultSEO);
      const tags = nextSeo.generateNextSeo(
        createPageSEO(t, "search", "/search"),
      ) as HeadElement[];

      expect(findTags(tags, "title", {})[0].props.children).toBe(
        "search:meta.title | COH3 Stats",
      );
      // Open Graph keeps the plain title, the template is only for <title>
      expect(findTags(tags, "meta", { property: "og:title" })[0].props.content).toBe(
        "search:meta.title",
      );
    });
  });
});

describe("getOpenGraphLocale", () => {
  test("should map the app locales to the Open Graph format", () => {
    expect(getOpenGraphLocale("en")).toBe("en_US");
    expect(getOpenGraphLocale("de")).toBe("de_DE");
    expect(getOpenGraphLocale("pt-BR")).toBe("pt_BR");
    expect(getOpenGraphLocale("uk-UA")).toBe("uk_UA");
    expect(getOpenGraphLocale("zh-Hans")).toBe("zh_CN");
    expect(getOpenGraphLocale("zh-Hant")).toBe("zh_TW");
  });

  test("should give every supported locale a language_TERRITORY value", () => {
    for (const locale of nextI18NextConfig.i18n.locales) {
      expect(getOpenGraphLocale(locale)).toMatch(/^[a-z]{2}_[A-Z]{2}$/);
    }
  });

  test("should fall back to en_US", () => {
    expect(getOpenGraphLocale(undefined)).toBe("en_US");
    expect(getOpenGraphLocale("xx")).toBe("en_US");
  });
});

describe("createPlayerSEO with generateNextSeo", () => {
  const playerData = {
    info: { relicID: 26631, name: "Thomas" },
    steamData: { steamid: "1", profileurl: "", avatarmedium: "https://avatars/thomas.jpg" },
  } as unknown as PlayerCardDataType;
  const playerSummary = { totalGames: 10, winRate: 0.5 } as unknown as PlayerSummaryType;

  test("should render a single nofollow robots tag", () => {
    const tags = renderTags(createPlayerSEO(t, playerData, playerSummary, "steam"));

    const robots = findTags(tags, "meta", { name: "robots" });
    expect(robots).toHaveLength(1);
    expect(robots[0].props.content).toBe("index,nofollow");
  });

  test("should use the Steam avatar as the Open Graph image", () => {
    const tags = renderTags(createPlayerSEO(t, playerData, playerSummary, "steam"));

    expect(findTags(tags, "meta", { property: "og:image" })[0].props.content).toBe(
      "https://avatars/thomas.jpg",
    );
    expect(findTags(tags, "meta", { property: "og:type" })[0].props.content).toBe("profile");
  });
});
