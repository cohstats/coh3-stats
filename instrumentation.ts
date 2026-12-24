import * as Sentry from "@sentry/nextjs";
import config from "./config";

export async function register() {
  if (!config.SENTRY_ENABLED) return;

  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./src/sentry/server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./src/sentry/edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
