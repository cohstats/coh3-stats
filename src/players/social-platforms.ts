/**
 * Social Link platforms: label, displayed prefix, handle validation, handle-from-URL extraction
 * and profile links. Used by the settings page and the player card.
 *
 * The validation rules repeat the backend's (`coh3-stats-be`) exactly, keep them in sync.
 */

export type SocialPlatform =
  "youtube" | "twitch" | "x" | "reddit" | "discord" | "tiktok" | "instagram" | "bluesky";

export interface SocialPlatformConfig {
  /** Display name of the platform */
  label: string;
  /** Shown in front of the input, `null` when the handle is not a link (Discord) */
  prefix: string | null;
  /** Backend validation of the trimmed handle */
  pattern: RegExp;
  maxLength: number;
  /** Hosts a pasted profile URL can have (without `www.` / `m.`) */
  hosts: string[];
  /** Path segments in front of the handle in a profile URL, e.g. `user` for Reddit */
  urlPaths: string[][];
  /** Builds the profile URL, `null` when the platform has no link (Discord) */
  buildUrl: ((handle: string) => string) | null;
}

export const SOCIAL_PLATFORM_CONFIG: Record<SocialPlatform, SocialPlatformConfig> = {
  twitch: {
    label: "Twitch",
    prefix: "twitch.tv/",
    pattern: /^[A-Za-z0-9_]{4,25}$/,
    maxLength: 25,
    hosts: ["twitch.tv"],
    urlPaths: [[]],
    buildUrl: (handle) => `https://twitch.tv/${handle}`,
  },
  youtube: {
    label: "YouTube",
    prefix: "youtube.com/@",
    pattern: /^@?[A-Za-z0-9._-]{3,30}$/,
    maxLength: 31,
    hosts: ["youtube.com"],
    urlPaths: [[]],
    buildUrl: (handle) => `https://youtube.com/@${handle}`,
  },
  x: {
    label: "X",
    prefix: "x.com/",
    pattern: /^[A-Za-z0-9_]{1,15}$/,
    maxLength: 15,
    hosts: ["x.com", "twitter.com"],
    urlPaths: [[]],
    buildUrl: (handle) => `https://x.com/${handle}`,
  },
  reddit: {
    label: "Reddit",
    prefix: "reddit.com/user/",
    pattern: /^[A-Za-z0-9_-]{3,20}$/,
    maxLength: 20,
    hosts: ["reddit.com", "old.reddit.com"],
    urlPaths: [["user"], ["u"]],
    buildUrl: (handle) => `https://reddit.com/user/${handle}`,
  },
  discord: {
    label: "Discord",
    prefix: null,
    pattern: /^[a-z0-9._]{2,32}$/,
    maxLength: 32,
    hosts: [],
    urlPaths: [],
    buildUrl: null,
  },
  tiktok: {
    label: "TikTok",
    prefix: "tiktok.com/@",
    pattern: /^@?[A-Za-z0-9._]{2,24}$/,
    maxLength: 25,
    hosts: ["tiktok.com"],
    urlPaths: [[]],
    buildUrl: (handle) => `https://tiktok.com/@${handle}`,
  },
  instagram: {
    label: "Instagram",
    prefix: "instagram.com/",
    pattern: /^[A-Za-z0-9._]{1,30}$/,
    maxLength: 30,
    hosts: ["instagram.com"],
    urlPaths: [[]],
    buildUrl: (handle) => `https://instagram.com/${handle}`,
  },
  bluesky: {
    label: "Bluesky",
    prefix: "bsky.app/profile/",
    pattern: /^@?[A-Za-z0-9.-]{3,64}$/,
    maxLength: 65,
    hosts: ["bsky.app"],
    urlPaths: [["profile"]],
    buildUrl: (handle) => `https://bsky.app/profile/${handle}`,
  },
};

/** Display order */
export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  "twitch",
  "youtube",
  "x",
  "reddit",
  "discord",
  "tiktok",
  "instagram",
  "bluesky",
];

export const isSocialPlatform = (value: unknown): value is SocialPlatform =>
  typeof value === "string" && (SOCIAL_PLATFORMS as string[]).includes(value);

/** Same check as the backend: trimmed, max length, anchored pattern. */
export const isValidSocialHandle = (platform: SocialPlatform, value: string): boolean => {
  const { pattern, maxLength } = SOCIAL_PLATFORM_CONFIG[platform];
  const handle = value.trim();
  return handle.length > 0 && handle.length <= maxLength && pattern.test(handle);
};

const URL_REGEX = /^(?:https?:\/\/)?(?:www\.|m\.)?([^/?#\s]+)(\/[^?#\s]*)?(?:[?#].*)?$/i;

const safeDecode = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/**
 * The handle from a pasted profile URL (with or without scheme or `www.`), or `null` when the
 * value is not a profile URL of the platform.
 */
export const extractHandleFromUrl = (platform: SocialPlatform, value: string): string | null => {
  const { hosts, urlPaths, prefix: displayedPrefix } = SOCIAL_PLATFORM_CONFIG[platform];
  const requiresAt = !!displayedPrefix?.endsWith("@");
  const match = value.trim().match(URL_REGEX);
  if (!match || !match[2]) return null;

  const host = match[1].toLowerCase();
  if (!hosts.includes(host)) return null;

  const segments = match[2].split("/").filter(Boolean).map(safeDecode);
  for (const prefix of urlPaths) {
    const matchesPrefix = prefix.every(
      (segment, index) => segments[index]?.toLowerCase() === segment,
    );
    const handle = segments[prefix.length];
    // Where handles start with `@` (YouTube, TikTok) other paths are not profiles, e.g.
    // youtube.com/channel/<id>: left as typed, so the validation rejects it
    if (requiresAt && !handle?.startsWith("@")) continue;
    if (matchesPrefix && handle) return handle;
  }

  return null;
};

const dropLeadingAt = (platform: SocialPlatform, value: string): string =>
  SOCIAL_PLATFORM_CONFIG[platform].prefix?.endsWith("@") ? value.replace(/^(\s*)@/, "$1") : value;

/**
 * Turns what the user typed or pasted into the value of the field: a profile URL becomes the
 * handle, and a leading `@` is dropped where the displayed prefix already ends with one.
 * Anything else is returned unchanged (the field still validates it).
 */
export const normalizeSocialInput = (platform: SocialPlatform, value: string): string => {
  const handle = extractHandleFromUrl(platform, value);
  return dropLeadingAt(platform, handle ?? value);
};

/** Profile URL of a handle, `null` for platforms without links (Discord) */
export const getSocialProfileUrl = (platform: SocialPlatform, handle: string): string | null => {
  const { buildUrl } = SOCIAL_PLATFORM_CONFIG[platform];
  const cleanHandle = handle.trim().replace(/^@/, "");
  if (!buildUrl || !cleanHandle) return null;
  return buildUrl(encodeURIComponent(cleanHandle));
};
