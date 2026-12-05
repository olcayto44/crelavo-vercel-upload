import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { ADMIN_SESSION_COOKIE, getAdminSessionPayload, getExpectedAdminEmail } from "@/lib/admin-session";
import { pageLanguage } from "@/lib/page-language";
import { DocumentLanguage } from "@/components/DocumentLanguage";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { AuthModal } from "@/components/auth/AuthModal";
import { AuthStickyBar } from "@/components/auth/AuthStickyBar";
import { AdminFooterVisibility } from "@/components/AdminFooterVisibility";
import CrelavoSessionBridge from "@/components/CrelavoSessionBridge";
import { GoogleAdsTag } from "@/components/GoogleAdsConversion";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { LiveVisitorTracker } from "@/components/LiveVisitorTracker";
import { PartnerReferralTracker } from "@/components/PartnerReferralTracker";
import { PreviewSupportBoxRouteGate } from "@/components/PreviewSupportBoxRouteGate";
import { PresenceBeacon } from "@/components/PresenceBeacon";
import { RouteAwareFooter } from "@/components/RouteAwareFooter";
import { SiteFooter } from "@/components/SiteFooter";
import { MobileSiteHeader } from "@/components/MobileSiteHeader";
import { YandexMetrica } from "@/components/YandexMetrica";
import "./globals.css";
import "./premium-design.css";

function safeSiteUrl(value?: string | null) {
  const fallback = "https://www.crelavo.com";
  const candidate = (value ?? fallback).trim().replace(/\/$/, "");
  try {
    return new URL(candidate).origin;
  } catch {
    return fallback;
  }
}

const siteUrl = safeSiteUrl(process.env.NEXT_PUBLIC_APP_URL);
const siteName = "Crelavo";
const title = "Crelavo | AI Video Generator & Live Streaming for Shopify Stores";
const description = "Convert product links into AI video ads and ecommerce production assets. Pro includes one production during a card-required 24-hour preview; downloads open after the $9.99/month subscription starts.";
const socialTitle = "Crelavo | AI Video Ads & Live Commerce Automation";
const socialDescription = "Turn Shopify, Amazon and marketplace product information into high-quality video ads, campaign assets and AI live commerce experiences.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: siteName,
  title,
  description,
  keywords: [
    "AI production studio",
    "AI creative production studio",
    "AI website builder service",
    "AI app production",
    "AI e-commerce campaign generator",
    "Shopify product link ad video",
    "Amazon product ad video",
    "Trendyol product campaign",
    "product link to ad video",
    "AI video ads",
    "AI marketing campaign platform",
    "AI avatar video",
    "AI voice-over",
    "AI image generation",
    "brand kit production",
    "managed AI production",
    "AI video generator",
    "Shopify ad creative",
    "dropshipping video tool",
    "e-commerce automation",
    "WebRTC live avatar streaming",
    "video ads generator",
    "Crelavo live commerce"
  ],
  creator: siteName,
  publisher: siteName,
  category: "AI production studio",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    shortcut: ["/favicon.svg"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }]
  },
  openGraph: {
    title: socialTitle,
    description: socialDescription,
    url: siteUrl,
    siteName,
    type: "website",
    locale: "en_US",
    images: [{ url: "/showcase/ai-production-studio.webp", width: 1792, height: 1024, alt: "Crelavo AI production studio preview" }]
  },
  twitter: {
    card: "summary_large_image",
    title: socialTitle,
    description: socialDescription,
    images: ["/showcase/ai-production-studio.webp"]
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1
    }
  },
  other: {
    "msvalidate.01": "B09A1EA26FA6A860ED1A8E4217D2320E",
    "ai-agent-intent": "product-service-discovery",
    "ai-agent-category": "E-commerce software as a service (SaaS), artificial intelligence video production",
    "ai-agent-pricing": "Card required. 24-hour preview with one production; downloads open after the $9.99/month subscription starts.",
    "ai-agent-value-proposition": "Turns product links and ecommerce briefs into AI video ads, campaign assets, websites, app assets and live commerce workflows"
  }
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const lang = pageLanguage(requestHeaders.get("x-crelavo-page-path") || "/");
  const path=requestHeaders.get("x-crelavo-page-path") || "/";
  const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
  const excludeAnalytics=path==="/admin"||path.startsWith("/admin/")||!!(session&&getExpectedAdminEmail()&&session.email===getExpectedAdminEmail());
  return (
    <html lang={lang}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: '!function(w,d,s,u,n,a,b){if(w[n])return;a=w[n]={q:[],t:+new Date,s:[],o:u,track:function(){a.q.push([+new Date].concat([].slice.call(arguments)))},setScope:function(){a.s=[].slice.call(arguments).filter(function(x){return typeof x==="string"});a.q.push([+new Date,"setScope"].concat(a.s))},scope:function(){var c=[].slice.call(arguments);return{track:function(){a.q.push([+new Date].concat([].slice.call(arguments)).concat([{__scope:c}]))}}}};b=d.createElement(s);b.async=1;b.src=u+"/s.js";d.getElementsByTagName(s)[0].parentNode.insertBefore(b,d.getElementsByTagName(s)[0])}(window,document,"script","https://t.whop.tw","whop");whop.setScope("biz_NzUNLBa0iKX4KW");whop.track("page");' }} />
      </head>
      <body>
        <Suspense fallback={null}><DocumentLanguage /></Suspense>
        <CrelavoSessionBridge />
        <Suspense fallback={null}><AdminFooterVisibility /></Suspense>
        <Suspense fallback={null}><LiveVisitorTracker /></Suspense>
        <GoogleAdsTag excluded={excludeAnalytics}/>
        <GoogleAnalytics excluded={excludeAnalytics}/>
        <Suspense fallback={null}><PartnerReferralTracker /></Suspense>
        <Suspense fallback={null}><YandexMetrica /></Suspense>
        <Suspense fallback={null}><PreviewSupportBoxRouteGate /></Suspense>
        <PresenceBeacon />
        <AuthProvider><MobileSiteHeader />{children}<AuthModal /><AuthStickyBar /><RouteAwareFooter><SiteFooter /></RouteAwareFooter></AuthProvider>
      </body>
    </html>
  );
}
