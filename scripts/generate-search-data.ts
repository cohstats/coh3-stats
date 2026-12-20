import { getMappings } from "../src/unitStats/mappings";
import { getMpMaps } from "../src/explorer/maps/mp-maps";
import { getMpMapMode } from "../src/explorer/maps/mp-maps-helpers";
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

const generateUnitsSearchData = async () => {
  const { sbpsData } = await getMappings();

  const allUnits = []

  // We want to generate just british africa units
  const factions = ["american", "british_africa", "german", "dak", "afrika_korps"];

  for (const faction of factions) {
    const units = sbpsData.filter((squad: any) => squad.faction.includes(faction));
    for(const unit of units){
      allUnits.push({
        id: unit.id,
        icon: unit.ui.iconName,
        name: unit.ui.screenName,
        faction: faction === "afrika_korps" ? "dak" : faction === "british_africa" ? "british" : faction,
        symbol: unit.ui.symbolIconName
      })
    }

  }

  return allUnits;
}

const generateMapsSearchData = async () => {
  const mpMapsData = await getMpMaps({ includePoints: false });

  // Don't ship an empty map search because the data file was missing.
  if (!mpMapsData || Object.keys(mpMapsData.maps).length === 0) {
    throw new Error("No mp-maps data for the latest patch, can't generate the maps search data.");
  }

  // Only the fields the search page actually renders/filters on - the full map has a lot more
  // (mapSize, resources, author, ...) that would just bloat the file we ship to the client.
  return Object.values(mpMapsData.maps).map((map) => ({
    id: map.id,
    name: map.name,
    mode: getMpMapMode(map),
    maxPlayers: map.maxPlayers,
    isCommunity: map.isCommunity,
  }));
}

const unitsSearchDataPath = join(__dirname, '../screens/search/units-search-data.json');
const mapsSearchDataPath = join(__dirname, '../screens/search/maps-search-data.json');

const generateSearchData = async () => {
  const [units, maps] = await Promise.all([
    generateUnitsSearchData(),
    generateMapsSearchData(),
  ]);

  if (units.length === 0) {
    throw new Error("No units found, can't generate the units search data.");
  }

  writeFileSync(unitsSearchDataPath, JSON.stringify(units, null, 2), 'utf8');
  console.log(`Search data saved to ${unitsSearchDataPath}`);

  writeFileSync(mapsSearchDataPath, JSON.stringify(maps, null, 2), 'utf8');
  console.log(`Search data saved to ${mapsSearchDataPath}`);
}

// With --keep-existing (used by yarn dev) a failed generation is not fatal when the files
// from an earlier run exist, so dev still starts when the data source is unreachable.
// Builds run without it and fail, so we never ship stale or empty search data.
const keepExisting = process.argv.includes('--keep-existing');

// Only a non-empty JSON array from an earlier run is good enough to keep.
const isUsableSnapshot = (path: string) => {
  if (!existsSync(path)) return false;
  try {
    const data = JSON.parse(readFileSync(path, 'utf8'));
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
};

generateSearchData().catch((error) => {
  if (keepExisting && isUsableSnapshot(unitsSearchDataPath) && isUsableSnapshot(mapsSearchDataPath)) {
    console.warn('Search data generation failed, keeping the existing files.', error);
    return;
  }
  console.error('Search data generation failed.', error);
  process.exit(1);
});

export default generateSearchData
