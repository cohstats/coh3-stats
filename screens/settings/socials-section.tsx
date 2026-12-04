import React, { useMemo, useState } from "react";
import { Button, Group, Input, Stack, Text } from "@mantine/core";
import { IconExternalLink } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import {
  OwnPlayerSettingsResponse,
  SocialValues,
  buildSocialsUpdate,
  socialsToValues,
} from "../../src/players/player-settings";
import {
  SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_CONFIG,
  SocialPlatform,
  getSocialProfileUrl,
  isValidSocialHandle,
  normalizeSocialInput,
} from "../../src/players/social-platforms";
import {
  FormErrors,
  NotIndexedNotice,
  SaveBar,
  SettingsSectionHeader,
  WithLoadedSettings,
} from "./settings-section-parts";
import { useSettingsSave } from "./use-settings-save";
import { useUnsavedChangesGuard } from "./use-unsaved-changes";

/** Rough width of the prefix text in the input, Mantine needs a fixed section width */
const prefixWidth = (prefix: string) => Math.round(prefix.length * 7.4) + 18;

const isLocallyInvalid = (platform: SocialPlatform, value: string) =>
  value.trim() !== "" && !isValidSocialHandle(platform, value);

/**
 * Handle input with the platform prefix, and a button that opens the profile (disabled while the
 * field is empty or invalid). Discord has no profile link, so no button.
 */
const SocialField = ({
  platform,
  value,
  error,
  disabled,
  onChange,
}: {
  platform: SocialPlatform;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) => {
  const { t } = useTranslation("settings");
  const { label, prefix, buildUrl } = SOCIAL_PLATFORM_CONFIG[platform];
  const id = `social-input-${platform}`;
  const profileUrl =
    value.trim() && !isLocallyInvalid(platform, value)
      ? getSocialProfileUrl(platform, value)
      : null;

  return (
    <Input.Wrapper
      id={id}
      label={label}
      description={platform === "discord" ? t("socials.discordHint") : undefined}
      error={error}
    >
      <Group gap="xs" wrap="nowrap" maw={520} align="flex-start">
        <Input
          id={id}
          style={{ flex: 1, minWidth: 0 }}
          placeholder={t("socials.placeholder")}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          disabled={disabled}
          error={!!error}
          autoComplete="off"
          spellCheck={false}
          leftSection={
            prefix ? (
              <Text size="sm" c="dimmed" style={{ whiteSpace: "nowrap" }}>
                {prefix}
              </Text>
            ) : undefined
          }
          leftSectionWidth={prefix ? prefixWidth(prefix) : undefined}
          leftSectionPointerEvents="none"
          data-testid={id}
        />
        {buildUrl && (
          <Button
            component="a"
            href={profileUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            variant="default"
            disabled={!profileUrl}
            leftSection={<IconExternalLink size={16} />}
            title={t("socials.openProfileTitle", { platform: label })}
            style={{ flexShrink: 0 }}
            data-testid={`social-open-${platform}`}
          >
            {t("socials.openProfile")}
          </Button>
        )}
      </Group>
    </Input.Wrapper>
  );
};

const SocialsForm = ({ data }: { data: OwnPlayerSettingsResponse | null }) => {
  const { t } = useTranslation("settings");
  const canEdit = !!data?.canEdit;
  const loaded = useMemo(() => socialsToValues(data?.settings.socials), [data]);
  // Only the edited fields are kept: the others follow the saved settings, also when a save
  // finishes while this form is on screen
  const [edits, setEdits] = useState<Partial<SocialValues>>({});
  const values = useMemo<SocialValues>(() => ({ ...loaded, ...edits }), [loaded, edits]);
  const { save, saving, errors, setErrors } = useSettingsSave();

  const update = buildSocialsUpdate(loaded, values);
  const dirty = Object.keys(update).length > 0;
  const hasInvalid = SOCIAL_PLATFORMS.some((platform) =>
    isLocallyInvalid(platform, values[platform]),
  );
  useUnsavedChangesGuard(dirty, t("form.unsavedChanges"));

  const onChange = (platform: SocialPlatform, value: string) => {
    setEdits((previous) => ({ ...previous, [platform]: normalizeSocialInput(platform, value) }));
    if (errors.fields[platform]) {
      const fields = { ...errors.fields };
      delete fields[platform];
      setErrors({ ...errors, fields });
    }
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!dirty || !canEdit || saving || hasInvalid) return;
    save(update);
  };

  return (
    <form onSubmit={onSubmit} noValidate data-testid="socials-form">
      <Stack gap="md">
        {!canEdit && <NotIndexedNotice />}
        <FormErrors errors={errors.form} />
        {SOCIAL_PLATFORMS.map((platform) => {
          const value = values[platform];
          const error =
            errors.fields[platform] ||
            (isLocallyInvalid(platform, value) ? t(`socials.rules.${platform}`) : undefined);

          return (
            <SocialField
              key={platform}
              platform={platform}
              value={value}
              error={error}
              disabled={!canEdit || saving}
              onChange={(next) => onChange(platform, next)}
            />
          );
        })}
        <Text size="sm" c="dimmed">
          {t("socials.pasteHint")}
        </Text>
      </Stack>
      <SaveBar disabled={!dirty || !canEdit || hasInvalid} saving={saving} />
    </form>
  );
};

export const SocialsSection = () => {
  const { t } = useTranslation("settings");
  return (
    <>
      <SettingsSectionHeader title={t("sections.socials")} description={t("socials.intro")} />
      <WithLoadedSettings>
        {(data, version) => <SocialsForm key={version} data={data} />}
      </WithLoadedSettings>
    </>
  );
};

export default SocialsSection;
