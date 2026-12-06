import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { buildGoogleAdsPurchaseRequest, validateGoogleAdsPurchase } from "../src/lib/google-ads-data-manager.ts";

const purchase = { transactionId: "pay_test_only_123", eventTimestamp: new Date(Date.now()-60000).toISOString(),
  valueUsd: 19.99, adUserDataConsent: true, adPersonalizationConsent: false, gclid: "mock_test_click" };
const config = { customerId: "7752226156", conversionActionId: "7748579258" };
const request = buildGoogleAdsPurchaseRequest(purchase, config.customerId, config.conversionActionId);
assert.equal(request.validateOnly, true);
assert.deepEqual(request.destinations[0].loginAccount, {accountType: 'GOOGLE_ADS', accountId: config.customerId});
assert.equal(request.events[0].currency, "USD");
assert.equal(request.events[0].conversionValue, 19.99);
assert.equal(request.events[0].transactionId, purchase.transactionId);
assert.equal(request.events[0].consent.adPersonalization, "CONSENT_DENIED");
assert.throws(() => buildGoogleAdsPurchaseRequest({...purchase, valueUsd: 0}, config.customerId, config.conversionActionId));
assert.throws(() => buildGoogleAdsPurchaseRequest({...purchase, adUserDataConsent: false}, config.customerId, config.conversionActionId));
assert.throws(() => buildGoogleAdsPurchaseRequest({...purchase, gclid: undefined}, config.customerId, config.conversionActionId));
assert.throws(() => buildGoogleAdsPurchaseRequest({...purchase, wbraid: "other_click"}, config.customerId, config.conversionActionId));
assert.throws(() => buildGoogleAdsPurchaseRequest({...purchase, transactionId: "not_a_payment"}, config.customerId, config.conversionActionId));
assert.throws(() => buildGoogleAdsPurchaseRequest({...purchase, eventTimestamp: "not-a-date"}, config.customerId, config.conversionActionId));

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const serviceAccountJson = JSON.stringify({ type: "service_account", client_email: "test@example.iam.gserviceaccount.com", private_key: privateKey.export({ type:"pkcs8",format:"pem" }) });
let calls = 0;
const fetcher: typeof fetch = async (url, init) => {
  calls++;
  if (calls === 1) {
    assert.equal(String(url), "https://oauth2.googleapis.com/token");
    const body = new URLSearchParams(String(init?.body));
    const claims = JSON.parse(Buffer.from(body.get("assertion")!.split(".")[1], "base64url").toString());
    assert.equal(claims.scope, "https://www.googleapis.com/auth/datamanager");
    return Response.json({ access_token: "mock_token" });
  }
  assert.equal(String(url), "https://datamanager.googleapis.com/v1/events:ingest");
  assert.equal(JSON.parse(String(init?.body)).validateOnly, true);
  return Response.json({ requestId: "mock_request" });
};
const result = await validateGoogleAdsPurchase(purchase, {...config,serviceAccountJson},fetcher);
assert.equal(calls, 2);
assert.equal(result.validated,true);
assert.equal(result.requestId,"mock_request");
console.log("Data Manager purchase validation smoke: PASS (mock network only)");
