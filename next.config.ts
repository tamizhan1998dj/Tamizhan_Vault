import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// Extract Supabase origin if configured so CSP permits storage/auth requests
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
let supabaseOrigin = "";
let supabaseWsOrigin = "";
if (supabaseUrl) {
  try {
    const parsed = new URL(supabaseUrl);
    supabaseOrigin = parsed.origin;
    supabaseWsOrigin = parsed.origin.replace(/^https:/, "wss:").replace(/^http:/, "ws:");
  } catch {
    supabaseOrigin = "";
  }
}

const connectSrc = [
  "'self'",
  supabaseOrigin,
  supabaseWsOrigin,
  "https://*.supabase.co",
  "wss://*.supabase.co",
]
  .filter(Boolean)
  .join(" ");

const imgSrc = [
  "'self'",
  "data:",
  "blob:",
  supabaseOrigin,
  "https://*.supabase.co",
]
  .filter(Boolean)
  .join(" ");

const frameSrc = [
  "'self'",
  "blob:",
  supabaseOrigin,
  "https://*.supabase.co",
]
  .filter(Boolean)
  .join(" ");

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src ${imgSrc}`,
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src ${connectSrc}`,
  `frame-src ${frameSrc}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspDirectives },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    unoptimized: false,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/sign/**",
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
