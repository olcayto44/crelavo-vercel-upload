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
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.hailuoai.video", port: "", pathname: "/moss/prod/**", search: "" }],
  },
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
      // Consolidate public comparison pages on the canonical production host.
      // Keep the Vercel alias available for other application routes and preserve preview hosts.
      ...["", "/tr", "/de", "/fr", "/es", "/zh", "/ar", "/nl", "/it", "/el", "/ro", "/az"].map(prefix => ({
        source: prefix + "/alternatives/:path*",
        has: [{ type: "host", value: "crelavo\\.vercel\\.app" }],
        destination: "https://www.crelavo.com" + prefix + "/alternatives/:path*",
        permanent: true
      })),
      // Consolidate the indexed Business and Space Design public routes only.
      // Exact paths deliberately exclude the Space Studio preview and private/payment routes.
      ...[
        "/business",
        ...["tr", "de", "fr", "zh", "es", "ar", "nl", "it", "el", "ro", "az"].map(locale => "/" + locale + "/ecommerce-creative-packages"),
        "/ai-space-design", "/tr/ai-mekan-tasarimi",
        ...["de", "fr", "zh", "es", "ar", "nl", "it", "el", "ro", "az"].map(locale => "/" + locale + "/virtual-staging"),
        ...["restaurant-cafe", "retail-store", "office", "virtual-staging", "apartment", "villa", "living-room", "bedroom", "kitchen", "clothing-store", "supermarket", "showroom", "beauty-salon", "hotel", "factory", "warehouse", "school", "clinic", "garden", "terrace"].map(sector => "/ai-space-design/" + sector),
        ...["tr", "de", "fr", "zh", "es", "ar", "nl", "it", "el", "ro", "az"].flatMap(locale => ["restaurant-cafe","retail-store","office","virtual-staging","apartment","villa","living-room","bedroom","kitchen","clothing-store","supermarket","showroom","beauty-salon","hotel","factory","warehouse","school","clinic","garden","terrace"].map(sector => (locale === "tr" ? "/tr/ai-mekan-tasarimi/" : "/" + locale + "/virtual-staging/") + sector))
      ].map(path => ({
        source: path,
        has: [{ type: "host", value: "crelavo\\.vercel\\.app" }],
        destination: "https://www.crelavo.com" + path,
        permanent: true
      })),
      // Preserve locale and search intent for verified English-slug URL variants.
      { source: "/tr/ai-video-generator", destination: "/tr/yapay-zeka-video-uretici", permanent: true },
      { source: "/de/ai-video-generator", destination: "/de/ki-video-generator", permanent: true },
      { source: "/fr/ai-video-generator", destination: "/fr/generateur-video-ia", permanent: true },
      { source: "/es/ai-video-generator", destination: "/es/generador-de-videos-ia", permanent: true },
      { source: "/pt/ai-video-generator", destination: "/pt/gerador-de-video-ia", permanent: true },
      { source: "/it/ai-video-generator", destination: "/it/generatore-video-ia", permanent: true },
      { source: "/el/ai-video-generator", destination: "/el/dimiourgia-vinteo-ai", permanent: true },
      { source: "/ro/ai-video-generator", destination: "/ro/generator-video-ai", permanent: true },
      { source: "/az/ai-video-generator", destination: "/az/suni-intellekt-video-generatoru", permanent: true },
      // Search Console legacy malformed links (2026-12-21). Preserve intent without reopening retired or checkout routes.
      { source: "/growth-intelligence&niche=:niche", destination: "/growth-intelligence?niche=:niche", permanent: true },
      { source: "/-Home", destination: "/", permanent: true },
      { source: "/pricing-Credits", destination: "/pricing", permanent: true },
      { source: "/join-Assistant", destination: "/join", permanent: true },
      { source: "/contact-Contact", destination: "/contact", permanent: true },
      { source: "/zh/models/elevenlabs", destination: "/zh/ai-voice-over", permanent: true },
      // Retired model URLs reported by Search Console. Preserve locale and intent.
      { source: "/fr/models/elevenlabs", destination: "/fr/voix-off-ia", permanent: true },
      { source: "/tr/models/hailuo", destination: "/tr/yapay-zeka-video-uretici", permanent: true },
      { source: "/de/models/magi-2/api-pricing", destination: "/de/models/magi-2", permanent: true },
      { source: "/fr/models/magi-2/api-pricing", destination: "/fr/models/magi-2", permanent: true },
      { source: "/fr/models/magi-2/image-to-video", destination: "/fr/models/magi-2", permanent: true },
      { source: "/tr/models/minimax-image", destination: "/tr/yapay-zeka-gorsel-olusturucu", permanent: true },
      { source: "/fr/models/stability", destination: "/fr/generateur-image-ia", permanent: true },
      { source: "/de/models/magi-2/reference-to-video", destination: "/de/models/magi-2", permanent: true },
      { source: "/fr/models/openai-image", destination: "/fr/generateur-image-ia", permanent: true },
      { source: "/fr/models/minimax-image", destination: "/fr/generateur-image-ia", permanent: true },
      { source: "/zh/models/hailuo", destination: "/zh/ai-video-generator", permanent: true },
      { source: "/de/models/hailuo", destination: "/de/ki-video-generator", permanent: true },
      { source: "/de/models/minimax-image", destination: "/de/ki-bildgenerator", permanent: true },
      { source: "/zh/models/magi-2/prompt-guide", destination: "/zh/models/magi-2", permanent: true },
      { source: "/tr/models/magi-2/product-video", destination: "/tr/models/magi-2", permanent: true },
      { source: "/zh/models/stability", destination: "/zh/image", permanent: true },
      { source: "/zh/models/openai-image", destination: "/zh/image", permanent: true },
      { source: "/tr/models/magi-2/image-to-video", destination: "/tr/models/magi-2", permanent: true },
      ...["","/tr","/de","/fr","/zh","/en"].flatMap(prefix=>[
        ...[["magi2","magi-2"],["magi-2/text-to-video","magi-2"],["runway","runway-gen4.5"],["runway-gen-4.5","runway-gen4.5"],["wan","wan-2.2"],["wan22","wan-2.2"],["wan-2-2","wan-2.2"],["wan-2.2-turbo","wan-2.2"],["hey-gen","heygen"]].map(([oldId,id])=>({source:prefix+"/models/"+oldId,destination:(prefix==="/en"?"":prefix)+"/models/"+id,permanent:true})),
        ...(prefix==="/en"?[{source:"/en/models",destination:"/models",permanent:true},...["magi-2","runway-gen4.5","wan-2.2","heygen"].map(id=>({source:"/en/models/"+id,destination:"/models/"+id,permanent:true}))]:[])
      ]),
      { source: "/categories-Categories", destination: "/categories", permanent: true },
      { source: "/showcase/ass/videos/:id", destination: "/showcase/videos/:id", permanent: true },
      { source: "/alternatives/crelavo-vs-runway", destination: "/alternatives/runway-alternative", permanent: true },
      { source: "/alternatives/crelavo-vs-heygen", destination: "/alternatives/heygen-alternative", permanent: true },
      { source: "/alternatives/crelavo-vs-synthesia", destination: "/alternatives/synthesia-alternative", permanent: true },
      { source: "/alternatives/crelavo-vs-creatify", destination: "/alternatives/creatify-alternative", permanent: true },
      { source: "/alternatives/crelavo-vs-pippit", destination: "/alternatives/pippit-alternative", permanent: true },
      { source: "/alternatives/crelavo-vs-luma", destination: "/alternatives/luma-alternative", permanent: true },
      { source: "/alternatives/crelavo-vs-provid-ai", destination: "/alternatives/provid-ai-alternative", permanent: true }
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
      {
        source: "/ai-space-design/preview",
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }]
      },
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
