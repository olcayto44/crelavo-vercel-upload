const siteUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "https://crelavo.com").trim().replace(/\/$/, "");

export function PricingStructuredData() {
  const offers = [
    {
      "@type": "Offer",
      name: "Crelavo Pro monthly",
      description: "Card required for 24-hour Pro preview; $9.99 every 30 days thereafter unless cancelled before renewal. Production credits are separate.",
      price: 9.99,
      priceCurrency: "USD",
      availability: "https://schema.org/OnlineOnly",
      url: `${siteUrl}/pricing#clp`,
      category: "Subscription",
      priceSpecification: { "@type": "PriceSpecification", price: 9.99, priceCurrency: "USD", billingDuration: "P30D" }
    }
  ];

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${siteUrl}/pricing#webpage`,
        url: `${siteUrl}/pricing`,
        name: "Crelavo Pro pricing",
        description: "Card-required 24-hour Pro preview; $9.99/month thereafter unless cancelled. Production credits are separate.",
        isPartOf: { "@id": `${siteUrl}/#website` },
        mainEntity: { "@id": `${siteUrl}/pricing#offer-catalog` },
        inLanguage: "en-US"
      },
      {
        "@type": "OfferCatalog",
        "@id": `${siteUrl}/pricing#offer-catalog`,
        name: "Crelavo Pro plans",
        url: `${siteUrl}/pricing`,
        lowPrice: 9.99,
        highPrice: 9.99,
        offerCount: 1,
        priceCurrency: "USD",
        itemListElement: offers
      }
    ]
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />;
}
