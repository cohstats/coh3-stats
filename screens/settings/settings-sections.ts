import { IconLink, IconPhoto, IconShieldLock, IconUser, Icon } from "@tabler/icons-react";
import { getSettingsRoute, SettingsSection } from "../../src/routes";

export interface SettingsSectionConfig {
  key: SettingsSection;
  route: string;
  /** Key in the `settings` translation namespace */
  labelKey: string;
  icon: Icon;
}

/** The settings menu. A new section is one entry here plus its page in `pages/settings`. */
export const SETTINGS_SECTIONS: SettingsSectionConfig[] = [
  {
    key: "account",
    route: getSettingsRoute("account"),
    labelKey: "sections.account",
    icon: IconUser,
  },
  {
    key: "privacy",
    route: getSettingsRoute("privacy"),
    labelKey: "sections.privacy",
    icon: IconShieldLock,
  },
  {
    key: "socials",
    route: getSettingsRoute("socials"),
    labelKey: "sections.socials",
    icon: IconLink,
  },
  {
    key: "background",
    route: getSettingsRoute("background"),
    labelKey: "sections.background",
    icon: IconPhoto,
  },
];

/** Section of a `/settings/...` pathname, bare `/settings` is Account */
export const getSectionFromPathname = (pathname: string): SettingsSection => {
  const match = SETTINGS_SECTIONS.find((section) => pathname === section.route);
  return match ? match.key : "account";
};
