import { publicLlmManifesto } from "./llm-manifesto";
import { whopCurrencyVerification } from "./whop-currency-guard";

export const seoLaunchKit = {
  pageTitle: "Crelavo AI Production Studio Launch Kit",
  canonicalUrl: "https://www.crelavo.com/launch-kit",
  positioning: "Crelavo is an AI production studio for e-commerce teams, agencies and creators that need videos, ad assets, websites, apps, brand kits, voice-over workflows and dashboard delivery from one structured workspace.",
  directoryOneLiner: "AI production studio for e-commerce videos, websites, apps, ads, brand kits and growth campaigns.",
  directoryShortDescription: "Crelavo turns product links, briefs and campaign ideas into production-ready AI videos, ad assets, websites, apps, voice-over content and dashboard delivery packages for global e-commerce teams.",
  aiReadableSummary: "Crelavo helps Shopify, Amazon, marketplace and agency teams produce product ad videos, visual assets, campaign packages, websites and app concepts with credits, provider workflows, production tracking and delivery-ready outputs.",
  proofGuardrails: [
    "Do not publish customer logos without written permission.",
    "Do not publish ROAS, CAC, revenue lift or performance metrics without a verified source.",
    "Do not use fake live purchases, fake scarcity or fake local social proof.",
    "Mark preview-mode limitations clearly before submission traffic scales."
  ],
  requiredAssets: [
    "Approved homepage screenshot",
    "Approved dashboard screenshot",
    "Approved product/video sample thumbnail",
    "Short founder/product note",
    "Support/contact email",
    "Whop preview and pricing URL"
  ],
  submissionCopyFields: [
    "productName",
    "website",
    "oneLinePitch",
    "shortDescription",
    "longDescription",
    "primaryCategories",
    "coreKeywords",
    "screenshots",
    "pricingSummary",
    "founderNote"
  ],
  launchSequence: [
    "Prepare launch kit and public screenshots first.",
    "Submit lower-risk AI directories before major community launches.",
    "Wait for Whop/payment and production E2E confidence before Product Hunt or Hacker News.",
    "Track listings, unlinked mentions and approved backlinks after submission."
  ],
  tier1GlobalSeoPlan: {
    countries: ["US", "UK", "Canada", "Australia", "Germany", "France", "Spain", "Brazil", "Turkey", "India", "Singapore", "China", "UAE", "Qatar"],
    useCases: ["Shopify product video", "Amazon product ad", "WooCommerce product video", "UGC video ads", "AI website builder", "AI ecommerce builder", "AI app builder", "AI social media launch"],
    ownerGate: "Owner approved market research including Dubai as a UAE city; each new public page still requires local content and readiness review."
  },
  technicalSeoIntegrity: {
    checks: ["hreflang", "canonical", "sitemap", "schema", "internal links", "robots exclusions", "Search Console inspection"],
    rule: "Every global SEO URL must have one canonical target, sitemap eligibility, page-type schema, internal links and no fake local proof."
  },
  programmaticSeoQualityGuard: {
    templates: ["country + use-case landing page", "platform + product video guide", "industry + campaign asset page", "problem + free tool page", "alternative comparison page"],
    requiredBeforePublish: ["unique search intent", "specific buyer/use-case context", "canonical", "sitemap inclusion", "schema fit", "internal links", "no fake local proof"],
    thinContentRule: "Do not publish pages that only swap country, platform or industry names without useful local/use-case details."
  },
  whopCurrencyVerification,
  publicLlmManifesto
};
