/**
 * Privacy Settings and Social Links of the logged-in User's Player: types copied from the
 * backend (`GET/PATCH /players/me/settings`) and the pure helpers the settings forms use.
 */
import { SOCIAL_PLATFORMS, SocialPlatform, isSocialPlatform } from "./social-platforms";
import { BackgroundSetting } from "./player-backgrounds";

export type PrivacyKey =
  "activity" | "nemesis" | "detailedStats" | "teamStandings" | "customMatches" | "lastMatchTime";

/**
 * The Privacy Settings a Player can change in the settings. `lastMatchTime` is left out on
 * purpose: the last match time is always shown for now.
 */
export type EditablePrivacyKey = Exclude<PrivacyKey, "lastMatchTime">;

/** Display order */
export const PRIVACY_KEYS: EditablePrivacyKey[] = [
  "detailedStats",
  "teamStandings",
  "activity",
  "nemesis",
  "customMatches",
];

export interface OwnPlayerSettingsResponse {
  profileID: string;
  /** false = no player document yet, nothing to save to */
  canEdit: boolean;
  settings: {
    /** true = hidden */
    private: Record<PrivacyKey, boolean>;
    /** handles only, never URLs */
    socials: Partial<Record<SocialPlatform, string>>;
    /** null = Automatic. Missing from an old backend, read it with `toBackgroundSetting` */
    background?: BackgroundSetting;
  };
  /** ms */
  updatedAt: number | null;
}

/** PATCH body, partial */
export interface PlayerSettingsUpdate {
  private?: Partial<Record<PrivacyKey, boolean>>;
  /** null or "" removes */
  socials?: Partial<Record<SocialPlatform, string | null>>;
  /** null = back to Automatic */
  background?: BackgroundSetting;
}

/** UI value of the Privacy switches: true = shown (the backend stores true = hidden) */
export type PrivacyShowValues = Record<EditablePrivacyKey, boolean>;

export type SocialValues = Record<SocialPlatform, string>;

/** The backend's `private` → the UI's "Show …" switches. A missing key is shown (default ON). */
export const privateToShow = (
  privateSettings: Partial<Record<PrivacyKey, boolean>> | undefined,
): PrivacyShowValues =>
  PRIVACY_KEYS.reduce((acc, key) => {
    acc[key] = privateSettings?.[key] !== true;
    return acc;
  }, {} as PrivacyShowValues);

/** Only the changed switches, in the backend's `private` form */
export const buildPrivacyUpdate = (
  loaded: PrivacyShowValues,
  current: PrivacyShowValues,
): PlayerSettingsUpdate => {
  const changed: Partial<Record<PrivacyKey, boolean>> = {};
  for (const key of PRIVACY_KEYS) {
    if (loaded[key] !== current[key]) changed[key] = !current[key];
  }
  return Object.keys(changed).length > 0 ? { private: changed } : {};
};

export const socialsToValues = (
  socials: Partial<Record<SocialPlatform, string>> | undefined,
): SocialValues =>
  SOCIAL_PLATFORMS.reduce((acc, platform) => {
    acc[platform] = socials?.[platform] ?? "";
    return acc;
  }, {} as SocialValues);

/** Only the changed fields, trimmed; a cleared field is sent as `null` */
export const buildSocialsUpdate = (
  loaded: SocialValues,
  current: SocialValues,
): PlayerSettingsUpdate => {
  const changed: Partial<Record<SocialPlatform, string | null>> = {};
  for (const platform of SOCIAL_PLATFORMS) {
    const before = loaded[platform].trim();
    const after = current[platform].trim();
    if (before !== after) changed[platform] = after === "" ? null : after;
  }
  return Object.keys(changed).length > 0 ? { socials: changed } : {};
};

export interface MappedSettingsErrors {
  /** Keyed by the Privacy key or Social platform */
  fields: Record<string, string>;
  /** Errors that don't belong to a field */
  form: string[];
}

/**
 * Maps the `details` of a PATCH `400` to fields: `socials.<platform> …` and `private.<key> …`
 * go to the matching field, `background …` to the `background` field, anything else is a
 * form-level error.
 */
export const mapSettingsErrors = (
  details: unknown,
  fallbackError?: unknown,
): MappedSettingsErrors => {
  const result: MappedSettingsErrors = { fields: {}, form: [] };
  const list = Array.isArray(details)
    ? details.filter((item): item is string => typeof item === "string")
    : [];

  for (const detail of list) {
    if (/^background\b/.test(detail)) {
      result.fields.background = result.fields.background
        ? `${result.fields.background}. ${detail}`
        : detail;
      continue;
    }

    const match = detail.match(/^(socials|private)\.([A-Za-z]+)\b/);
    const key = match?.[2];
    const isField =
      !!match &&
      !!key &&
      (match[1] === "socials"
        ? isSocialPlatform(key)
        : (PRIVACY_KEYS as string[]).includes(key as string));

    if (isField && key) {
      result.fields[key] = result.fields[key] ? `${result.fields[key]}. ${detail}` : detail;
    } else {
      result.form.push(detail);
    }
  }

  if (list.length === 0 && typeof fallbackError === "string" && fallbackError) {
    result.form.push(fallbackError);
  }

  return result;
};
