/** @jest-environment node */

import axios from "axios";
import { fetchJsonWithLogging } from "../../../src/unitStats/fetch-mappings-withLogs";
import { isMissingMappingFile } from "../../../src/unitStats/mappingFileErrors";
import { readCachedJson, writeCachedJson } from "../../../src/unitStats/data-file-cache.server";

jest.mock("axios", () => ({
  __esModule: true,
  default: { create: jest.fn(() => ({ get: jest.fn() })) },
}));
jest.mock("axios-retry", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../../src/unitStats/data-file-cache.server", () => ({
  readCachedJson: jest.fn(),
  writeCachedJson: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
});

it.each([404, 503])(
  "preserves HTTP status %i through request and JSON error wrapping",
  async (status) => {
    const cause = Object.assign(new Error("Request failed"), { response: { status } });
    const get = jest.mocked(axios.create).mock.results[0].value.get as jest.Mock;
    get.mockRejectedValue(cause);

    const error = await fetchJsonWithLogging("https://example.test/data.json", "fixture").catch(
      (error: unknown) => error,
    );
    expect(error).toBeInstanceOf(Error);
    expect(isMissingMappingFile(error)).toBe(status === 404);
    expect((error as Error).cause).toHaveProperty("cause", cause);
  },
);

it("shares an in-flight mapping read and retries after a malformed response", async () => {
  const get = jest.mocked(axios.create).mock.results[0].value.get as jest.Mock;
  get
    .mockReset()
    .mockResolvedValueOnce({ data: "<html>" })
    .mockResolvedValueOnce({ data: { races: {} } });
  const url = "https://example.test/ebps.json";
  const first = fetchJsonWithLogging(url, "weapons");
  expect(fetchJsonWithLogging(url, "entities")).toBe(first);
  await expect(first).rejects.toThrow("Expected a JSON object or array");
  await expect(fetchJsonWithLogging(url, "entities")).resolves.toEqual({ races: {} });
  expect(get).toHaveBeenCalledTimes(2);
});

it("bypasses an empty required file on disk and retries an empty download", async () => {
  jest.mocked(readCachedJson).mockReturnValueOnce({}).mockReturnValueOnce({});
  const get = jest.mocked(axios.create).mock.results[0].value.get as jest.Mock;
  const valid = { races: { american: {} } };
  get.mockReset().mockResolvedValueOnce({ data: {} }).mockResolvedValueOnce({ data: valid });

  const url = "https://example.test/ebps.json";
  await expect(fetchJsonWithLogging(url, "weapons")).rejects.toThrow(
    "Required mapping file is empty",
  );
  await expect(fetchJsonWithLogging(url, "entities")).resolves.toEqual(valid);
  expect(get).toHaveBeenCalledTimes(2);
});

it("stores a successful download in the disk cache", async () => {
  const url = "https://example.test/stored.json";
  const valid = { races: { a: 1 } };
  const get = jest.mocked(axios.create).mock.results[0].value.get as jest.Mock;
  jest.mocked(readCachedJson).mockReturnValue(undefined);
  get.mockResolvedValueOnce({ data: valid });

  await expect(fetchJsonWithLogging(url, "stored")).resolves.toEqual(valid);
  expect(writeCachedJson).toHaveBeenCalledWith(url, valid);
});
