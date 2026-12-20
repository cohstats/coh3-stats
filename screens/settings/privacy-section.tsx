import React, { useMemo, useState } from "react";
import { Alert, Card, Stack, Switch, Text, Title } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import {
  OwnPlayerSettingsResponse,
  EditablePrivacyKey,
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

/** The privacy switches in the order and groups they are shown in */
const PRIVACY_GROUPS: Array<{ key: "playerCard" | "matches"; keys: EditablePrivacyKey[] }> = [
  {
    key: "playerCard",
    keys: ["detailedStats", "teamStandings", "activity", "nemesis"],
  },
  { key: "matches", keys: ["customMatches"] },
];

/** Switches with an extra note under them, `privacy.keys.<key>.note` */
const PRIVACY_KEY_NOTES: EditablePrivacyKey[] = ["customMatches"];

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

  const onToggle = (key: EditablePrivacyKey, show: boolean) => {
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
        {PRIVACY_GROUPS.map((group) => (
          <Card
            withBorder
            padding="lg"
            key={group.key}
            data-testid={`privacy-group-${group.key}`}
          >
            <Title order={2} size="h4" mb="md">
              {t(`privacy.groups.${group.key}`)}
            </Title>
            <Stack gap="lg">
              {group.keys.map((key) => (
                <Stack gap={6} key={key}>
                  <Switch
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
                  {PRIVACY_KEY_NOTES.includes(key) && (
                    <Alert
                      variant="light"
                      color="blue"
                      icon={<IconInfoCircle size={18} />}
                      data-testid={`privacy-key-note-${key}`}
                    >
                      {t(`privacy.keys.${key}.note`)}
                    </Alert>
                  )}
                </Stack>
              ))}
            </Stack>
          </Card>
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
