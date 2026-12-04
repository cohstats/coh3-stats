import { useEffect, useRef, useState } from "react";
import { useTranslation } from "next-i18next/pages";
import { notifications } from "@mantine/notifications";
import { AuthRequiredError } from "../../src/auth/auth-store";
import { patchOwnPlayerSettings } from "../../src/apis/player-settings-api";
import {
  MappedSettingsErrors,
  PlayerSettingsUpdate,
  mapSettingsErrors,
} from "../../src/players/player-settings";
import { useSettingsContext } from "./settings-context";

export const NO_ERRORS: MappedSettingsErrors = { fields: {}, form: [] };

/**
 * PATCHes a settings update. On success the server's answer replaces the loaded settings (the
 * form is reset to it) and a notification is shown; a `404` marks the Player as not indexed;
 * `400` details are mapped to the fields.
 */
export const useSettingsSave = () => {
  const { t } = useTranslation("settings");
  const { beginSave, setSettings } = useSettingsContext();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<MappedSettingsErrors>(NO_ERRORS);

  // A save can finish after the user moved to another section: the stored data is still taken
  // over, but the form now on screen keeps its draft
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const save = async (update: PlayerSettingsUpdate) => {
    setSaving(true);
    setErrors(NO_ERRORS);
    const saveId = beginSave();

    try {
      const result = await patchOwnPlayerSettings(update);

      if (result.kind === "ok") {
        setSettings(result.data, { resetForms: mounted.current, saveId });
        notifications.show({
          color: "green",
          title: t("form.savedTitle"),
          message: t("form.savedMessage"),
        });
      } else if (result.kind === "notFound") {
        setSettings(null, { resetForms: mounted.current, saveId });
      } else if (result.kind === "invalid") {
        setErrors(mapSettingsErrors(result.details, result.error));
      } else {
        setErrors({ fields: {}, form: [t("form.saveFailed")] });
      }
    } catch (error) {
      // AuthRequiredError: the Session ended, the guard sends the user to the login
      if (!(error instanceof AuthRequiredError)) {
        setErrors({ fields: {}, form: [t("form.saveFailed")] });
      }
    } finally {
      setSaving(false);
    }
  };

  return { save, saving, errors, setErrors };
};
