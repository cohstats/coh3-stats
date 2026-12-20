import config from "../../config";
import { fetchLocstring } from "./locstring";
import {
  loadHistoricalDisplayLocale,
  resolvePatchLocstringLocale,
} from "../explorer/patch-locstring";
import { getWeaponStats } from "./mappingWeapon";
import { getEbpsStats } from "./mappingEbps";
import { getSbpsStats } from "./mappingSbps";
import { getDpsUpgrades } from "./mappingUpgrades";
import { getAbilitiesStats } from "./mappingAbilities";
import { isMissingMappingFile } from "./mappingFileErrors";
import { getFormationData } from "./mappingFormations";
import { mapCustomizableUnit } from "./dpsCommon";
import { normalizeDpsPatch } from "./dpsData";
import { createPatchCache } from "./patch-cache";
import type { DpsData, DpsUnitOption } from "./dpsData";

/** Only the server prepares picker metadata; full calculator units stay on demand. */
export const buildDpsUnitOptions = (data: Omit<DpsData, "unitOptions">): DpsUnitOption[] =>
  data.sbpsData.map((squad) => {
    const unit = mapCustomizableUnit(
      squad,
      data.ebpsData,
      data.weaponData,
      data.upgradesData,
      data.abilitiesData,
    );
    return {
      id: unit.id,
      path: unit.path,
      label: unit.label,
      value: unit.value,
      screen_name: unit.screen_name,
      description: unit.description,
      image: unit.image,
      type_icon: unit.type_icon,
      icon_name: unit.icon_name,
      unit_type: unit.unit_type,
      faction: unit.faction,
      hasWeapons: unit.weapon_member.length > 0,
      infantryTarget:
        unit.unit_type === "infantry" ||
        (unit.unit_type === "team_weapons" &&
          squad.loadout.some(({ type }) => /(?:^|[\\/])infantry[\\/]/.test(type))),
    };
  });

type DpsMappings = Omit<DpsData, "formationData" | "unitOptions">;
// The latest patch stays in memory, older ones are evicted (see patch-cache) and rebuilt from disk.
const mappingRequests = createPatchCache<Promise<DpsMappings>>();
const requests = createPatchCache<Promise<DpsData>>();
// An uncached old patch can be large. Avoid mapping several such patches concurrently.
let pending: Promise<unknown> = Promise.resolve();

/**
 * Runs historical patch work one task at a time. Besides limiting peak memory, this guarantees that
 * the archived display strings registered by `loadHistoricalDisplayLocale` are not evicted from the
 * locstring cache by another patch while the task is still mapping with them.
 * Never call it (or anything queued through it) from inside another queued task - it would deadlock.
 */
export const runHistoricalPatchTask = <T>(task: () => Promise<T>): Promise<T> => {
  const request = pending.then(task);
  pending = request.catch(() => undefined);
  return request;
};

export const getDpsMappings = (patch = "latest", locale = "en"): Promise<DpsMappings> => {
  const version = normalizeDpsPatch(patch);
  const dataLocale = resolvePatchLocstringLocale(locale);
  const key = `${version}-${dataLocale}`;
  let request = mappingRequests.get(version, key);
  if (!request) {
    request = runHistoricalPatchTask(async () => {
      const current = version === config.latestPatch;
      const displayLocale = current
        ? dataLocale
        : await loadHistoricalDisplayLocale(version, dataLocale);
      if (current) await fetchLocstring(displayLocale);
      const loads = [
        getWeaponStats(version, displayLocale),
        getEbpsStats(version, displayLocale),
        getSbpsStats(version, displayLocale, { requireCompleteMetadata: true }),
        getDpsUpgrades(version, displayLocale),
        getAbilitiesStats(version, displayLocale).catch((error) => {
          if (!current && isMissingMappingFile(error)) return [];
          throw error;
        }),
      ] as const;
      // When one mapper fails, Promise.all would reject and release the queue while the others still
      // map with this patch's display strings. Another patch could evict them and leave blank names.
      await Promise.allSettled(loads);
      const [weaponData, ebpsData, sbpsData, upgradesData, abilitiesData] =
        await Promise.all(loads);
      return { patch: version, weaponData, ebpsData, sbpsData, upgradesData, abilitiesData };
    });
    mappingRequests.set(version, key, request);
    request.catch(() => mappingRequests.delete(version, key));
  }
  return request;
};

export const getDpsData = (patch = "latest"): Promise<DpsData> => {
  const key = normalizeDpsPatch(patch);
  let request = requests.get(key);
  if (!request) {
    request = getDpsMappings(key).then(async (mappings) => {
      const data = { ...mappings, formationData: await getFormationData(key) };
      return { ...data, unitOptions: buildDpsUnitOptions(data) };
    });
    requests.set(key, key, request);
    request.catch(() => requests.delete(key));
  }
  return request;
};
