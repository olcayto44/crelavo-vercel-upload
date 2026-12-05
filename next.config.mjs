import { existsSync } from "node:fs";
import { join } from "node:path";
/** @type {import('next').NextConfig} */
const isDevelopment = process.env.NODE_ENV === "development";
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Content-Security-Policy", value: "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.googletagmanager.com https://www.google-analytics.com https://*.googleadservices.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; font-src 'self' data: https:; connect-src 'self' https: wss:; frame-src 'self' https:; form-action 'self' https://whop.com https://*.whop.com; upgrade-insecure-requests" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "X-Robots-Tag", value: "index, follow" }
];

const privateRouteHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "Cache-Control", value: "no-store" }
];

// Build-time availability: only expose the gallery once all four approved files exist.
const websiteArtFiles = ["website-builder-hero.webp", "business-website-concept.webp", "online-store-concept.webp", "creative-portfolio-concept.webp"];
const websiteArtReady = websiteArtFiles.every(file => existsSync(join(process.cwd(), "public", "category-art", "website", file)));

const categoryArtIds = ["saas","mobile_app","video","talking_video","documentary","animation","music_video","drama","cinematic_video","video_clipping","video_tools","campaign","ad_score_checker","campaign_calendar","ai_agent","localization","cultural_localization","live_sales_agent","avatar","lip_sync","voice_clone","visual_clone","virtual_model_studio","image","brand_kit","document_pack","anime_short_film","animal_video","nature_video","planet_space_video","drone_video","stickman_animation","crelavo_academy","community_showcase"];
const availableCategoryArt = categoryArtIds.filter(id => existsSync(join(process.cwd(),"public","category-art",id.replaceAll("_","-")+"-hero.webp")));
const nextConfig = {
  env: { CRELAVO_WEBSITE_ART_READY: websiteArtReady ? "1" : "0", CRELAVO_CATEGORY_ART_IDS: availableCategoryArt.join(",") },
  serverExternalPackages: ["ffmpeg-static", "geoip-lite"],
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/ffmpeg-static/**/*", "./node_modules/geoip-lite/data/**/*"]
  },
  experimental: {
    serverActions: { allowedOrigins: [] }
  },
  async redirects() {
    return [
      { source: "/categories-Categories", destination: "/categories", permanent: true },
      { source: "/showcase/ass/videos/:id", destination: "/showcase/videos/:id", permanent: true },
      { source: "/alternatives/crelavo-vs-creatify", destination: "/alternatives/creatify-alternative", permanent: true }
    ];
  },
  async headers() {
    // React/Turbopack debugging needs eval only on the local development server.
    // Production retains the original strict policy without unsafe-eval.
    const environmentHeaders = securityHeaders.map((header) => {
      if (!isDevelopment || header.key !== "Content-Security-Policy") return header;
      return { ...header, value: header.value
        .replace("script-src 'self'", "script-src 'self' 'unsafe-eval'")
        .replace("connect-src 'self'", "connect-src 'self' ws:")
        .replace("; upgrade-insecure-requests", "") };
    });
    return [
      {
        source: "/:path*",
        headers: environmentHeaders
      },
      // Only trusted, authenticated Studio tools may be embedded by Crelavo itself.
      // Public pages, authentication, payments and admin remain DENY.
      ...["/dashboard/website-draft","/dashboard/website-builder","/dashboard/studio-image-editor","/dashboard/studio-video-editor","/dashboard/studio-elements"].map(source=>({
        source,
        headers: environmentHeaders.filter(h=>["X-Frame-Options","Content-Security-Policy"].includes(h.key)).map(h=>({
          ...h,value:h.key==="X-Frame-Options"?"SAMEORIGIN":h.value.replace("frame-ancestors 'none'","frame-ancestors 'self'")
        }))
      })),
      // Business proposals remain unindexed until commercial acceptance.
      ...["","/tr","/de","/fr","/zh"].map(prefix=>({source:prefix+"/ecommerce-creative-packages",headers:[{key:"X-Robots-Tag",value:"noindex, follow"}]})),
      {
        source: "/admin/:path*",
        headers: privateRouteHeaders
      },
      {
        source: "/dashboard/:path*",
        headers: privateRouteHeaders
      },
      {
        source: "/live-sales-credits",
        headers: [{ key: "Cache-Control", value: "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0" }]
      },
      {
        source: "/dashboard/payment",
        headers: [{ key: "Cache-Control", value: "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0" }]
      },
      {
        source: "/api/:path*",
        headers: privateRouteHeaders
      },
      {
        source: "/auth/:path*",
        headers: privateRouteHeaders
      },
      {
        source: "/checkout/complete",
        headers: privateRouteHeaders
      },
      {
        source: "/checkout/complete/:path*",
        headers: privateRouteHeaders
      },
      {
        source: "/checkout/whop",
        headers: privateRouteHeaders
      },
      {
        source: "/checkout/whop/:path*",
        headers: privateRouteHeaders
      }
    ];
  }
};

export default nextConfig;
