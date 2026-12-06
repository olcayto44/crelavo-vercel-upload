import { validateGoogleAdsPurchase } from "../src/lib/google-ads-data-manager.ts";

// Run only in an authorized server environment with the existing service
// account credential injected securely. This never ingests a conversion.
const serviceAccountJson = process.env.GA4_SERVICE_ACCOUNT_JSON;
if (!serviceAccountJson) {
  console.error("Data Manager validation: GA4_SERVICE_ACCOUNT_JSON not available in this environment");
  process.exitCode = 1;
} else {
  try {
    const result = await validateGoogleAdsPurchase({
      transactionId: "pay_validation_only_" + Date.now(),
      eventTimestamp: new Date(Date.now()-60000).toISOString(),
      valueUsd: 1,
      adUserDataConsent: true, // synthetic validation payload, no customer data
      adPersonalizationConsent: false,
      gclid: "validation_only_not_a_real_click",
    }, {
      serviceAccountJson,
      customerId: "7752226156",
      conversionActionId: "7748579258",
    });
    console.log(JSON.stringify({ ...result, mode: "validateOnly", ingested: false }));
    if (result.warningCount) process.exitCode = 2;
  } catch (error) {
    console.error("Data Manager validation failed:", error instanceof Error && /^google_(oauth|datamanager)_http_\d+$/.test(error.message) ? error.message : "configuration_or_transport_error");
    process.exitCode = 1;
  }
}
