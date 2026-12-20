import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../auth/AuthProvider";
import { fetchOwnPlayerProfile } from "../apis/player-settings-api";
import { ProcessedPlayerProfile } from "../coh3/coh3-types";
import { processPlayerProfile } from "./player-stats";

/**
 * The profile for the player card. On their own card the logged-in Player gets it from the
 * uncached `/players/me/profile`, so what they just saved in the settings shows right away.
 * Everyone else (and the Player until it loads, or when it fails) gets the public, cached one
 * from the page props.
 *
 * Each own profile belongs to the request that loaded it, and a request belongs to one public
 * profile from the page props. When the request ends (leaving the card, new props, or
 * logging out) its own profile is dropped. A new request shows the public one until it
 * succeeds, and keeps it when it fails.
 */
export const useOwnPlayerProfile = (
  playerID: string,
  publicProfile: ProcessedPlayerProfile | null,
): ProcessedPlayerProfile | null => {
  // Not `useAuth`: the card also renders outside the AuthProvider (tests, error pages)
  const auth = useContext(AuthContext);
  const isOwnCard =
    auth?.status === "authenticated" && !!auth.user && auth.user.profileID === String(playerID);

  const [own, setOwn] = useState<{
    playerID: string;
    forPublic: ProcessedPlayerProfile | null;
    profile: ProcessedPlayerProfile;
  } | null>(null);

  useEffect(() => {
    if (!isOwnCard) return;
    let cancelled = false;
    fetchOwnPlayerProfile().then((data) => {
      if (!cancelled && data) {
        setOwn({
          playerID: String(playerID),
          forPublic: publicProfile,
          profile: processPlayerProfile(data),
        });
      }
    });
    return () => {
      cancelled = true;
      // The own profile ends with its request, so a later request that fails can't bring it back
      setOwn(null);
    };
  }, [isOwnCard, playerID, publicProfile]);

  return isOwnCard && own?.playerID === String(playerID) && own.forPublic === publicProfile
    ? own.profile
    : publicProfile;
};

export default useOwnPlayerProfile;
