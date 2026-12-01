import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import WikiHome, { WikiHomeProps } from "../../screens/wiki/wiki-home";
import { getWikiArticles, getWikiNavigation, toWikiArticleLink } from "../../src/wiki/get-wiki";
import { isWikiTipsArticle } from "../../src/wiki/tips/wiki-tips";
import { getWikiLabels, localizeWikiNavigation } from "../../src/wiki/wiki-labels";

export const getStaticProps: GetStaticProps<WikiHomeProps> = async ({ locale = "en" }) => {
  // The first part of every series and the standalone articles. The tip pages are reached
  // through their category card, they would crowd out the articles.
  const featured = getWikiArticles()
    .filter((article) => !isWikiTipsArticle(article))
    .filter((article) => !article.series || article.series.part === 1)
    .map(toWikiArticleLink);

  const translations = await serverSideTranslations(locale, ["common", "wiki"]);
  const labels = getWikiLabels(translations, locale);

  return {
    props: {
      ...translations,
      navigation: localizeWikiNavigation(getWikiNavigation(), labels),
      featured,
    },
  };
};

export default WikiHome;
