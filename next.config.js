// This file sets a custom webpack configuration to use your Next.js app
// with Sentry.
// https://nextjs.org/docs/api-reference/next.config.js/introduction
// https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withSentryConfig } = require("@sentry/nextjs/config");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { i18n } = require("./next-i18next.config");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const os = require("os");

// This file was automatically added by edgio init.
// You should commit this file to source control.
// const withEdgio = require("@edgio/next/withEdgio");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Enable React Compiler
  reactCompiler: true,
  images: {
    // All the images are served from the CF CDN, so we don't need to optimize them.
    // It optimized already optimized images resulting in shit quality.
    unoptimized: true,
  },
  i18n,
  // Standalone output for docker file hosting
  output: "standalone",
  // Transpile Scalar packages to handle CSS imports from node_modules
  transpilePackages: [
    "@scalar/api-reference-react",
    "@scalar/api-reference",
    "@scalar/agent-chat",
  ],
  experimental: {
    // 256 kB should be OK
    largePageDataBytes: 256 * 1024,
    // Build configuration, we have heavy downloads, otherwise it will stall
    cpus: Math.min(os.cpus().length, 6),
  },
  // Include next-i18next config in standalone output
  outputFileTracingIncludes: {
    "/": ["./next-i18next.config.js"],
  },
  // We need to increase static page generation because we have some heavy operations
  staticPageGenerationTimeout: 180,
  // Pages moved elsewhere. With i18n the locale prefixed URLs (/de/...) are redirected too.
  async redirects() {
    return [
      {
        source: "/other/ranking-tiers",
        destination: "/wiki/multiplayer/ranking-tiers",
        permanent: true,
      },
    ];
  },
};

const sentryWebpackPluginOptions = {
  org: "coh-stats",
  project: "coh3-stats-web",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Uncomment to route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  // tunnelRoute: "/monitoring",

  webpack: {
    // Automatically tree-shake Sentry logger statements to reduce bundle size
    treeshake: {
      removeDebugLogging: true,
    },
  },
};

if (process.env.ANALYZE === "true") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const withBundleAnalyzer = require("@next/bundle-analyzer")({
    enabled: process.env.ANALYZE === "true",
  });
  module.exports = withBundleAnalyzer(nextConfig);
} else if (process.env.NEXT_PUBLIC_SENTRY_ENABLED === "true") {
  // Set only by the dev / prod deploy workflows
  module.exports = withSentryConfig(nextConfig, sentryWebpackPluginOptions);
} else {
  // Previews, CI and local builds run without Sentry
  module.exports = nextConfig;
}
