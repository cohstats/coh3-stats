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
  /** Runs a save after the pending ones of every section have answered */
  queueSave: <T>(task: () => Promise<T>) => Promise<T>;
  /**
   * Replaces the loaded settings with what the server stored (after a save). By default the
   * forms are reset to it; `resetForms: false` keeps the drafts of the forms on screen (a save
   * that finished after its section was left).
   */
  setSettings: (
    data: OwnPlayerSettingsResponse | null,
    options?: { resetForms?: boolean },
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
