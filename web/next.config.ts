import type { NextConfig } from "next";

// Static export: the web app ships as plain HTML/CSS/JS served from a CDN
// (or by the Rust core). No Node server runs in production, so hosting
// memory for the web tier is effectively zero.
// Static export means: no server actions, no route handlers, no proxy/middleware,
// no dynamic routes without generateStaticParams. Prefer query params
// (e.g. /exam/?test=<id>) for data-driven pages.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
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
