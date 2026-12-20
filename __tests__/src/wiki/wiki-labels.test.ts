import fs from "fs";
import path from "path";
import { getWikiNavigation } from "../../../src/wiki/get-wiki";
import { WIKI_CATEGORIES, WIKI_SERIES } from "../../../src/wiki/wiki-categories";
import {
  getWikiLabels,
  localizeWikiGroupTitle,
  localizeWikiNavigation,
  localizeWikiSeries,
  WikiLabels,
} from "../../../src/wiki/wiki-labels";

const localesDir = path.resolve(__dirname, "../../../public/locales");
const readWikiLabels = (locale: string): WikiLabels =>
  JSON.parse(fs.readFileSync(path.join(localesDir, locale, "wiki.json"), "utf8"));

describe("wiki labels", () => {
  test("the English wiki.json matches the categories, groups and series in the code", () => {
    const en = readWikiLabels("en");
    for (const category of WIKI_CATEGORIES) {
      expect(en.categoryNames?.[category.slug]).toEqual({
        title: category.title,
        description: category.description,
      });
      for (const group of category.groups ?? []) {
        expect(en.groupNames?.[group.id]).toBe(group.title);
      }
    }
    for (const series of WIKI_SERIES) {
      expect(en.seriesNames?.[series.id]).toBe(series.title);
    }
  });

  test("reads the wiki namespace of the locale from the serverSideTranslations result", () => {
    const labels = { groupNames: { cover: "Deckung" } };
    const translations = { _nextI18Next: { initialI18nStore: { de: { wiki: labels } } } };
    expect(getWikiLabels(translations, "de")).toBe(labels);
    expect(getWikiLabels(translations, "fr")).toEqual({});
    expect(getWikiLabels({}, "de")).toEqual({});
  });

  test("translates the navigation and falls back to English", () => {
    const navigation = getWikiNavigation();
    const de = localizeWikiNavigation(navigation, readWikiLabels("de"));
    const combat = de.find((category) => category.slug === "combat");
    expect(combat?.title).toBe("Kampfmechaniken");
    expect(combat?.groups.find((group) => group.id === "cover")?.title).toBe("Deckung");
    // Articles stay English.
    expect(de.flatMap((c) => c.groups.flatMap((g) => g.articles))).toEqual(
      navigation.flatMap((c) => c.groups.flatMap((g) => g.articles)),
    );

    expect(localizeWikiNavigation(navigation, {})).toEqual(navigation);
    expect(localizeWikiGroupTitle({}, null, null)).toBeNull();
  });

  test("translates the series title", () => {
    const series = { id: "cover", title: "How cover works", part: 1, parts: [] };
    expect(localizeWikiSeries(series, readWikiLabels("cs"))?.title).toBe("Jak funguje kryt");
    expect(localizeWikiSeries(null, readWikiLabels("cs"))).toBeNull();
  });
});
