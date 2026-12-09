import { buildVerifiedReturnAttribution } from "../src/lib/whop-return-ad-attribution.ts";
import { verifiedWhopPurchase, whopReportedMoney, whopReportedNetMoney } from "../src/lib/whop-verified-revenue.ts";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { buildGoogleAdsPurchaseRequest, validateGoogleAdsPurchase, googleAdsDiagnosticCode } from "../src/lib/google-ads-data-manager.ts";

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

assert.equal(await googleAdsDiagnosticCode(Response.json({error:{status:"PERMISSION_DENIED",message:"private information",details:[{"@type":"type.googleapis.com/google.rpc.ErrorInfo",reason:"SERVICE_DISABLED",metadata:{consumer:"projects/123456789",secret:"do not expose"}}]}},{status:403})),"google_datamanager_http_403:PERMISSION_DENIED:SERVICE_DISABLED:PROJECT_123456789");
assert.equal(await googleAdsDiagnosticCode(new Response("not JSON",{status:403})),"google_datamanager_http_403");
assert.equal(await googleAdsDiagnosticCode(Response.json({error:{status:"arbitrary user text",details:[{"@type":"type.googleapis.com/google.rpc.ErrorInfo",reason:"unsafe text",metadata:{consumer:"projects/private-key"}}]}},{status:403})),"google_datamanager_http_403");
console.log("Data Manager safe error diagnostics: PASS");

const paidAt = "2026-01-01T12:00:00.000Z";
const paid = { id: "pay_test_001", status: "paid", substatus: "succeeded", paid_at: paidAt, usd_total: 9.99, total: 320, currency: "try", refunded_at: null, refunded_amount: null };
assert.deepEqual(verifiedWhopPurchase(paid, paid.id), { transactionId: paid.id, value: 9.99, currency: "USD", paidAt });
assert.deepEqual(whopReportedMoney(paid), {amount:9.99,currency:"usd"});
assert.deepEqual(whopReportedMoney({...paid, usd_total:null}), {amount:320,currency:"try"});
assert.deepEqual(whopReportedMoney({...paid, usd_total:null,currency:null}), {amount:null,currency:undefined});
assert.deepEqual(whopReportedMoney({amount:999}), {amount:null,currency:undefined});
for (const patch of [{usd_total:0},{usd_total:"9.99"},{paid_at:null},{paid_at:"2099-01-01"},{status:"open"},{substatus:"refunded"},{substatus:"partially_refunded"},{substatus:"dispute_under_review"},{refunded_amount:1},{refunded_amount:"1"},{refunded_at:paidAt},{auto_refunded:true},{disputes:[{}]}]) {
  assert.equal(verifiedWhopPurchase({...paid,...patch},paid.id),null);
}
assert.equal(verifiedWhopPurchase(paid,"pay_other"),null);
const structured={...paid,usd_total:{amount:"9.99",currency:"usd"},refunded_amount:{amount:"0.00",currency:"try"},amount_after_fees:{amount:"8.12",currency:"usd"}};
assert.deepEqual(verifiedWhopPurchase(structured,paid.id),{transactionId:paid.id,value:9.99,currency:"USD",paidAt});
assert.deepEqual(whopReportedNetMoney(structured),{amount:8.12,currency:"usd"});
assert.equal(whopReportedNetMoney(paid),null);
for(const patch of [{usd_total:{amount:"9.99",currency:"eur"}},{usd_total:{amount:"9.99e0",currency:"usd"}},{refunded_amount:{amount:"0.01",currency:"try"}},{dispute_created_at:paidAt}])assert.equal(verifiedWhopPurchase({...structured,...patch},paid.id),null);
console.log("Whop verified purchase and revenue checks: PASS");

const attributionNow=Date.now();
const attributionPaid={id:"pay_test_attribution",status:"paid",substatus:"succeeded",paid_at:new Date(attributionNow-1000).toISOString(),usd_total:9.99,company:{id:"biz_NzUNLBa0iKX4KW"},plan:{id:"plan_test"},user:{email:"test@example.com"},billing_reason:"one_time",refunded_amount:0};
const attributionClick={kind:"gclid",id:"mock-consented-click",capturedAt:attributionNow-2000,expiresAt:attributionNow-2000+30*86400000};
const attributionInput={payment:attributionPaid,paymentId:attributionPaid.id,verifiedUserEmail:"test@example.com",allowedPlanIds:["plan_test"],click:attributionClick,consent:true,now:attributionNow};
const attributed=buildVerifiedReturnAttribution(attributionInput);
assert.ok(attributed);
assert.equal(attributed.transactionId,attributionPaid.id);
assert.equal(attributed.gclid,attributionClick.id);
assert.equal(attributed.valueUsd,9.99);
assert.equal(buildGoogleAdsPurchaseRequest(attributed,config.customerId,config.conversionActionId).validateOnly,true);
for(const patch of [{consent:false},{verifiedUserEmail:"other@example.com"},{allowedPlanIds:[]},{paymentId:"pay_other"},{click:{...attributionClick,capturedAt:attributionNow}},{click:{...attributionClick,id:"invalid click"}},{now:attributionNow+31*86400000}])assert.equal(buildVerifiedReturnAttribution({...attributionInput,...patch}),null);
for(const patch of [{company:{id:"other"}},{billing_reason:"subscription_cycle"},{refunded_amount:1},{status:"pending"},{usd_total:0}])assert.equal(buildVerifiedReturnAttribution({...attributionInput,payment:{...attributionPaid,...patch}}),null);
console.log("Whop return attribution verification: PASS (mock only)");
