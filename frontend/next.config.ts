import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";
import { withSentryConfig } from "@sentry/nextjs";

// ---------------------------------------------------------------------------
// Build-time validation: warn when NEXT_PUBLIC_WS_URL is missing in production.
// NEXT_PUBLIC_* variables are embedded in the client bundle at build time, so a
// missing value cannot be patched at runtime — the warning surfaces early here
// rather than silently falling back to the wrong host in the browser.
// ---------------------------------------------------------------------------
if (
  process.env.NODE_ENV === "production" &&
  !process.env.NEXT_PUBLIC_WS_URL
) {
  console.warn(
    "\n⚠️  [next.config] NEXT_PUBLIC_WS_URL is not set.\n" +
      "   WebSocket connections will fall back to the frontend host, which is\n" +
      "   incorrect when the AI Engine runs as a separate Railway service.\n" +
      "   Set NEXT_PUBLIC_WS_URL=wss://ai-engine-production-3071.up.railway.app\n" +
      "   in the Railway dashboard under the frontend service variables.\n"
  );
}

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
        remotePatterns: [
            { protocol: "https", hostname: "images.pexels.com" },
            { protocol: "https", hostname: "videos.pexels.com" },
        ],
    },
    compiler: {
        removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
    },
    experimental: {
        optimizeCss: true,
    },
    // OWASP security headers for all routes
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    { key: "X-Frame-Options", value: "DENY" },
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
                    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
                    {
                        // TODO: Migrate to nonce-based CSP for stronger XSS protection
                        key: "Content-Security-Policy",
                        value: [
                            "default-src 'self'",
                            `script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' 'unsafe-inline' https://js.stripe.com https://*.sentry.io https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms`,
                            "style-src 'self' 'unsafe-inline'",
                            "img-src 'self' data: https: blob:",
                            "font-src 'self' data:",
                            "connect-src 'self' ws://localhost:* wss://*.u2algo.com https://*.u2algo.com wss://*.up.railway.app https://*.up.railway.app https://*.sentry.io https://*.ingest.sentry.io https://api.stripe.com https://api.binance.com https://api1.binance.com https://api2.binance.com https://api3.binance.com https://api4.binance.com https://fapi.binance.com https://dapi.binance.com https://data-api.binance.vision https://demo-fapi.binance.com https://demo.binance.com https://testnet.binance.vision https://testnet.binancefuture.com wss://stream.binance.com wss://stream.binance.com:9443 wss://fstream.binance.com wss://dstream.binance.com wss://testnet.binance.vision https://www.google-analytics.com https://region1.google-analytics.com https://www.clarity.ms",
                            "worker-src 'self' blob:",
                            "frame-src https://js.stripe.com https://www.youtube-nocookie.com",
                            "frame-ancestors 'none'",
                        ].join("; "),
                    },
                ],
            },
        ];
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
            // Renamed page: /blognews → /how-it-works
            {
                source: "/blognews",
                destination: "/how-it-works",
                permanent: true,
            },
        ];
    },
    webpack: (config) => {
        config.watchOptions = {
            ...config.watchOptions,
            ignored: ["**/node_modules/**"],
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
