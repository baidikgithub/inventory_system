import type { NextConfig } from "next";

/**
 * Where the FastAPI server runs. The browser never talks to it directly:
 * requests to /api/* on the Next.js origin are proxied here, so no CORS
 * setup is needed and the API URL is not baked into the client bundle.
 */
const API_PROXY_TARGET = (process.env.API_PROXY_TARGET ?? "http://localhost:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_PROXY_TARGET}/api/:path*` }];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
