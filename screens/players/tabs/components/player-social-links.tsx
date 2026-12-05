import React from "react";
import { ActionIcon, Tooltip } from "@mantine/core";
import { useClipboard } from "@mantine/hooks";
import {
  IconBrandBluesky,
  IconBrandDiscord,
  IconBrandInstagram,
  IconBrandReddit,
  IconBrandTiktok,
  IconBrandTwitch,
  IconBrandX,
  IconBrandYoutube,
  TablerIcon,
} from "@tabler/icons-react";
import {
  getSocialProfileUrl,
  SOCIAL_PLATFORM_CONFIG,
  SOCIAL_PLATFORMS,
  SocialPlatform,
} from "../../../../src/players/social-platforms";

/** Icon and brand color of each platform, `undefined` color = follows the theme (X, TikTok) */
const SOCIAL_ICONS: Record<SocialPlatform, { icon: TablerIcon; color?: string }> = {
  twitch: { icon: IconBrandTwitch, color: "#9146FF" },
  youtube: { icon: IconBrandYoutube, color: "#FF0000" },
  x: { icon: IconBrandX },
  reddit: { icon: IconBrandReddit, color: "#FF4500" },
  discord: { icon: IconBrandDiscord, color: "#5865F2" },
  tiktok: { icon: IconBrandTiktok },
  instagram: { icon: IconBrandInstagram, color: "#E4405F" },
  bluesky: { icon: IconBrandBluesky, color: "#1185FE" },
};

const ICON_SIZE = 22;

/** Discord has no profile link: the button copies the username */
const DiscordButton = ({ handle }: { handle: string }) => {
  const clipboard = useClipboard({ timeout: 1500 });
  const { icon: Icon, color } = SOCIAL_ICONS.discord;
  const label = clipboard.copied ? `Copied ${handle}` : `Discord: ${handle} (click to copy)`;

  return (
    <Tooltip label={label} withArrow>
      <ActionIcon
        size="lg"
        variant="default"
        radius="md"
        aria-label={`Discord: ${handle}, copy the username`}
        onClick={() => clipboard.copy(handle)}
        data-testid="player-social-discord"
      >
        <Icon size={ICON_SIZE} color={color} stroke={1.6} aria-hidden />
      </ActionIcon>
    </Tooltip>
  );
};

/**
 * The Player's Social Links in the player card header, in the settings' order. Links open in a
 * new tab; Discord, which has no profile link, copies the username.
 */
const PlayerSocialLinks = ({
  socials,
}: {
  socials: Partial<Record<SocialPlatform, string>> | null | undefined;
}) => {
  if (!socials) return null;

  return (
    <>
      {SOCIAL_PLATFORMS.map((platform) => {
        const handle = socials[platform]?.trim();
        if (!handle) return null;
        if (platform === "discord") return <DiscordButton key={platform} handle={handle} />;

        const url = getSocialProfileUrl(platform, handle);
        if (!url) return null;
        const { label } = SOCIAL_PLATFORM_CONFIG[platform];
        const { icon: Icon, color } = SOCIAL_ICONS[platform];

        return (
          <Tooltip key={platform} label={`${label}: ${handle}`} withArrow>
            <ActionIcon
              component="a"
              href={url}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              size="lg"
              variant="default"
              radius="md"
              aria-label={`${label}: ${handle}`}
              data-testid={`player-social-${platform}`}
            >
              <Icon size={ICON_SIZE} color={color} stroke={1.6} aria-hidden />
            </ActionIcon>
          </Tooltip>
        );
      })}
    </>
  );
};

export default PlayerSocialLinks;
