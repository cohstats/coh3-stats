import React from "react";
import { Alert, Button, Group, Skeleton, Stack, Text, Title } from "@mantine/core";
import { IconAlertCircle, IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import { OwnPlayerSettingsResponse } from "../../src/players/player-settings";
import { useSettingsContext } from "./settings-context";

export const SettingsSectionHeader = ({
  title,
  description,
}: {
  title: string;
  description?: string;
}) => (
  <Stack gap={4} mb="lg">
    <Title order={1} size="h2">
      {title}
    </Title>
    {description && <Text c="dimmed">{description}</Text>}
  </Stack>
);

export const NotIndexedNotice = () => {
  const { t } = useTranslation("settings");
  return (
    <Alert
      color="yellow"
      icon={<IconInfoCircle size={18} />}
      title={t("notIndexed.title")}
      data-testid="settings-not-indexed"
    >
      {t("notIndexed.message")}
    </Alert>
  );
};

export const FormErrors = ({ errors }: { errors: string[] }) => {
  const { t } = useTranslation("settings");
  if (errors.length === 0) return null;
  return (
    <Alert
      color="red"
      icon={<IconAlertCircle size={18} />}
      title={t("form.errorTitle")}
      data-testid="settings-form-errors"
    >
      <Stack gap={2}>
        {errors.map((error) => (
          <Text size="sm" key={error}>
            {error}
          </Text>
        ))}
      </Stack>
    </Alert>
  );
};

export const SaveBar = ({ disabled, saving }: { disabled: boolean; saving: boolean }) => {
  const { t } = useTranslation("settings");
  return (
    <Stack gap="xs" mt="lg">
      <Group>
        <Button type="submit" disabled={disabled} loading={saving} data-testid="settings-save">
          {t("form.save")}
        </Button>
      </Group>
      <Text size="sm" c="dimmed">
        {t("form.publicDelay")}
      </Text>
    </Stack>
  );
};

/**
 * Renders `children` with the loaded settings: a skeleton while they load, an error with a retry
 * button when loading failed. `data` is `null` (and `canEdit` false) for a Player that is not
 * indexed yet.
 */
export const WithLoadedSettings = ({
  children,
}: {
  children: (data: OwnPlayerSettingsResponse | null, version: number) => React.ReactNode;
}) => {
  const { t } = useTranslation("settings");
  const { settings, reload } = useSettingsContext();

  if (settings.status === "loading") {
    return (
      <Stack gap="md" data-testid="settings-form-loading" aria-busy="true">
        <Skeleton height={40} />
        <Skeleton height={40} />
        <Skeleton height={40} />
      </Stack>
    );
  }

  if (settings.status === "error") {
    return (
      <Alert
        color="red"
        icon={<IconAlertCircle size={18} />}
        title={t("load.failedTitle")}
        data-testid="settings-load-error"
      >
        <Stack gap="sm" align="flex-start">
          <Text size="sm">{t("load.failedMessage")}</Text>
          <Button size="xs" variant="light" onClick={reload}>
            {t("load.retry")}
          </Button>
        </Stack>
      </Alert>
    );
  }

  return <>{children(settings.data, settings.version)}</>;
};
