/**
 * Background of the player card: battlegroup art on the sides of the card, see
 * docs/specs/player-card-background.md. Used by the settings page and the player card.
 *
 * The frontend copy of the backend's catalog (`player-settings-types.ts` in coh3-stats-be).
 * Adding an image or a Preset = one entry here plus the same entry there; the backend accepts
 * only the Preset pairs.
 */
import config from "../../config";
import { localizedNames } from "../coh3/coh3-data";
import { raceType } from "../coh3/coh3-types";

/** A stored Background: two CDN paths without the host */
export interface BackgroundPair {
  left: string;
  right: string;
}

/** `null` = off (the default). Only ever what the Player picked, nothing is chosen for them */
export type BackgroundSetting = BackgroundPair | null;

export interface BackgroundPreset extends BackgroundPair {
  /** Stable, used by the UI only, never stored */
  id: string;
  faction: raceType;
}

/**
 * Picking the left and the right image separately is a planned premium feature. The backend
 * rejects anything but a Preset pair for now; the pickers go on the settings page behind this.
 */
export const ALLOW_CUSTOM_BACKGROUND_PAIR = false;

const FACTION_FOLDERS: Record<raceType, string> = {
  german: "german",
  dak: "afrika_corps",
  american: "american",
  british: "british",
};

const battlegroupImage = (faction: raceType, battlegroup: string) =>
  `/export/images/battlegroups/${FACTION_FOLDERS[faction]}/${battlegroup}_large.webp`;

const preset = (
  id: string,
  faction: raceType,
  left: string,
  right: string,
): BackgroundPreset => ({
  id,
  faction,
  left: battlegroupImage(faction, left),
  right: battlegroupImage(faction, right),
});

/** In display order */
export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  preset("german-1", "german", "breakthrough_ger", "terror_ger"),
  preset("german-2", "german", "luftwaffe_ger", "siege_breaker_ger"),
  preset("german-3", "german", "mechanized_ger", "last_stand_ger"),
  preset("german-4", "german", "coastal_ger", "breakthrough_ger"),
  preset("dak-1", "dak", "armored_ak", "dak_battlefield_ak"),
  preset("dak-2", "dak", "elite_forces_ak", "kriegsmarine_ak"),
  preset("dak-3", "dak", "italian_infantry_ak", "panzerjager_kommand_ak"),
  preset("dak-4", "dak", "combined_arms_ak", "armored_ak"),
  preset("american-1", "american", "armored_us", "paratroopers_us"),
  preset("american-2", "american", "special_weapons_us", "spec_ops_us"),
  preset("american-3", "american", "advanced_infantry_us", "italian_partisan_us"),
  preset("american-4", "american", "free_french_us", "armored_us"),
  preset("british-1", "british", "armored_uk", "can_shock_uk"),
  preset("british-2", "british", "air_and_sea_uk", "special_services_uk"),
  preset("british-3", "british", "indian_artillery_uk", "polish_cavalry_uk"),
  preset("british-4", "british", "ausdefense_uk", "armored_uk"),
];

export const getBackgroundImageUrl = (path: string) => `${config.CDN_ASSETS_HOSTING}${path}`;

/** The 384×384 version, for the settings page */
export const getBackgroundThumbnailUrl = (path: string) =>
  getBackgroundImageUrl(path.replace(/_large\.webp$/, "_medium.webp"));

/** The Preset of a stored pair, `undefined` for a pair that matches none (a custom pair) */
export const findBackgroundPreset = ({ left, right }: BackgroundPair) =>
  BACKGROUND_PRESETS.find((item) => item.left === left && item.right === right);

/** `.../german/last_stand_ger_large.webp` → `Last Stand` */
export const getBattlegroupLabel = (path: string) => {
  const name = path
    .split("/")
    .pop()
    ?.replace(/_large\.webp$/, "")
    .replace(/_(ger|ak|us|uk)$/, "");
  return (name || "")
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

/** Accessible name of a Preset, e.g. "Wehrmacht: Breakthrough and Terror" */
export const getBackgroundPresetLabel = (item: BackgroundPreset) =>
  `${localizedNames[item.faction]}: ${getBattlegroupLabel(item.left)} and ${getBattlegroupLabel(
    item.right,
  )}`;

/** The API value, tolerating an old backend / cached response without the field */
export const toBackgroundSetting = (value: unknown): BackgroundSetting => {
  if (
    value &&
    typeof value === "object" &&
    typeof (value as BackgroundPair).left === "string" &&
    typeof (value as BackgroundPair).right === "string"
  ) {
    return { left: (value as BackgroundPair).left, right: (value as BackgroundPair).right };
  }
  return null;
};

export const isSameBackgroundSetting = (a: BackgroundSetting, b: BackgroundSetting) => {
  if (a === null || b === null) return a === b;
  return a.left === b.left && a.right === b.right;
};
