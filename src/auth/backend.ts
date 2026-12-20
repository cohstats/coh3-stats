/**
 * Server side helpers for the /api/auth/* routes: talking to the coh3stats backend auth API.
 */
import type { NextApiRequest, NextApiResponse } from "next";
import config from "../../config";
import { shouldUseSecureCookies } from "./cookies";

export const getBackendAuthUrl = (path: "login" | "refresh" | "logout"): string =>
  `${config.BASE_CLOUD_FUNCTIONS_PROXY_URL}/sharedAPIGen2Http/auth/${path}`;

export interface BackendResponse {
  status: number;
  ok: boolean;
  data: any;
}

/** POSTs JSON to the backend auth API. Throws only on network errors. */
export const postToBackend = async (
  path: "login" | "refresh" | "logout",
  body: unknown,
): Promise<BackendResponse> => {
  const response = await fetch(getBackendAuthUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { status: response.status, ok: response.ok, data };
};

/**
 * Common handling for all /api/auth routes: `private, no-store` and POST only.
 * Returns false (and has already answered 405) for other methods.
 */
export const prepareAuthRoute = (req: NextApiRequest, res: NextApiResponse): boolean => {
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ code: "METHOD_NOT_ALLOWED" });
    return false;
  }

  return true;
};

export const isSecureRequest = (req: NextApiRequest): boolean =>
  shouldUseSecureCookies(req.headers.host);

/** Picks `{ code, message }` from a backend error body, dropping undefined fields */
export const pickError = (data: any): { code?: string; message?: string } => {
  const result: { code?: string; message?: string } = {};
  if (typeof data?.code === "string") result.code = data.code;
  if (typeof data?.message === "string") result.message = data.message;
  return result;
};
