import { NextApiRequest, NextApiResponse } from "next";

const base64Url = (value: string) => Buffer.from(value, "utf-8").toString("base64url");

/** Builds an unsigned JWT-shaped token with the given payload (the frontend never checks signatures) */
export const makeAccessToken = (payload: Record<string, unknown>): string =>
  `${base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${base64Url(
    JSON.stringify(payload),
  )}.signature`;

export const makeValidAccessToken = (
  expiresInSeconds = 3 * 60 * 60,
  overrides: Record<string, unknown> = {},
): string =>
  makeAccessToken({
    sub: "76561198000000000",
    pid: 12345,
    sid: "session-1",
    ava: "abcdef",
    typ: "access",
    exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    ...overrides,
  });

export const jsonResponse = (status: number, body: unknown): Response =>
  ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    clone() {
      return jsonResponse(status, body);
    },
  }) as unknown as Response;

export const createMockReq = (
  overrides: Partial<NextApiRequest> & { headers?: Record<string, string> } = {},
): NextApiRequest =>
  ({
    method: "POST",
    headers: { host: "coh3stats.com" },
    cookies: {},
    body: {},
    ...overrides,
  }) as unknown as NextApiRequest;

export interface MockResponse {
  headers: Record<string, unknown>;
  statusCode: number;
  body: unknown;
  setHeader: jest.Mock;
  status: jest.Mock;
  json: jest.Mock;
}

export const createMockRes = (): MockResponse & NextApiResponse => {
  const res: MockResponse = {
    headers: {},
    statusCode: 0,
    body: undefined,
    setHeader: jest.fn(),
    status: jest.fn(),
    json: jest.fn(),
  };
  res.setHeader.mockImplementation((name: string, value: unknown) => {
    res.headers[name.toLowerCase()] = value;
    return res;
  });
  res.status.mockImplementation((code: number) => {
    res.statusCode = code;
    return res;
  });
  res.json.mockImplementation((body: unknown) => {
    res.body = body;
    return res;
  });
  return res as MockResponse & NextApiResponse;
};
