import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { NextPageWithLayout } from "../../src/page-layout";
import { getSettingsLayout } from "../../screens/settings/settings-layout";
import AccountSection from "../../screens/settings/account-section";

/** Client rendered, the logged-in User's own settings. See docs/specs/settings-pages.md */
const AccountSettingsPage: NextPageWithLayout = () => <AccountSection />;

AccountSettingsPage.getLayout = getSettingsLayout;

export const getStaticProps = async ({ locale = "en" }) => {
  return {
    props: {
      // The settings texts are translated in public/locales/<locale>/settings.json
      ...(await serverSideTranslations(locale, ["common", "settings"])),
    },
  };
};

export default AccountSettingsPage;
