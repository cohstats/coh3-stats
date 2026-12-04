import React, { useMemo, useState } from "react";
import { Stack, Switch, Text } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import {
  OwnPlayerSettingsResponse,
  PRIVACY_KEYS,
  PrivacyKey,
  PrivacyShowValues,
  buildPrivacyUpdate,
  privateToShow,
} from "../../src/players/player-settings";
import {
  FormErrors,
  NotIndexedNotice,
  SaveBar,
  SettingsSectionHeader,
  WithLoadedSettings,
} from "./settings-section-parts";
import { useSettingsSave } from "./use-settings-save";
import { useUnsavedChangesGuard } from "./use-unsaved-changes";

const PrivacyForm = ({ data }: { data: OwnPlayerSettingsResponse | null }) => {
  const { t } = useTranslation("settings");
  const canEdit = !!data?.canEdit;
  const loaded = useMemo(() => privateToShow(data?.settings.private), [data]);
  // Only the edited switches are kept: the others follow the saved settings, also when a save
  // finishes while this form is on screen
  const [edits, setEdits] = useState<Partial<PrivacyShowValues>>({});
  const values = useMemo<PrivacyShowValues>(() => ({ ...loaded, ...edits }), [loaded, edits]);
  const { save, saving, errors, setErrors } = useSettingsSave();

  const update = buildPrivacyUpdate(loaded, values);
  const dirty = Object.keys(update).length > 0;
  useUnsavedChangesGuard(dirty, t("form.unsavedChanges"));

  const onToggle = (key: PrivacyKey, show: boolean) => {
    setEdits((previous) => ({ ...previous, [key]: show }));
    if (errors.fields[key]) {
      const fields = { ...errors.fields };
      delete fields[key];
      setErrors({ ...errors, fields });
    }
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!dirty || !canEdit || saving) return;
    save(update);
  };

  return (
    <form onSubmit={onSubmit} noValidate data-testid="privacy-form">
      <Stack gap="lg">
        {!canEdit && <NotIndexedNotice />}
        <FormErrors errors={errors.form} />
        {PRIVACY_KEYS.map((key) => (
          <Switch
            key={key}
            label={t(`privacy.keys.${key}.label`)}
            description={t(`privacy.keys.${key}.description`)}
            checked={values[key]}
            onChange={(event) => onToggle(key, event.currentTarget.checked)}
            disabled={!canEdit || saving}
            error={errors.fields[key]}
            size="md"
            onLabel={t("privacy.switchOn")}
            offLabel={t("privacy.switchOff")}
            data-testid={`privacy-switch-${key}`}
          />
        ))}
        <Text size="sm" c="dimmed" fs="italic" data-testid="privacy-note">
          {t("privacy.note")}
        </Text>
      </Stack>
      <SaveBar disabled={!dirty || !canEdit} saving={saving} />
    </form>
  );
};

export const PrivacySection = () => {
  const { t } = useTranslation("settings");
  return (
    <>
      <SettingsSectionHeader title={t("sections.privacy")} description={t("privacy.intro")} />
      <WithLoadedSettings>
        {(data, version) => <PrivacyForm key={version} data={data} />}
      </WithLoadedSettings>
    </>
  );
};

export default PrivacySection;
