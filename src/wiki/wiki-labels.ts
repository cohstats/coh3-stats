import { WikiNavCategory, WikiSeriesInfo } from "./get-wiki";

/**
 * Translated names of the wiki categories, groups and series, from the `wiki` namespace.
 * The articles themselves stay English, only the navigation around them is translated.
 * Anything missing falls back to the English text in `wiki-categories.ts`.
 */
export type WikiLabels = {
  categoryNames?: Record<string, { title?: string; description?: string }>;
  groupNames?: Record<string, string>;
  seriesNames?: Record<string, string>;
};

/** The part of the `serverSideTranslations` result we read the loaded namespaces from. */
type LoadedTranslations = {
  _nextI18Next?: { initialI18nStore?: unknown };
};

/** The `wiki` namespace loaded by `serverSideTranslations`, for the page locale. */
export const getWikiLabels = (translations: LoadedTranslations, locale: string): WikiLabels => {
  const store = translations._nextI18Next?.initialI18nStore as
    Record<string, Record<string, unknown> | undefined> | undefined;
  return (store?.[locale]?.wiki as WikiLabels | undefined) ?? {};
};

export const localizeWikiCategoryTitle = (
  labels: WikiLabels,
  slug: string,
  fallback: string,
): string => labels.categoryNames?.[slug]?.title || fallback;

export const localizeWikiGroupTitle = <T extends string | null>(
  labels: WikiLabels,
  id: string | null | undefined,
  fallback: T,
): T | string => (id && labels.groupNames?.[id]) || fallback;

export const localizeWikiNavigation = (
  navigation: WikiNavCategory[],
  labels: WikiLabels,
): WikiNavCategory[] =>
  navigation.map((category) => ({
    ...category,
    title: localizeWikiCategoryTitle(labels, category.slug, category.title),
    description: labels.categoryNames?.[category.slug]?.description || category.description,
    groups: category.groups.map((group) => ({
      ...group,
      title: localizeWikiGroupTitle(labels, group.id, group.title),
    })),
  }));

export const localizeWikiSeries = (
  series: WikiSeriesInfo | null,
  labels: WikiLabels,
): WikiSeriesInfo | null =>
  series && { ...series, title: labels.seriesNames?.[series.id] || series.title };
