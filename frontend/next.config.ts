import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    output: "standalone",
    outputFileTracingRoot: process.cwd(),
    turbopack: {
        root: process.cwd(),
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

export default nextConfig;
