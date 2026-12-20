import {
  SOCIAL_PLATFORMS,
  SocialPlatform,
  extractHandleFromUrl,
  getSocialProfileUrl,
  isValidSocialHandle,
  normalizeSocialInput,
} from "../../../src/players/social-platforms";

// Mirrors the backend rules: anchored pattern on the trimmed value plus a max length.
const CASES: Record<SocialPlatform, { valid: string[]; invalid: string[] }> = {
  twitch: {
    valid: ["abcd", "Some_Streamer_1", "a".repeat(25), "  padded_name  "],
    invalid: ["abc", "a".repeat(26), "with-dash", "with.dot", "@name", ""],
  },
  youtube: {
    valid: ["abc", "@abc", "My.Channel-Name_1", "a".repeat(30), "@" + "a".repeat(30)],
    invalid: ["ab", "a".repeat(31), "@@abc", "with space", "slash/name"],
  },
  x: {
    valid: ["a", "jack", "a_b_c", "a".repeat(15)],
    invalid: ["a".repeat(16), "with-dash", "@jack", "dot.name"],
  },
  reddit: {
    valid: ["abc", "some-user_1", "a".repeat(20)],
    invalid: ["ab", "a".repeat(21), "dot.name", "u/name"],
  },
  discord: {
    valid: ["ab", "some.user_1", "a".repeat(32)],
    invalid: ["a", "UpperCase", "a".repeat(33), "with-dash", "name#1234"],
  },
  tiktok: {
    valid: ["ab", "@ab", "some.user_1", "a".repeat(24), "@" + "a".repeat(24)],
    invalid: ["a", "a".repeat(25), "with-dash", "@@ab"],
  },
  instagram: {
    valid: ["a", "some.user_1", "a".repeat(30)],
    invalid: ["a".repeat(31), "with-dash", "@name"],
  },
  bluesky: {
    valid: ["abc", "name.bsky.social", "@name.bsky.social", "my-domain.com", "a".repeat(64)],
    invalid: ["ab", "a".repeat(65), "under_score.bsky.social", "@@name.bsky.social"],
  },
};

describe("isValidSocialHandle", () => {
  for (const platform of SOCIAL_PLATFORMS) {
    test.each(CASES[platform].valid)(`${platform} accepts %p`, (handle) => {
      expect(isValidSocialHandle(platform, handle)).toBe(true);
    });

    test.each(CASES[platform].invalid)(`${platform} rejects %p`, (handle) => {
      expect(isValidSocialHandle(platform, handle)).toBe(false);
    });
  }
});

describe("extractHandleFromUrl", () => {
  test.each<[SocialPlatform, string, string]>([
    ["twitch", "https://www.twitch.tv/some_streamer", "some_streamer"],
    ["twitch", "twitch.tv/some_streamer/videos?filter=all", "some_streamer"],
    ["twitch", "http://m.twitch.tv/some_streamer/", "some_streamer"],
    ["youtube", "https://www.youtube.com/@MyChannel", "@MyChannel"],
    ["youtube", "youtube.com/@MyChannel/videos", "@MyChannel"],
    ["x", "https://x.com/jack", "jack"],
    ["x", "https://twitter.com/jack?lang=en", "jack"],
    ["reddit", "https://www.reddit.com/user/some-user/", "some-user"],
    ["reddit", "reddit.com/u/some-user", "some-user"],
    ["tiktok", "https://www.tiktok.com/@some.user?lang=en", "@some.user"],
    ["instagram", "instagram.com/some.user/", "some.user"],
    ["bluesky", "https://bsky.app/profile/name.bsky.social", "name.bsky.social"],
    ["bluesky", "bsky.app/profile/name.bsky.social#posts", "name.bsky.social"],
  ])("%s: %s → %s", (platform, url, handle) => {
    expect(extractHandleFromUrl(platform, url)).toBe(handle);
  });

  test.each<[SocialPlatform, string]>([
    ["twitch", "some_streamer"],
    ["twitch", "twitch.tv"],
    ["twitch", "https://youtube.com/@channel"],
    ["reddit", "reddit.com/r/CompanyOfHeroes"],
    ["bluesky", "name.bsky.social"],
    ["discord", "https://discord.com/users/123"],
    // Where handles start with @, other paths are not handles
    ["youtube", "https://www.youtube.com/channel/UCUZHFZ9jIKrLroW8LcyJEQQ"],
    ["youtube", "youtube.com/c/LegacyName"],
    ["tiktok", "https://www.tiktok.com/discover"],
  ])("%s: %s is not a profile URL", (platform, value) => {
    expect(extractHandleFromUrl(platform, value)).toBeNull();
  });
});

describe("normalizeSocialInput", () => {
  test("turns a pasted profile URL into the handle", () => {
    expect(normalizeSocialInput("twitch", "https://www.twitch.tv/some_streamer/")).toBe(
      "some_streamer",
    );
  });

  test("drops a leading @ where the prefix already has one", () => {
    expect(normalizeSocialInput("youtube", "@MyChannel")).toBe("MyChannel");
    expect(normalizeSocialInput("youtube", "https://youtube.com/@MyChannel")).toBe("MyChannel");
    expect(normalizeSocialInput("tiktok", "@some.user")).toBe("some.user");
  });

  test("keeps a leading @ where the prefix has none", () => {
    expect(normalizeSocialInput("bluesky", "@name.bsky.social")).toBe("@name.bsky.social");
    expect(normalizeSocialInput("x", "@jack")).toBe("@jack");
  });

  test("leaves a YouTube channel URL as typed, so the validation rejects it", () => {
    const value = "https://youtube.com/channel/UCUZHFZ9jIKrLroW8LcyJEQQ";
    expect(normalizeSocialInput("youtube", value)).toBe(value);
    expect(isValidSocialHandle("youtube", value)).toBe(false);
  });

  test("leaves a plain handle alone", () => {
    expect(normalizeSocialInput("reddit", "some-user")).toBe("some-user");
  });
});

describe("getSocialProfileUrl", () => {
  test.each<[SocialPlatform, string, string]>([
    ["twitch", "some_streamer", "https://twitch.tv/some_streamer"],
    ["youtube", "MyChannel", "https://youtube.com/@MyChannel"],
    ["youtube", "@MyChannel", "https://youtube.com/@MyChannel"],
    ["x", "jack", "https://x.com/jack"],
    ["reddit", "some-user", "https://reddit.com/user/some-user"],
    ["tiktok", "@some.user", "https://tiktok.com/@some.user"],
    ["instagram", "some.user", "https://instagram.com/some.user"],
    ["bluesky", "name.bsky.social", "https://bsky.app/profile/name.bsky.social"],
    ["bluesky", "@name.bsky.social", "https://bsky.app/profile/name.bsky.social"],
  ])("%s: %s → %s", (platform, handle, url) => {
    expect(getSocialProfileUrl(platform, handle)).toBe(url);
  });

  test("Discord has no link", () => {
    expect(getSocialProfileUrl("discord", "some.user")).toBeNull();
  });

  test("an empty handle has no link", () => {
    expect(getSocialProfileUrl("twitch", "  ")).toBeNull();
  });
});
