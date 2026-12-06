import { useRouter } from "next/router";
import config from "../config";
import { getExplorerPatchRoute } from "../src/explorer/explorerPatch";
import { PatchSelector } from "./unitStats/dps/components/PatchSelector";

export const ExplorerPatchSelector = ({ path, patch }: { path: string; patch: string }) => {
  const router = useRouter();

  return (
    <PatchSelector
      patchList={Object.keys(config.patches)}
      patchVersion={patch}
      onPatchChange={async (selection) => {
        await router.push(getExplorerPatchRoute(path, selection));
      }}
    />
  );
};
