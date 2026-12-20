import { NextApiRequest, NextApiResponse } from "next";
import { logger } from "../../../src/logger";
import { buildHintCookie, buildRefreshCookie } from "../../../src/auth/cookies";
import {
  isSecureRequest,
  pickError,
  postToBackend,
  prepareAuthRoute,
} from "../../../src/auth/backend";
import { pickOpenIdParams } from "../../../src/auth/steam-openid";

/**
 * POST /api/auth/login
 * Body: the openid.* params from Steam's redirect. Relays them to the backend; on success
 * stores the Refresh Token in an httpOnly cookie and returns only the Access Token.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!prepareAuthRoute(req, res)) return;

  const openIdParams = pickOpenIdParams(req.body);
  if (Object.keys(openIdParams).length === 0) {
    return res
      .status(400)
      .json({ code: "INVALID_REQUEST", message: "Missing Steam OpenID parameters" });
  }

  try {
    const { status, ok, data } = await postToBackend("login", openIdParams);

    if (!ok) {
      return res.status(status).json(pickError(data));
    }

    if (
      typeof data?.accessToken !== "string" ||
      typeof data?.refreshToken !== "string" ||
      typeof data?.refreshExpiresIn !== "number"
    ) {
      logger.error("/api/auth/login - unexpected backend response");
      return res.status(502).json({ code: "BAD_BACKEND_RESPONSE" });
    }

    const secure = isSecureRequest(req);
    res.setHeader("Set-Cookie", [
      buildRefreshCookie(data.refreshToken, data.refreshExpiresIn, secure),
      buildHintCookie(data.refreshExpiresIn, secure),
    ]);

    return res.status(200).json({ accessToken: data.accessToken, expiresIn: data.expiresIn });
  } catch (e) {
    logger.error(e);
    return res.status(502).json({ code: "BACKEND_UNAVAILABLE" });
  }
}
