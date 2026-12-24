import packageJson from "./package.json";
import { isBrowserEnv } from "./src/utils";
const { repository } = packageJson;

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
  databaseURL: string;
  storageBucket: string;
}

const getFirebaseConfig = (): FirebaseConfig =>
  JSON.parse(process.env.NEXT_PUBLIC_APP_FIREBASE_CONFIG || "{}");

const isDevEnv = (): boolean => {
  // Browser env
  if (isBrowserEnv()) {
    return window.location.hostname !== "coh3stats.com";
  }
  // Server env
  return process.env.EDGIO_ENVIRONMENT_NAME !== "prod";
};

const getEdgioEnvName = (): string | null => {
  return process.env.EDGIO_ENVIRONMENT_NAME || null;
};

// Server-only secret, available only on the server (not prefixed with NEXT_PUBLIC_)
const getLadderTournamentApiToken = (): string | null => {
  return process.env.LADDER_TOURNAMENT_API_TOKEN || null;
};

// Server-only secret, available only on the server (not prefixed with NEXT_PUBLIC_)
const getIroncladTournamentApiToken = (): string | null => {
  return process.env.IRONCLAD_TOURNAMENT_API_TOKEN || null;
};

// This controls the default patch selector in the stats page // this needs to be key statsPatchSelector object
const defaultStatsPatchSelector = "3.0.7";

// This controls the patch selector in the stats page
const statsPatchSelector: Record<
  string,
  {
    from: string;
    to: string;
    value: string;
    label: string;
    group: string;
  }
> = {
  "3.0.7": {
    from: "2026-11-25",
    to: "now",
    value: "3.0.7",
    label: "3.0.3 - 3.0.7",
    group: "3.x",
  },
  "3.0.2": {
    from: "2026-11-05",
    to: "2026-11-24",
    value: "3.0.2",
    label: "3.0.0 - 3.0.2",
    group: "3.x",
  },
  "2.5.6": {
    from: "2026-07-29",
    to: "2026-11-04",
    value: "2.5.6",
    label: "2.5.0 - 2.5.6",
    group: "2.5.x",
  },
  "2.4.2": {
    from: "2026-05-14",
    to: "2026-07-28",
    value: "2.4.2",
    label: "2.4.0 - 2.4.2",
    group: "Dare & Destroy",
  },
  "2.3.1": {
    from: "2026-04-01",
    to: "2026-05-13",
    value: "2.3.1",
    label: "2.3.0 - 2.3.1",
    group: "Topaz Rhino",
  },
  "2.2.5": {
    from: "2026-01-29",
    to: "2026-03-31",
    value: "2.2.5",
    label: "2.2.5",
    group: "Scarlet Bison",
  },
  "2.2.3": {
    from: "2025-12-09",
    to: "2026-01-28",
    value: "2.2.3",
    label: "2.2.2 - 2.2.3",
    group: "Scarlet Bison",
  },
  "2.2.1": {
    from: "2025-11-27",
    to: "2025-12-09",
    value: "2.2.1",
    label: "2.2.0 - 2.2.1",
    group: "Scarlet Bison",
  },
  "2.1.7": {
    from: "2025-09-11",
    to: "2025-11-27",
    value: "2.1.7",
    label: "2.1.5 - 2.1.7",
    group: "Opal Scorpion",
  },
  "2.1.4": {
    from: "2025-07-16",
    to: "2025-09-11",
    value: "2.1.4",
    label: "2.1.2 - 2.1.4",
    group: "Opal Scorpion",
  },
  "2.1.1": {
    from: "2025-06-25",
    to: "2025-07-16",
    value: "2.1.1",
    label: "2.1.0 - 2.1.1",
    group: "Opal Scorpion",
  },
  "2.0.5": {
    from: "2025-04-30",
    to: "2025-06-24",
    value: "2.0.5",
    label: "2.0.5",
    group: "2nd Anniversary",
  },
  "2.0.3": {
    from: "2025-02-25",
    to: "2025-04-29",
    value: "2.0.3",
    label: "2.0.0 - 2.0.3",
    group: "2nd Anniversary",
  },
  "1.9.4": {
    from: "2024-11-26",
    to: "2025-02-24",
    value: "1.9.4",
    label: "1.9.0 - 1.9.4",
    group: "Orchid Spider",
  },
  "1.8.2": {
    from: "2024-09-26",
    to: "2024-11-25",
    value: "1.8.2",
    label: "1.8.1 - 1.8.2",
    group: "Patch 1.8.x",
  },
  "1.8.0": {
    from: "2024-09-17",
    to: "2024-09-25",
    value: "1.8.0",
    label: "1.8.0",
    group: "Patch 1.8.x",
  },
  "1.7.3": {
    from: "2024-07-16",
    to: "2024-09-16",
    value: "1.7.3",
    label: "1.7.0 - 1.7.3",
    group: "Onyx Shark",
  },
  "1.6.10": {
    from: "2024-05-02",
    to: "2024-07-15",
    value: "1.6.10",
    label: "1.6.5 - 1.6.10",
    group: "Coral Viper",
  },
  "1.6.1": {
    from: "2024-04-11",
    to: "2024-05-01",
    value: "1.6.1",
    label: "1.6.1",
    group: "Coral Viper",
  },
  "1.6.0": {
    from: "2024-04-02",
    to: "2024-04-10",
    value: "1.6.0",
    label: "1.6.0",
    group: "Coral Viper",
  },
  "1.5.3": {
    from: "2024-02-27",
    to: "2024-04-01",
    value: "1.5.3",
    label: "1.5.0 -  1.5.3",
    group: "Year 1 Anniversary",
  },
  "1.4.3": {
    from: "2023-12-12",
    to: "2024-02-26",
    value: "1.4.3",
    label: "1.4.2 - 1.4.3",
    group: "Steel Shepherd",
  },
  "1.4.1": {
    from: "2023-12-05",
    to: "2023-12-11",
    value: "1.4.1",
    label: "1.4.0 - 1.4.1",
    group: "Steel Shepherd",
  },
  "1.3.x": {
    from: "2023-10-05",
    to: "2023-12-04",
    value: "1.3.x",
    label: "1.3.x",
    group: "Umber Wasp",
  },
  "1.3.1": {
    from: "2023-10-31",
    to: "2023-12-04",
    value: "1.3.1",
    label: "1.3.1",
    group: "Umber Wasp",
  },
  "1.3.0": {
    from: "2023-10-05",
    to: "2023-10-30",
    value: "1.3.0",
    label: "1.3.0",
    group: "Umber Wasp",
  },
  "1.2.x": {
    from: "2023-07-25",
    to: "2023-10-04",
    value: "1.2.x",
    label: "1.2.x",
    group: "Emerald Bear",
  },
  "1.2.3": {
    from: "2023-08-24",
    to: "2023-10-04",
    value: "1.2.3",
    label: "1.2.3 - 1.2.5",
    group: "Emerald Bear",
  },
  "1.2.2": {
    from: "2023-08-03",
    to: "2023-08-24",
    value: "1.2.2",
    label: "1.2.1 - 1.2.2",
    group: "Emerald Bear",
  },
  "1.2.0": {
    from: "2023-07-25",
    to: "2023-08-03",
    value: "1.2.0",
    label: "1.2.0 - 1.2.1",
    group: "Emerald Bear",
  },
  "1.1.5": {
    from: "2023-06-06",
    to: "2023-07-25",
    value: "1.1.5",
    label: "1.1.5 - 1.1.6",
    group: "Brass Leopard",
  },
};

// Latest patch needs to be a key to patches object
const latestPatch = "3.0.7";

// Get patchTimeSeconds here https://www.unixtimestamp.com/
const patches: Record<string, { dataTag: string; dataTime: string; patchTimeSeconds?: number }> =
  {
    "3.0.7": {
      dataTag: "v3.0.7-1",
      dataTime: "16/Dec/2026",
    },
    "3.0.5": {
      dataTag: "v3.0.5-1",
      dataTime: "03/Dec/2026",
    },
    "3.0.3": {
      dataTag: "v3.0.3-2",
      dataTime: "26/Nov/2026",
    },
    "3.0.2": {
      dataTag: "v3.0.2-1",
      dataTime: "18/Nov/2026",
    },
    "3.0.1": {
      dataTag: "v3.0.1-2",
      dataTime: "16/Nov/2026",
    },
    "3.0.0": {
      dataTag: "v3.0.0-3",
      dataTime: "06/Nov/2026",
    },
    "2.5.6": {
      dataTag: "v2.5.3-3", // 2.5.6 has no data changes from 2.5.3
      dataTime: "31/July/2026",
    },
    "2.4.2": {
      dataTag: "v2.4.2-4",
      dataTime: "27/May/2026",
    },
    "2.4.1": {
      dataTag: "v2.4.1-1",
      dataTime: "22/May/2026",
    },
    "2.4.0": {
      dataTag: "v2.4.0-1",
      dataTime: "14/May/2026",
    },
    "2.3.1": {
      dataTag: "v2.3.1-1",
      dataTime: "01/Apr/2026",
    },
    "2.3.0": {
      dataTag: "v2.3.0-1",
      dataTime: "01/Apr/2026",
    },
    "2.2.5": {
      dataTag: "v2.2.5-1",
      dataTime: "29/Jan/2026",
    },
    "2.2.3": {
      dataTag: "v2.2.3-1",
      dataTime: "16/Dec/2025",
    },
    "2.2.2": {
      dataTag: "v2.2.2-1",
      dataTime: "09/Dec/2025",
    },
    "2.2.1": {
      dataTag: "v2.2.1-1",
      dataTime: "02/Dec/2025",
    },
    "2.2.0": {
      dataTag: "v2.2.0-1",
      dataTime: "27/Nov/2025",
    },
    "2.1.7": {
      dataTag: "v2.1.5-1", // There is no change in data
      dataTime: "13/Nov/2025",
    },
    "2.1.5": {
      dataTag: "v2.1.5-1",
      dataTime: "11/Sep/2025",
    },
    "2.1.4": {
      dataTag: "v2.1.4-1",
      dataTime: "31/July/2025",
    },
    "2.1.3": {
      dataTag: "v2.1.2-1", // There is no change in data
      dataTime: "21/July/2025",
    },
    "2.1.2": {
      dataTag: "v2.1.2-1",
      dataTime: "16/July/2025",
    },
    "2.1.1": {
      dataTag: "v2.1.1-1",
      dataTime: "27/June/2025",
    },
    "2.1.0": {
      dataTag: "v2.1.0-1",
      dataTime: "25/June/2025",
    },
    "2.0.5": {
      dataTag: "v2.0.5-2",
      dataTime: "29/April/2025",
    },
    "2.0.3": {
      dataTag: "v2.0.3-3",
      dataTime: "13/March/2025",
    },
    "2.0.2": {
      dataTag: "v2.0.2-1",
      dataTime: "04/March/2025",
    },
    "2.0.1": {
      dataTag: "v2.0.1-1",
      dataTime: "26/Feb/2025",
    },
    "2.0.0": {
      dataTag: "v2.0.0-1",
      dataTime: "25/Feb/2025",
    },
    "1.9.4": {
      dataTag: "v1.9.4-1",
      dataTime: "13/Dec/2024",
    },
    "1.9.3": {
      dataTag: "v1.9.2-1",
      dataTime: "28/Nov/2024",
    },
    "1.9.1": {
      dataTag: "v1.9.1-1",
      dataTime: "27/Nov/2024",
    },
    "1.9.0": {
      dataTag: "v1.9.0-1",
      dataTime: "26/Nov/2024",
    },
    "1.8.2": {
      dataTag: "v1.8.2-1",
      dataTime: "17/Oct/2024",
    },
    "1.8.1": {
      dataTag: "v1.8.1-1",
      dataTime: "25/Sep/2024",
    },
    "1.8.0": {
      dataTag: "v1.8.0-1",
      dataTime: "17/Sep/2024",
    },
    "1.7.3": {
      dataTag: "v1.7.2-1",
      dataTime: "20/August/2024",
    },
    "1.7.2": {
      dataTag: "v1.7.2-1",
      dataTime: "31/July/2024",
    },
    "1.7.0": {
      dataTag: "v1.7.0-1",
      dataTime: "16/July/2024",
    },
    "1.6.10": {
      dataTag: "v1.6.6-1", // This is the tag of the data repo
      dataTime: "03/May/2024", // The date when was the data tag created (the data extracted from game)
    },
    "1.6.8": {
      dataTag: "v1.6.6-1", // This is the tag of the data repo
      dataTime: "03/May/2024", // The date when was the data tag created (the data extracted from game)
    },
    "1.6.5": {
      dataTag: "v1.6.5-1", // This is the tag of the data repo
      dataTime: "01/May/2024", // The date when was the data tag created (the data extracted from game)
    },
    "1.6.1": {
      dataTag: "v1.6.1-2", // This is the tag of the data repo
      dataTime: "01/April/2024", // The date when was the data tag created (the data extracted from game)
    },
    "1.6.0": {
      dataTag: "v1.6.0-1", // This is the tag of the data repo
      dataTime: "02/April/2024", // The date when was the data tag created (the data extracted from game)
    },
    "1.5.3": {
      dataTag: "v1.5.3-1", // This is the tag of the data repo
      dataTime: "21/March/2024", // The date when was the data tag created (the data extracted from game)
      // patchTimeSeconds: 1709035200, we don't need this anymore
    },
    "1.5.2": {
      dataTag: "v1.5.2-1", // This is the tag of the data repo
      dataTime: "3/March/2024", // The date when was the data tag created (the data extracted from game)
      // patchTimeSeconds: 1709035200, we don't need this anymore
    },
    "1.5.0": {
      dataTag: "v1.5.0-1", // This is the tag of the data repo
      dataTime: "27/February/2024", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1709035200, // The date when the patch was released (in seconds)
    },
    "1.4.3": {
      dataTag: "v1.4.2-1", // This is the tag of the data repo
      dataTime: "12/December/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1702400400, // The date when the patch was released (in seconds)
    },
    "1.4.2": {
      dataTag: "v1.4.2-1", // This is the tag of the data repo
      dataTime: "12/December/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1702400400, // The date when the patch was released (in seconds)
    },
    "1.4.0": {
      dataTag: "v1.4.0-1", // This is the tag of the data repo
      dataTime: "05/December/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1701799200, // The date when the patch was released (in seconds)
    },
    "1.3.1": {
      dataTag: "v1.3.1-2", // This is the tag of the data repo
      dataTime: "31/October/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1698771600, // The date when the patch was released (in seconds)
    },
    "1.3.0": {
      dataTag: "v1.3.0-1", // This is the tag of the data repo
      dataTime: "04/October/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1696441973, // The date when the patch was released (in seconds)
    },
    "1.2.5": {
      dataTag: "v1.2.5-1", // This is the tag of the data repo
      dataTime: "31/August/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1693512572, // The date when the patch was released (in seconds)
    },
    "1.2.3": {
      dataTag: "v1.2.3-1", // This is the tag of the data repo
      dataTime: "28/August/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1692897102, // The date when the patch was released (in seconds)
    },
    "1.2.2": {
      dataTag: "v1.2.2-1", // This is the tag of the data repo
      dataTime: "03/August/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1691020800, // The date when the patch was released (in seconds)
    },
    "1.2.1": {
      dataTag: "v1.2.1-1", // This is the tag of the data repo
      dataTime: "28/July/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1690502400, // The date when the patch was released (in seconds)
    },
    "1.2.0": {
      dataTag: "v1.2.0-1", // This is the tag of the data repo
      dataTime: "25/July/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1690304400, // The date when the patch was released (in seconds)
    },
    "1.1.6": {
      dataTag: "v1.1.6-1", // This is the tag of the data repo
      dataTime: "12/June/2023", // The date when was the data tag created (the data extracted from game)
      patchTimeSeconds: 1686520800, // The date when the patch was released (in seconds)
    },
    "1.1.5": {
      dataTag: "v1.1.5-1", // This is the tag of the data repo
      dataTime: "09/June/2023", // The date when was the data tag created (the data extracted from game)
    },
    "1.1.4": {
      dataTag: "v1.1.4-4", // This is the tag of the data repo
      dataTime: "20/April/2023", // The date when was the data tag created (the data extracted from game)
    },
    "1.1.3": {
      dataTag: "v1.1.3-1", // This is the tag of the data repo
      dataTime: "12/April/2023", // The date when was the data tag created (the data extracted from game)
    },
    "1.1.2": {
      dataTag: "v1.1.2-1", // This is the tag of the data repo
      dataTime: "5/April/2023", // The date when was the data tag created (the data extracted from game)
    },
    "1.1.1": {
      dataTag: "v1.1.1-2", // This is the tag of the data repo
      dataTime: "2/April/2023", // The date when was the data tag created (the data extracted from game)
    },
    "1.1.0": {
      dataTag: "v1.1.0-1", // This is the tag of the data repo
      dataTime: "29/March/2023", // The date when was the data tag created (the data extracted from game)
    },
    "1.0.7": {
      dataTag: "v1.0.7-4",
      dataTime: "26/March/2023",
    },
  };

const getPatchDataUrl = (dataFile = "", patch = "latest") => {
  const dataTag = patch === "latest" ? patches[latestPatch].dataTag : patches[patch].dataTag;
  return `https://data.coh3stats.com/cohstats/coh3-data/${dataTag}/data/${dataFile}`;
};

const getPatchDataLocaleUrl = (locale = "en", patch = "latest") => {
  const dataTag = patch === "latest" ? patches[latestPatch].dataTag : patches[patch].dataTag;
  return `https://data.coh3stats.com/cohstats/coh3-data/${dataTag}/data/locales/${locale.toLowerCase()}-locstring.json`;
};

// Links of the community tournaments on the Tournaments page.
// Names, logos and colours are in src/tournaments/tournaments-registry.ts
const tournaments = {
  ladderTournament: {
    url: "https://laddertournament.com.br",
    discordUrl: "https://discord.gg/HQxUnjcrNd",
    // Intro to the tournament - how it works
    introVideoUrl: "https://www.youtube.com/watch?v=tD6naKtPCWU",
    apiBaseUrl: "https://laddertournament.com.br:8099/api/external",
  },
  ironclad: {
    url: "https://www.ironcladtournaments.com/tournaments",
    discordUrl: "https://discord.gg/ZQSQjBNRm3",
    apiBaseUrl: "https://www.ironcladtournaments.com/api/partners/v1",
  },
  // TODO: Confirm the official URL
  metaplays: {
    url: "https://meta-plays.com/tournaments/company-of-heroes-3",
  },
  neverSurrender: {
    url: "https://play.toornament.com/de/tournaments/2590730281796325375/",
    discordUrl: "https://discord.gg/FwaBXFZTXe",
  },
};

const config = {
  getFirebaseConfig,
  isDevEnv,
  getEdgioEnvName,
  getLadderTournamentApiToken,
  getIroncladTournamentApiToken,
  getPatchDataUrl,
  getPatchDataLocaleUrl,
  DISCORD_INVITE_LINK: "https://discord.com/invite/4Bj2y84WAR",
  DONATION_LINK: "https://ko-fi.com/cohstats",
  GITHUB_LINK: repository.url,
  CDN_ASSETS_HOSTING: "https://cdn.coh3stats.com",
  STORAGE_LINK: "https://storage.coh3stats.com",
  BASE_CLOUD_FUNCTIONS_PROXY_URL: "https://cache.coh3stats.com",
  RELIC_API_STATUS_LINK: "https://cohstats.instatus.com/",
  tournaments,
  patches,
  latestPatch,
  statsPatchSelector,
  defaultStatsPatchSelector,
  mainContainerSize: 1310,
  BASE_REPLAY_STORAGE_URL: "https://replays.coh3stats.com",
  SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "https://coh3stats.com",
  FULL_BUILD: process.env.FULL_BUILD === "true" || false,
  // Set only by the dev / prod deploy workflows. Inlined at build time, changing it needs a rebuild.
  SENTRY_ENABLED: process.env.NEXT_PUBLIC_SENTRY_ENABLED === "true",
};

export default config;
