import type { NextConfig } from "next";

import { getHomeLinkHeaderRule, getMarkdownRewrites } from "./lib/agent-discovery";

const mediaHostnames = (process.env.MEDIA_HOSTNAMES ?? "")
  .split(",")
  .map((hostname) => hostname.trim())
  .filter(Boolean);
const isDevelopment = process.env.NODE_ENV !== "production";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://connect.facebook.net https://www.googletagmanager.com https://www.clarity.ms https://scripts.clarity.ms https://studentstraffic.marro.pro${
    isDevelopment ? " 'unsafe-eval'" : ""
  }`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' https: wss:${isDevelopment ? " http: ws:" : ""}`,
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://studentstraffic.marro.pro",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDevelopment ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=()",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  ...(isDevelopment
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]),
] satisfies Array<{ key: string; value: string }>;

const nextConfig: NextConfig = {
  ...(process.env.LIGHTSAIL_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  ...(process.env.LIGHTSAIL_DEPLOYMENT_ID ? { deploymentId: process.env.LIGHTSAIL_DEPLOYMENT_ID } : {}),
  // Keep Turbopack scoped to this app when other projects have lockfiles
  // higher in the Documents tree.
  turbopack: {
    root: process.cwd(),
  },
  allowedDevOrigins: ["192.168.1.8"],
  serverExternalPackages: ["ably"],
  logging: {
    browserToTerminal: "error",
    serverFunctions: false,
  },
  cacheComponents: true,
  // Keep the existing prefetch behavior for other routes during this upgrade.
  partialPrefetching: false,
  // Cache Components enables prerender source maps by default. Keeping them
  // disabled prevents static-generation workers from retaining source-map
  // data while rendering the production catalog.
  enablePrerenderSourceMaps: false,
  cacheLife: {
    // Catalog entities only change when an editorial/data publish runs, and
    // every publish path already invalidates the exact tags it touched
    // (publishCatalogPayload fans out `country:<slug>`, `university:<slug>`,
    // `course-programs:<slug>`, ... via scripts/lib/trigger-revalidate).
    //
    // So there is no reason to refresh on a timer: a time-based revalidate
    // just re-runs every catalog query on a schedule and re-renders pages
    // whose content did not change. That timer was regenerating ~586 pages an
    // hour and was the single largest source of steady database load.
    //
    // Tag invalidation is the ONLY refresh path: a publish expires exactly
    // the entity tags it touched (university:<slug>, program:<slug>, ...), and
    // nothing refreshes on a timer. `revalidate` is a year and `expire` is
    // deliberately omitted, which Next treats as INFINITE_CACHE. `expire` must
    // stay omitted (or exceed `revalidate`) or Next rejects the config.
    // Not-found lookups are the one exception: slug readers shorten their own
    // miss entries via CATALOG_MISS_CACHE_LIFE (lib/data/catalog.ts).
    catalog: {
      stale: 300,
      revalidate: 60 * 60 * 24 * 365,
    },
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "15mb",
    },
    // Catalog pages retain substantial database-backed render state. Render
    // one page at a time per worker to keep peak heap below Next's isolated
    // worker limit while still using multiple workers.
    staticGenerationMaxConcurrency: 1,
  },
  async redirects() {
    return [
      {
        // Preserve the old B.F.Sc. recognition URL after the slug punctuation changed.
        source: "/tnjfu-bf-sc-bachelor-of-fisheries-science-recognition",
        destination: "/tnjfu-b-f-sc-bachelor-of-fisheries-science-recognition",
        permanent: true,
      },
      {
        source: "/universities/:slug([^/]+)",
        destination: "/university/:slug",
        permanent: true,
      },
      {
        // A site-restricted search still shows this dead URL as Google's
        // top pick for our Vietnam content, ahead of the live hub page —
        // it's carrying real authority/backlink signal. Route that signal
        // to /mbbs-in-vietnam (the actual head-term hub, currently stuck at
        // position ~27 for "mbbs in vietnam") rather than a single blog
        // post, since hub intent matches the dead URL's "A to Z guide"
        // framing more closely.
        source: "/mbbs-in-vietnam-a-to-z-guide-for-indian-students-2025",
        destination: "/mbbs-in-vietnam",
        permanent: true,
      },
      {
        source: "/free-mbbs-abroad-counselling-for-indian-students",
        destination: "/free-mbbs-in-abroad-for-indian-students",
        permanent: true,
      },
      // Duplicate catalogue records merged 2026-07-27 — see
      // scripts/apply-media-enrichment.ts commit history / media-enrichment audit
      // for background. Each pair covers the university page (with its 4 section
      // suffixes) and the program page (with its 4 section suffixes).
      ...["", "-student-life", "-programs", "-hostel", "-faq"].map((suffix) => ({
        source: `/university/seu-georgian-national-university${suffix}`,
        destination: `/university/georgian-national-university-seu${suffix}`,
        permanent: true,
      })),
      ...["", "-eligibility", "-recognition", "-admissions", "-fees"].map((suffix) => ({
        source: `/mbbs-in-seu-georgian-national-university${suffix}`,
        destination: `/mbbs-in-georgian-national-university-seu${suffix}`,
        permanent: true,
      })),
      ...["", "-student-life", "-programs", "-hostel", "-faq"].map((suffix) => ({
        source: `/university/east-european-university-eeu${suffix}`,
        destination: `/university/east-european-university${suffix}`,
        permanent: true,
      })),
      ...["", "-eligibility", "-recognition", "-admissions", "-fees"].map((suffix) => ({
        source: `/mbbs-in-east-european-university-eeu${suffix}`,
        destination: `/mbbs-in-east-european-university${suffix}`,
        permanent: true,
      })),
      ...["", "-student-life", "-programs", "-hostel", "-faq"].map((suffix) => ({
        source: `/university/asian-international-university${suffix}`,
        destination: `/university/asian-medical-institute${suffix}`,
        permanent: true,
      })),
      ...["", "-eligibility", "-recognition", "-admissions", "-fees"].map((suffix) => ({
        source: `/mbbs-in-asian-international-university${suffix}`,
        destination: `/mbbs-in-asian-medical-institute${suffix}`,
        permanent: true,
      })),
    ];
  },
  async rewrites() {
    // Markdown views and `Accept: text/markdown` negotiation for AI agents
    // (lib/agent-discovery.ts, rendered by lib/agent-markdown.ts).
    return getMarkdownRewrites();
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      // RFC 8288 discovery links for agents on the home page.
      getHomeLinkHeaderRule(),
      {
        source: "/admin/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-store, max-age=0",
          },
        ],
      },
      {
        source: "/login",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-store, max-age=0",
          },
        ],
      },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media.studentstraffic.com",
        pathname: "/images/owned/v1/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "flagcdn.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "i.pravatar.cc",
      },
      {
        protocol: "https",
        hostname: "randomuser.me",
      },
      {
        protocol: "https",
        hostname: "api.dicebear.com",
      },
      {
        protocol: "https",
        hostname: "www.google.com",
        pathname: "/s2/favicons**",
      },
      ...mediaHostnames.map((hostname) => ({
        protocol: "https" as const,
        hostname,
      })),
    ],
  },
};

export default nextConfig;
