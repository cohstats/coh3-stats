/**
 * Enhanced axios wrapper that provides better error handling and logging
 * for data fetching operations, especially useful during build time.
 */

import axios, { AxiosResponse } from "axios";
import axiosRetry from "axios-retry";
import { readCachedJson, writeCachedJson } from "./data-file-cache.server";

const TIMEOUT_MS = 100000; // 100s, the data packages are extremely heavy - CF has limit 100s for GET
const MAX_RETRIES = 4;

// Connection errors which can happen also AFTER we received the response headers (status 200),
// e.g. CF resets the connection in the middle of the body when the event loop is too busy to read it.
const RETRYABLE_ERROR_CODES = ["ECONNRESET", "ECONNABORTED", "ETIMEDOUT", "EPIPE"];
const RETRYABLE_ERROR_MESSAGES = ["aborted", "stream has been aborted"];

const isInterruptedTransferError = (error: any): boolean => {
  return (
    RETRYABLE_ERROR_CODES.includes(error?.code) ||
    RETRYABLE_ERROR_MESSAGES.includes(error?.message)
  );
};

// Create axios instance with timeout configuration
const axiosInstance = axios.create({
  timeout: TIMEOUT_MS,
});

// Configure axios-retry for automatic retries with exponential backoff
axiosRetry(axiosInstance, {
  retries: MAX_RETRIES,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    // Don't retry on 4xx/5xx errors
    if (error.response?.status && error.response.status >= 400) {
      return false;
    }
    // The transfer got interrupted, this can have response with status 200
    if (isInterruptedTransferError(error)) {
      return true;
    }
    return axiosRetry.isNetworkOrIdempotentRequestError(error);
  },
  onRetry: (retryCount, error, requestConfig) => {
    const context = (requestConfig as any).context || "unknown";
    const url = requestConfig.url || "unknown";
    const attemptMsg = ` (Attempt ${retryCount}/${MAX_RETRIES}, will retry)`;
    const errorMessage = error.message || String(error);

    console.error(
      `[Axios Exception] Failed to fetch ${context}${attemptMsg}. URL: ${url}, Error: ${errorMessage}`,
    );
  },
});

/**
 * Fetch with enhanced error handling and logging using axios
 * @param url - The URL to fetch
 * @param context - A human-readable context for the fetch operation (e.g., "weapon.json", "ebps.json for patch 1.5.0")
 * @returns Promise<AxiosResponse>
 * @throws Error with detailed information about what failed
 */
export const fetchMappingsWithLogs = async (
  url: string,
  context: string,
): Promise<AxiosResponse> => {
  try {
    // const attemptMsg = attempt > 1 ? ` (Attempt ${attempt}/${MAX_RETRIES})` : '';
    // console.log(`[Axios] Starting: ${context} from ${url}${attemptMsg}`);

    const response = await axiosInstance.get(url, {
      // Store context in config for retry handler
      context,
    } as any);

    // console.log(`[Axios] Success: ${context}`);
    return response;
  } catch (error: any) {
    const errorMessage = error.message || String(error);

    // Handle axios error responses
    if (error.response?.status >= 400) {
      const errorMsg = `Failed to fetch ${context}. URL: ${url}, Status: ${error.response.status} ${error.response.statusText || ""}`;
      console.error(`[Axios Error] ${errorMsg}`);
      console.error(`[Axios Exception Details]`, error);

      throw new Error(errorMsg, { cause: error });
    }

    // Handle other errors (network, timeout, interrupted transfer after status 200, etc.)
    const errorCode = error.code ? `${error.code} ` : "";
    console.error(
      `[Axios Exception] Failed to fetch ${context}. URL: ${url}, Error: ${errorCode}${errorMessage}`,
    );
    console.error(`[Axios Exception Details]`, error);

    // Log the cause if it exists
    if (error.cause) {
      console.error(`[Axios Exception Cause]`, error.cause);
    }

    throw new Error(
      `Failed to fetch ${context}. URL: ${url}, Error: ${errorCode}${errorMessage}`,
      { cause: error },
    );
  }
};

/**
 * Server only - read the data file from the local disk cache.
 * Returns undefined when the file is not cached (or can't be read), so we fall back to the network.
 */
const readFromDiskCache = (url: string, context: string): any | undefined => {
  try {
    return readCachedJson(url);
  } catch (error) {
    console.warn(
      `[Disk Cache] Failed to read cached ${context}, falling back to network. URL: ${url}, Error: ${error instanceof Error ? error.message : String(error)}`,
    );
    return undefined;
  }
};

/**
 * Fetch JSON with enhanced error handling and logging
 * @param url - The URL to fetch
 * @param context - A human-readable context for the fetch operation
 * @returns Promise<any> - The parsed JSON response
 * @throws Error with detailed information about what failed
 */
const loadJson = async (url: string, context: string): Promise<any> => {
  const isEmptyRequiredMapping = (data: object) =>
    /\/(?:ebps|sbps|weapon)\.json$/.test(url) && Object.keys(data).length === 0;

  // On the server try the local disk cache first. It's filled by `yarn prebuild` for the latest
  // patch (see scripts/prefetch-data.ts) and by every download below for anything else.
  if (typeof window === "undefined") {
    const cached = readFromDiskCache(url, context);
    if (cached !== null && typeof cached === "object" && !isEmptyRequiredMapping(cached))
      return cached;
  }

  try {
    const response = await fetchMappingsWithLogs(url, context);
    // Axios can return a string for an interrupted JSON body or an HTML error page.
    // An empty mapping would otherwise be cached as a successful patch.
    if (response.data === null || typeof response.data !== "object") {
      throw new Error("Expected a JSON object or array");
    }
    if (isEmptyRequiredMapping(response.data)) throw new Error("Required mapping file is empty");
    // Keep the download on disk, so it never has to be downloaded again by this server.
    // Awaited (it never throws), so the in-flight entry lasts until the file is readable from disk.
    if (typeof window === "undefined") await writeCachedJson(url, response.data);
    return response.data;
  } catch (error) {
    const errorMsg = `Failed to parse JSON for ${context}. URL: ${url}, Error: ${error instanceof Error ? error.message : String(error)}`;
    console.error(`[Axios Parse Error] ${errorMsg}`);
    throw new Error(errorMsg, { cause: error });
  }
};

// Both the entity and weapon mappers read the same large ebps.json during a cold load.
// Share only concurrent reads so raw files do not accumulate as users switch patches.
const inFlight = new Map<string, Promise<any>>();
export const fetchJsonWithLogging = (url: string, context: string): Promise<any> => {
  let request = inFlight.get(url);
  if (!request) {
    request = loadJson(url, context).finally(() => inFlight.delete(url));
    inFlight.set(url, request);
  }
  return request;
};
