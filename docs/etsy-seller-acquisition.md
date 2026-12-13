# Etsy seller acquisition — prepared, not published

Two Search campaign drafts. No campaign creation or spend authorized through the connector in this change. Existing campaigns remain unchanged. The connected AdKit allowance is exhausted; do not retry until access is restored. Admin SEO market research supports separate Etsy cluster using the existing DataForSEO owner-confirmed measurement workflow.

- TR: 150 TRY/day proposed; Turkey, Turkish; /tr/etsy-saticilari.
- EN: 10 USD/day equivalent proposed, in Ads account currency; US and UK initially; /etsy-sellers. Expand countries only after actual conversion data.
- Search only, presence-based location targeting. Disable Display expansion and Search partners initially. Exact and phrase match only, no broad Etsy brand targeting or DKI. Negative exact [etsy] blocks pure navigation, not seller-intent queries.
- Ads avoid the Etsy trademark in the headline/description; landing page identifies audience and independence. No official Etsy affiliation or unverified product-preservation promise.
- Before activation: measure actual demand/CPC for each country; verify account currency, conversion events (verified signup and completed first purchase), landing URL 200 and policy review. Start with capped Maximize Clicks if purchase history is insufficient; set CPC cap based on measured data, not an invented benchmark. Switch toward conversion bidding only with trustworthy conversion data.
- Do not include product listing SEO, tag-generator, ready-to-sell digital product, automatic Etsy import, or dedicated mockup generator claims. Image concepts and editing are supported, exact product preservation is not guaranteed.

See src/lib/etsy-seller-campaign.ts for campaign names, groups, keyword candidates, RSA copy and negatives. Metrics are not measured yet. Google Ads review and account configuration remain separate.

The existing authenticated SEO cron supports a fixed one-time Etsy measurement for Turkey, US, UK and worldwide. DataForSEO live list price $0.09 per call, four requests expected $0.36 (review cap $0.40; stop on missing/invalid receipt, no retries). Requires explicit production config for this batch and expires; no ads launched. Worldwide results omit location per official API docs, not a sum of overlapping country volumes.
