import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
    output: "standalone",
    outputFileTracingRoot: process.cwd(),
    turbopack: {
        root: process.cwd(),
    },
    images: {
        formats: ["image/webp", "image/avif"],
        deviceSizes: [640, 750, 828, 1080, 1200, 1920],
        imageSizes: [16, 32, 48, 64, 96, 128, 256],
    },
    // Exclude cockpit sub-app from standalone output tracing
    outputFileTracingExcludes: {
        "*": ["./cockpit/**/*"],
    },
    // SEO: redirect www to non-www for canonical domain
    async redirects() {
        return [
            {
                source: "/:path*",
                has: [{ type: "host", value: "www.u2algo.com" }],
                destination: "https://u2algo.com/:path*",
                permanent: true,
            },
            {
                source: "/:path*",
                has: [{ type: "host", value: "www.ualgotrade.com" }],
                destination: "https://ualgotrade.com/:path*",
                permanent: true,
            },
        ];
    },
    webpack: (config) => {
        // Prevent webpack from watching or bundling the cockpit sub-app
        config.watchOptions = {
            ...config.watchOptions,
            ignored: ["**/cockpit/**", "**/node_modules/**"],
        };
        return config;
    },
};

const analyze = withBundleAnalyzer({ enabled: process.env.ANALYZE === "true" });
export default withSentryConfig(analyze(nextConfig), {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
});
