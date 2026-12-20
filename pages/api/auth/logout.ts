import { NextApiRequest, NextApiResponse } from "next";
import { logger } from "../../../src/logger";
import {
  REFRESH_COOKIE_NAME,
  buildClearedHintCookie,
  buildClearedRefreshCookie,
} from "../../../src/auth/cookies";
import { isSecureRequest, postToBackend, prepareAuthRoute } from "../../../src/auth/backend";

/**
 * POST /api/auth/logout
 * Ends the Session on the backend (best effort) and always clears both cookies.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!prepareAuthRoute(req, res)) return;

  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  if (refreshToken) {
    try {
      await postToBackend("logout", { refreshToken });
    } catch (e) {
      // Errors are ignored, the cookies are cleared anyway
      logger.warn(e);
    }
  }

  const secure = isSecureRequest(req);
  res.setHeader("Set-Cookie", [
    buildClearedRefreshCookie(secure),
    buildClearedHintCookie(secure),
  ]);
  return res.status(200).json({ success: true });
}
