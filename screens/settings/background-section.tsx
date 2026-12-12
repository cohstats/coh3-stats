import React, { useMemo, useState } from "react";
import { Box, Group, Radio, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import FactionIcon from "../../components/faction-icon";
import { localizedNames } from "../../src/coh3/coh3-data";
import { raceType } from "../../src/coh3/coh3-types";
import {
  BACKGROUND_PRESETS,
  BackgroundPair,
  BackgroundSetting,
  findBackgroundPreset,
  getBackgroundImageUrl,
  getBackgroundPresetLabel,
  getBackgroundThumbnailUrl,
  getBattlegroupLabel,
  isSameBackgroundSetting,
  toBackgroundSetting,
} from "../../src/players/player-backgrounds";
import { OwnPlayerSettingsResponse } from "../../src/players/player-settings";
import {
  FormErrors,
  NotIndexedNotice,
  SaveBar,
  SettingsSectionHeader,
  WithLoadedSettings,
} from "./settings-section-parts";
import { useSettingsSave } from "./use-settings-save";
import { useUnsavedChangesGuard } from "./use-unsaved-changes";
import classes from "./background-section.module.css";

const AUTOMATIC = "automatic";
const NONE = "none";
const CUSTOM = "custom";

const FACTIONS: raceType[] = ["german", "dak", "american", "british"];

/** Radio value of a setting: a Preset id, or one of the fixed choices */
const toRadioValue = (setting: BackgroundSetting): string => {
  if (setting === null) return NONE;
  if (setting === "automatic") return AUTOMATIC;
  return findBackgroundPreset(setting)?.id ?? CUSTOM;
};

const fromRadioValue = (
  value: string,
  loaded: BackgroundSetting,
  custom: BackgroundPair | null,
): BackgroundSetting => {
  if (value === NONE) return null;
  if (value === AUTOMATIC) return "automatic";
  if (value === CUSTOM) return custom ?? loaded;
  const preset = BACKGROUND_PRESETS.find((item) => item.id === value);
  return preset ? { left: preset.left, right: preset.right } : loaded;
};

/** A stored pair that isn't one of the Presets */
const toCustomPair = (setting: BackgroundSetting): BackgroundPair | null =>
  setting && setting !== "automatic" && !findBackgroundPreset(setting) ? setting : null;

const Thumbnails = ({ pair }: { pair: BackgroundPair }) => (
  <Group gap={4} wrap="nowrap" className={classes.thumbnails} aria-hidden>
    {[pair.left, pair.right].map((path, index) => (
      <Box
        key={index}
        className={classes.thumbnail}
        style={{ backgroundImage: `url(${getBackgroundThumbnailUrl(path)})` }}
      />
    ))}
  </Group>
);

const TextCard = ({
  value,
  label,
  description,
  disabled,
}: {
  value: string;
  label: string;
  description: string;
  disabled: boolean;
}) => (
  <Radio.Card
    value={value}
    disabled={disabled}
    className={classes.card}
    data-testid={`background-option-${value}`}
  >
    <Group wrap="nowrap" align="flex-start" gap="sm">
      <Radio.Indicator disabled={disabled} />
      <div>
        <Text fw={600} size="sm">
          {label}
        </Text>
        <Text size="sm" c="dimmed">
          {description}
        </Text>
      </div>
    </Group>
  </Radio.Card>
);

const PairCard = ({
  value,
  pair,
  label,
  disabled,
}: {
  value: string;
  pair: BackgroundPair;
  label: string;
  disabled: boolean;
}) => (
  <Radio.Card
    value={value}
    disabled={disabled}
    aria-label={label}
    title={label}
    className={classes.card}
    data-testid={`background-option-${value}`}
  >
    <Group wrap="nowrap" gap="sm">
      <Radio.Indicator disabled={disabled} />
      <Thumbnails pair={pair} />
    </Group>
  </Radio.Card>
);

/** The chosen pair with the same fades as on the player card */
const Preview = ({ setting }: { setting: BackgroundSetting }) => {
  const { t } = useTranslation("settings");
  if (setting === null) return null;

  return (
    <Stack gap={4} mt="lg" data-testid="background-preview">
      <Text size="sm" fw={600}>
        {t("background.preview")}
      </Text>
      {setting === "automatic" ? (
        <Text size="sm" c="dimmed">
          {t("background.previewAutomatic")}
        </Text>
      ) : (
        <div className={classes.preview} aria-hidden>
          <div
            className={`${classes.previewSide} ${classes.previewLeft}`}
            style={{ backgroundImage: `url(${getBackgroundImageUrl(setting.left)})` }}
          />
          <div
            className={`${classes.previewSide} ${classes.previewRight}`}
            style={{ backgroundImage: `url(${getBackgroundImageUrl(setting.right)})` }}
          />
        </div>
      )}
    </Stack>
  );
};

const BackgroundForm = ({ data }: { data: OwnPlayerSettingsResponse | null }) => {
  const { t } = useTranslation("settings");
  const canEdit = !!data?.canEdit;
  const loaded = useMemo(() => toBackgroundSetting(data?.settings.background), [data]);
  // Only an explicit pick is kept; otherwise the selection follows the accepted settings,
  // which can change under a mounted form when an earlier save finishes
  const [edit, setEdit] = useState<string | null>(null);
  const selected = edit ?? toRadioValue(loaded);
  // The custom pair stays a choice after the settings move away from it
  const loadedCustom = toCustomPair(loaded);
  const [knownCustom, setKnownCustom] = useState<BackgroundPair | null>(loadedCustom);
  if (loadedCustom && !isSameBackgroundSetting(loadedCustom, knownCustom)) {
    setKnownCustom(loadedCustom);
  }
  const customPair = loadedCustom ?? knownCustom;
  const { save, saving, errors, setErrors } = useSettingsSave();

  const current = fromRadioValue(selected, loaded, customPair);
  const dirty = !isSameBackgroundSetting(loaded, current);
  const disabled = !canEdit || saving;
  useUnsavedChangesGuard(dirty, t("form.unsavedChanges"));

  const onChange = (value: string) => {
    setEdit(value);
    if (errors.fields.background) setErrors({ ...errors, fields: {} });
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!dirty || !canEdit || saving) return;
    save({ background: current });
  };

  const formErrors = errors.fields.background
    ? [...errors.form, errors.fields.background]
    : errors.form;

  return (
    <form onSubmit={onSubmit} noValidate data-testid="background-form">
      <Stack gap="md">
        {!canEdit && <NotIndexedNotice />}
        <FormErrors errors={formErrors} />
        <Radio.Group value={selected} onChange={onChange} label={t("background.label")}>
          <Stack gap="lg" mt="xs">
            <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }} spacing="sm">
              <TextCard
                value={NONE}
                label={t("background.none.label")}
                description={t("background.none.description")}
                disabled={disabled}
              />
              <TextCard
                value={AUTOMATIC}
                label={t("background.automatic.label")}
                description={t("background.automatic.description")}
                disabled={disabled}
              />
              {customPair && (
                <PairCard
                  value={CUSTOM}
                  pair={customPair}
                  label={`${t("background.custom.label")}: ${getBattlegroupLabel(
                    customPair.left,
                  )} and ${getBattlegroupLabel(customPair.right)}`}
                  disabled={disabled}
                />
              )}
            </SimpleGrid>
            {FACTIONS.map((faction) => (
              <Stack gap="xs" key={faction} data-testid={`background-faction-${faction}`}>
                <Group gap="xs">
                  <FactionIcon name={faction} width={24} />
                  <Title order={2} size="h5">
                    {localizedNames[faction]}
                  </Title>
                </Group>
                <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
                  {BACKGROUND_PRESETS.filter((item) => item.faction === faction).map((item) => (
                    <PairCard
                      key={item.id}
                      value={item.id}
                      pair={item}
                      label={getBackgroundPresetLabel(item)}
                      disabled={disabled}
                    />
                  ))}
                </SimpleGrid>
              </Stack>
            ))}
          </Stack>
        </Radio.Group>
        <Preview setting={current} />
      </Stack>
      <SaveBar disabled={!dirty || !canEdit} saving={saving} />
    </form>
  );
};

export const BackgroundSection = () => {
  const { t } = useTranslation("settings");
  return (
    <>
      <SettingsSectionHeader
        title={t("sections.background")}
        description={t("background.intro")}
      />
      <WithLoadedSettings>
        {(data, version) => <BackgroundForm key={version} data={data} />}
      </WithLoadedSettings>
    </>
  );
};

export default BackgroundSection;
