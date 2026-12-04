import { createContext, useContext } from "react";
import { AuthUser } from "../../src/auth/auth-store";
import { OwnPlayerSettingsResponse } from "../../src/players/player-settings";

/**
 * `ready` with `data: null` means the Player is not indexed yet (`404 PLAYER_NOT_FOUND`), the
 * forms treat it like `canEdit: false`.
 */
export type SettingsLoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: OwnPlayerSettingsResponse | null; version: number };

export interface SettingsContextValue {
  user: AuthUser;
  /** `null` while loading or when it can't be loaded */
  alias: string | null;
  settings: SettingsLoadState;
  /** Loads the settings again (after an error) */
  reload: () => void;
  /** Numbers a save when it starts, pass the number to `setSettings` with its response */
  beginSave: () => number;
  /**
   * Replaces the loaded settings with what the server stored (after a save). By default the
   * forms are reset to it; `resetForms: false` keeps the drafts of the forms on screen (a save
   * that finished after its section was left). A `saveId` older than the last applied one is
   * ignored, so a slow response can't replace a newer save's settings.
   */
  setSettings: (
    data: OwnPlayerSettingsResponse | null,
    options?: { resetForms?: boolean; saveId?: number },
  ) => void;
  /** Logs out and goes to the homepage */
  logout: () => Promise<void>;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);

export const useSettingsContext = (): SettingsContextValue => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettingsContext must be used inside <SettingsLayout>");
  }
  return context;
};
