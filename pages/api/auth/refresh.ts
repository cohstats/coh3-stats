import { NextApiRequest, NextApiResponse } from "next";
import { logger } from "../../../src/logger";
import {
  REFRESH_COOKIE_NAME,
  buildClearedHintCookie,
  buildClearedRefreshCookie,
} from "../../../src/auth/cookies";
import {
  isSecureRequest,
  pickError,
  postToBackend,
  prepareAuthRoute,
} from "../../../src/auth/backend";

/**
 * POST /api/auth/refresh
 * Exchanges the Refresh Token cookie for a new Access Token. The Refresh Token is not
 * rotated, so the cookie is left as it is on success.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!prepareAuthRoute(req, res)) return;

  const secure = isSecureRequest(req);
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  if (!refreshToken) {
    res.setHeader("Set-Cookie", [buildClearedHintCookie(secure)]);
    return res.status(401).json({ code: "NO_SESSION" });
  }

  try {
    const { status, ok, data } = await postToBackend("refresh", { refreshToken });

    if (status === 401) {
      res.setHeader("Set-Cookie", [
        buildClearedRefreshCookie(secure),
        buildClearedHintCookie(secure),
      ]);
      return res.status(401).json({ code: pickError(data).code ?? "INVALID_TOKEN" });
    }

    if (!ok) {
      return res.status(status).json(pickError(data));
    }

    if (typeof data?.accessToken !== "string") {
      logger.error("/api/auth/refresh - unexpected backend response");
      return res.status(502).json({ code: "BAD_BACKEND_RESPONSE" });
    }

    return res.status(200).json({ accessToken: data.accessToken, expiresIn: data.expiresIn });
  } catch (e) {
    logger.error(e);
    return res.status(502).json({ code: "BACKEND_UNAVAILABLE" });
  }
}
