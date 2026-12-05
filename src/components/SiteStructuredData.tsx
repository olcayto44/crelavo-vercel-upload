const siteUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "https://crelavo.com").trim().replace(/\/$/, "");

const coreProductionPaths = [
  { name: "AI Product Video Generator", url: `${siteUrl}/ai-product-video-generator`, description: "Product links, briefs and ad ideas into campaign-ready product video workflows." },
  { name: "AI Ad Performance Score Checker", url: `${siteUrl}/ai-ad-performance-score-checker`, description: "Score hooks, CTA clarity and creative weaknesses before spending production credits." },
  { name: "AI Virtual Model Studio", url: `${siteUrl}/ai-virtual-model-studio`, description: "Create model-style ecommerce visuals for fashion, jewelry, beauty and catalog campaigns." },
  { name: "AI Cultural Localization", url: `${siteUrl}/ai-cultural-localization`, description: "Adapt hooks, scripts, CTA and buyer psychology for country-specific markets." },
  { name: "AI Website Builder", url: `${siteUrl}/ai-website-builder`, description: "Plan and deliver landing pages, websites and source handoff packages." },
  { name: "Crelavo Pro trial", url: `${siteUrl}/pricing`, description: "Start a 24-hour Pro trial for $0, then continue at $9.99/month or $99/year unless cancelled in the customer portal." }
];

export function SiteStructuredData() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: "Crelavo",
        url: siteUrl,
        description: "AI production studio for websites, apps, e-commerce product campaigns, ad videos, avatars, visuals, voice and AI + human QA delivery.",
        slogan: "From idea to production. From product link to campaign.",
        foundingDate: "2026",
        areaServed: "Worldwide",
        knowsAbout: [
          "AI video generation",
          "AI website production",
          "AI app production",
          "Ecommerce campaign production",
          "Product video ads",
          "AI ad scoring",
          "Cultural localization",
          "Virtual model visuals",
          "Voice-over production",
          "Human quality assurance"
        ],
         sameAs: [
           "https://www.instagram.com/crelavohq/",
           "https://www.youtube.com/@crelavohq",
           "https://x.com/crelavohq",
            "https://www.linkedin.com/company/crelavo/",
            "https://www.reddit.com/user/crelavo/"
          ]
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: "Crelavo",
        url: siteUrl,
        publisher: { "@id": `${siteUrl}/#organization` },
        inLanguage: "en-US",
        about: { "@id": `${siteUrl}/#app` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/categories?query={search_term_string}`,
          "query-input": "required name=search_term_string"
        }
      },
      {
        "@type": "WebPage",
        "@id": `${siteUrl}/#homepage`,
        url: siteUrl,
        name: "Crelavo AI Production Studio",
        description: "Create videos, websites, ads and campaign assets from one AI workspace with AI speed and human quality assurance.",
        isPartOf: { "@id": `${siteUrl}/#website` },
        about: { "@id": `${siteUrl}/#app` },
        primaryImageOfPage: { "@id": `${siteUrl}/#primary-image` },
        inLanguage: "en-US",
        mainEntity: { "@id": `${siteUrl}/#app` },
        potentialAction: [
          { "@type": "BuyAction", target: "/pricing#clp", name: "Start free 24-hour trial" },
          { "@type": "AssessAction", target: `${siteUrl}/free-tools/ad-performance-score-checker`, name: "Score an ad for free" },
          { "@type": "ViewAction", target: `${siteUrl}/pricing`, name: "View Crelavo Pro trial pricing" }
        ]
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${siteUrl}/#app`,
        name: "Crelavo",
        alternateName: "Crelavo AI Production Studio",
        applicationCategory: ["BusinessApplication", "MultimediaApplication", "DesignApplication"],
        operatingSystem: "Web",
        browserRequirements: "Requires a modern web browser",
        url: siteUrl,
        provider: { "@id": `${siteUrl}/#organization` },
        audience: [
          { "@type": "Audience", audienceType: "Ecommerce teams" },
          { "@type": "Audience", audienceType: "Creators" },
          { "@type": "Audience", audienceType: "Agencies" },
          { "@type": "Audience", audienceType: "Business owners" }
        ],
        featureList: [
          "AI product video generation",
          "AI website builder workflows",
          "AI app production workflows",
          "AI ecommerce campaign planning",
          "AI ad performance scoring",
          "AI virtual model visuals",
          "AI cultural localization",
          "AI voice-over and dubbing",
          "AI brand kit production",
          "Source ZIP, README and revision tracking",
          "Dashboard delivery and production access",
          "AI + human quality assurance"
        ],
        description: "AI-powered e-commerce product video workspace. Start a 24-hour Pro trial for $0, make one production, then continue at $9.99/month or $99/year unless cancelled in the customer portal.",
        softwareHelp: `${siteUrl}/api-documentation`,
        screenshot: `${siteUrl}/showcase/ai-production-studio.webp`,
        offers: {
          "@type": "AggregateOffer",
          url: `${siteUrl}/pricing`,
          priceCurrency: "USD",
          availability: "https://schema.org/OnlineOnly",
lowPrice: 9.99,
           highPrice: 99,
           offerCount: 2
        }
      },
      {
        "@type": "Product",
        "@id": `${siteUrl}/#product`,
        name: "Crelavo AI Product Video Generator",
        brand: { "@id": `${siteUrl}/#organization` },
        category: "AI-powered e-commerce product video ad generator for Shopify and Amazon",
        image: `${siteUrl}/showcase/ai-production-studio.webp`,
        description: "Crelavo is an AI-powered e-commerce product video workspace for Shopify and Amazon sellers, with a 24-hour Pro trial, production access and dashboard delivery.",
        audience: { "@type": "Audience", audienceType: "Shopify, Amazon, ecommerce and agency teams" },
        offers: {
          "@type": "AggregateOffer",
          url: `${siteUrl}/pricing`,
          priceCurrency: "USD",
lowPrice: 9.99,
           highPrice: 99,
           offerCount: 2,
          availability: "https://schema.org/OnlineOnly"
        }
      },
      {
        "@type": "ImageObject",
        "@id": `${siteUrl}/#primary-image`,
        url: `${siteUrl}/showcase/ai-production-studio.webp`,
        contentUrl: `${siteUrl}/showcase/ai-production-studio.webp`,
        name: "Crelavo AI production studio dashboard preview",
        caption: "Crelavo AI production studio for ecommerce product videos, campaign assets and dashboard delivery.",
        width: 1792,
        height: 1024,
        representativeOfPage: true
      },
      {
        "@type": "Service",
        "@id": `${siteUrl}/#production-service`,
        name: "AI + Human QA creative production service",
        serviceType: "AI production studio",
        provider: { "@id": `${siteUrl}/#organization` },
        areaServed: "Worldwide",
        audience: { "@type": "Audience", audienceType: "Ecommerce teams, creators, agencies and businesses" },
        description: "Crelavo turns product links, campaign ideas and business briefs into videos, websites, apps, visual assets, voice-over content and delivery-ready production packages.",
        offers: { "@type": "Offer", url: `${siteUrl}/pricing`, priceCurrency: "USD", availability: "https://schema.org/OnlineOnly" }
      },
      {
        "@type": "ItemList",
        "@id": `${siteUrl}/#core-production-paths`,
        name: "Core Crelavo production paths",
        itemListElement: coreProductionPaths.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: item.url,
          name: item.name,
          description: item.description
        }))
      }
    ]
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({"@context":schema["@context"],"@graph":schema["@graph"].filter(node=>node["@type"]==="Organization"||node["@type"]==="WebSite").map(node=>{const {about,potentialAction,...rest}=node;return rest;})}).replace(/</g,"\\u003c") }} />;
}
