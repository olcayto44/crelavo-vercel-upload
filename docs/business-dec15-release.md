# Crelavo Business

The release branch starts at 5448a0c7. Keep unrelated main-branch changes separate.
Use the exact release commit in Vercel. Check the preview first and promote that deployment.
Run `node scripts/business-public-check.mjs https://www.crelavo.com` after promotion.
Retain the previous deployment for rollback.

## Public offers

The seven service pages and /business use src/lib/ecommerce-creative-packages.ts.
The default contact path is an email inquiry. For a direct Whop link, verify the product,
recurring USD price and interval in Whop first. Set WHOP_BUSINESS_<PLAN>_<CYCLE>_PLAN_ID
and WHOP_BUSINESS_<PLAN>_<CYCLE>_PRICE_CENTS for the same offer. Rebuild after changes.
These are operator assertions. They do not fetch or verify the live price at checkout.
Do not reuse credit product IDs. A direct link does not activate an order in the dashboard.

| Plan | MONTHLY cents | ANNUAL cents |
| --- | ---: | ---: |
| STARTER | 9900 | 95040 |
| GROWTH | 19900 | 191040 |
| PREMIUM | 34900 | 250000 |

## Managed service pilot

The inherited order, revision, reference, delivery and managed checkout pilot remains
restricted to the original test project. No production database, credit webhook or
automated fulfillment changes are included. The SQL files are reference scripts,
not an ordered migration. Review existing entitlements, storage policies, payment
journal and RPC dependencies before applying any SQL. Reconcile historic pricing
separately. Never apply the new Premium price to historic payments.
