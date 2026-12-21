import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
  // puppeteer-core and @sparticuz/chromium are kept out of the bundle automatically.
  // Chromium's compressed binary is read from disk at runtime, which the file tracer
  // can miss, so it is listed explicitly for the screenshot route, along with
  // the extra fonts in /fonts (see src/lib/browser.ts).
  poweredByHeader: false,
  // Security headers on every response (Vercel adds HTTPS-only/HSTS itself)
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Nobody can put the tool inside an iframe on another site (clickjacking)
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      ],
    }];
  },
  outputFileTracingIncludes: {
    "/api/shot": ["./node_modules/@sparticuz/chromium/bin/**/*", "./fonts/**/*"],
  },
};

export default nextConfig;
