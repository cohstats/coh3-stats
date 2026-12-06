import config from "../../config";

export const getExplorerPatchRoute = (path: string, patch: string) =>
  patch === config.latestPatch
    ? path
    : path.replace(/^\/explorer\//, `/explorer/patch/${patch}/`);

export const historicalDisplayLocale = (patch: string, locale = "en") =>
  `historical-${locale}-${patch}`;
