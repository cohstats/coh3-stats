import { useEffect } from "react";
import { useRouter } from "next/router";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { NextPageWithLayout } from "../../src/page-layout";
import { getSettingsRoute } from "../../src/routes";
import { getSettingsLayout } from "../../screens/settings/settings-layout";

/** Bare /settings opens the Account section */
const SettingsIndexPage: NextPageWithLayout = () => {
  const router = useRouter();

  useEffect(() => {
    router.replace(getSettingsRoute("account"));
  }, []);

  return null;
};

SettingsIndexPage.getLayout = getSettingsLayout;

export const getStaticProps = async ({ locale = "en" }) => {
  return {
    props: {
      ...(await serverSideTranslations(locale, ["common", "settings"])),
    },
  };
};

export default SettingsIndexPage;
