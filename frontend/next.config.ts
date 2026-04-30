import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";

const nextConfig: NextConfig = {
    // Hybrid deploy: Vercel (native build, ignores `output`) + Railway
    // (Docker, copies `.next/standalone` per frontend/Dockerfile). Setting
    // `output: "standalone"` is required for the Railway path; Vercel
    // simply ignores it. See AGENTS.md TUZAK 6.
    output: "standalone",
    turbopack: {},   // Next.js 16 default, silences webpack conflict warning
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
                        key: "Content-Security-Policy",
                        value: [
                            "default-src 'self'",
                            "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' 'unsafe-inline' https://js.stripe.com https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms",
                            "style-src 'self' 'unsafe-inline'",
                            "img-src 'self' data: https: blob:",
                            "font-src 'self' data:",
                            "connect-src 'self' ws://localhost:* wss://*.u2algo.com https://*.u2algo.com https://*.vercel.app wss://*.vercel.app https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://api.binance.com https://api1.binance.com https://api2.binance.com https://api3.binance.com https://fapi.binance.com wss://stream.binance.com wss://stream.binance.com:9443 https://www.google-analytics.com https://www.clarity.ms",
                            "worker-src 'self' blob:",
                            "frame-src https://js.stripe.com https://www.youtube-nocookie.com",
                            "frame-ancestors 'none'",
                        ].join("; "),
                    },
                ],
            },
        ];
    },
    async redirects() {
        return [
            {
                source: "/:path*",
                has: [{ type: "host", value: "www.u2algo.com" }],
                destination: "https://u2algo.com/:path*",
                permanent: true,
            },
            {
                source: "/blognews",
                destination: "/how-it-works",
                permanent: true,
            },
        ];
    },
};

const analyze = withBundleAnalyzer({ enabled: process.env.ANALYZE === "true" });
export default analyze(nextConfig);
