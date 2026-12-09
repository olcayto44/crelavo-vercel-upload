const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {creditsForBilling}=load("src/lib/credit-rollover.ts"),{findPaymentProduct}=load("src/lib/data.ts");
assert.equal(creditsForBilling(findPaymentProduct("team"),"yearly"),174000);assert.equal(creditsForBilling(findPaymentProduct("business"),"monthly"),12000);
for(const p of ["src/app/api/whop/reconcile-payment/route.ts","src/app/api/webhooks/whop/route.ts"]){const c=fs.readFileSync(p,"utf8");assert(c.includes("return creditsForBilling(product, billing)"));}
const c=fs.readFileSync("src/app/api/whop/reconcile-payment/route.ts","utf8"),start=c.indexOf("export async function POST");
assert(c.indexOf("auth.getUser(token)",start)>start);assert(c.indexOf("auth.getUser(token)",start)<c.indexOf("retrieveWhopPayment(requestedPaymentId)",start));assert(c.indexOf("payment_owner_mismatch",start)<c.indexOf("recordWhopAnalytics",start));assert(c.indexOf("verifiedWhopPurchase(payment,resolvedPaymentId)",start)<c.indexOf("const activation = await addCredits",start));assert(c.includes("profile.id !== input.ownerId"));
const ui=fs.readFileSync("src/components/WhopPaymentReconcileStatus.tsx","utf8");assert(ui.includes('Authorization:"Bearer "+data.session.access_token'));console.log("PASS shared annual grants and checkout ownership checks; offline only");

require("./whop-atomic-commit-v2-smoke.cjs");

const webhook=fs.readFileSync("src/app/api/webhooks/whop/route.ts","utf8");
assert(webhook.includes('const fulfillmentComplete = activation.activated || (activation.reason === "already_processed" && Boolean(activationProfileId))'));
assert(webhook.includes('credits: fulfillmentComplete ? credits : 0'));
assert(webhook.includes('status: fulfillmentComplete ? "fulfilled" : "pending_user"'));
assert(webhook.includes("if (activation.activated && activationProfileId)")); // replay must not append a second purchase ledger entry
console.log("PASS webhook replay fulfillment status regression guard");

const fulfillment=fs.readFileSync("src/lib/admin-operations.ts","utf8");assert(fulfillment.includes("ignoreDuplicates:true"));assert(fulfillment.includes('existing.status!=="pending_user"'));assert(fulfillment.includes('.eq("status","pending_user")'));assert(fulfillment.includes('.is("user_id",null)'));assert(webhook.indexOf("const priorFulfillment=await readPaymentFulfillment(paymentReference)")<webhook.indexOf("const receiptEmailResult = await sendPaymentReceiptEmail"));assert(c.includes('priorFulfillment.status==="reversed"'));assert(c.indexOf("const priorFulfillment=await readPaymentFulfillment(resolvedPaymentId)")<c.indexOf("const activation = await addCredits"));console.log("PASS terminal fulfillment replay and owner compare-and-set contract");

const vm=require("node:vm");
const refSource=webhook.slice(webhook.indexOf("function membershipId("),webhook.indexOf("function membershipStatus(")).replace("payment: WhopObject","payment");
const getMembership=vm.runInNewContext(refSource+"\nmembershipId",{
  clean:v=>String(v??"").trim(),paymentMembership:p=>p.membership||{},
  nestedString:(p,keys)=>String(keys.reduce((v,k)=>v?.[k],p)??"")
});
assert.equal(getMembership({id:"mem_direct123"}),"mem_direct123");
assert.equal(getMembership({id:"pay_valid123",membership:{id:"mem_nested123"}}),"mem_nested123");
assert.equal(getMembership({id:"pay_valid123"}),"");
assert.equal(getMembership({id:"mem_direct123",membership_id:"mem_other123"}),"");
assert.equal(getMembership({id:"mem_direct123",membership_id:"mem_direct123"}),"mem_direct123");
assert(webhook.includes('paymentId: /^pay_[A-Za-z0-9_-]{1,156}$/.test(paymentId(payment)) ? paymentId(payment) : undefined'));
console.log("PASS direct membership lifecycle identifiers and conflict rejection");

const audit=fs.readFileSync("src/lib/studio-agent/whop-historical-evidence.ts","utf8");
const cron=fs.readFileSync("src/app/api/studio/customer-video-worker/route.ts","utf8");
assert(audit.includes('method:"GET"')&&audit.includes('redirect:"error"')&&audit.includes("if(data.id!==id){c.idMismatch++;return null;}return data;"));
assert(audit.includes('email_confirmed_at')&&audit.includes("plan===e.plan")&&audit.includes("verifiedWhopPurchase(data,id)"));
assert(audit.includes('86400000')&&audit.includes('.slice(0,12)'));
assert.equal((audit.match(/\.upsert\(/g)||[]).length,1);
assert(audit.includes('from("platform_configs").upsert')&&!audit.includes(".rpc(")&&!audit.includes(".update(")&&!audit.includes(".delete("));
assert(cron.indexOf("await recordWhopHistoricalEvidence()")>cron.indexOf('if(process.env.VERCEL_ENV!=="production"'));
console.log("PASS historical Whop audit read-only contract; provider runtime remains unverified");

assert(audit.includes('data.variant_id')&&audit.includes('data.customer_email'));
assert(audit.includes('new Set(plans).size===1')&&audit.includes('new Set(emails).size===1'));
assert(audit.includes('c.http[String(r.status)]')&&audit.includes('c.idMismatch++'));
assert(audit.includes('whop_historical_reference_audit_v4'));
console.log("PASS updated Whop field compatibility and aggregate diagnostics contract");

assert(audit.includes("whopReportedNetMoney(data)")&&audit.includes("if(ownerOk&&planOk)c.ownerVerifiedUsdNet++"));

const {memberLookupScope,memberEmailForPayment}=load("src/lib/whop-member-evidence.ts");
const scope=memberLookupScope({member:{id:"mber_test123"},company:{id:"biz_test123"},user:{id:"user_test123"}});
assert.deepEqual(scope,{memberId:"mber_test123",companyId:"biz_test123",userId:"user_test123"});
assert.deepEqual(memberLookupScope({member_id:"mber_test123",account_id:"biz_test123"}),{memberId:"mber_test123",companyId:"biz_test123",userId:""});
assert.equal(memberLookupScope({member:{id:"mber_test123"},member_id:"mber_other123",company:{id:"biz_test123"}}),null);
assert.equal(memberLookupScope({member:{id:"mber_test123"},company:{id:"biz_test123"},account_id:"biz_other123"}),null);
const member={id:"mber_test123",company:{id:"biz_test123"},user:{id:"user_test123",email:"fixture@example.com"}};
assert.equal(memberEmailForPayment(scope,member),"fixture@example.com");
assert.equal(memberEmailForPayment(scope,{...member,company:{id:"biz_other123"}}),"");
assert.equal(memberEmailForPayment(scope,{...member,user:{...member.user,id:"user_other123"}}),"");
assert.equal(memberEmailForPayment(scope,{...member,email:"other@example.com"}),"");
assert.equal(memberEmailForPayment(scope,{...member,id:"mber_other123"}),"");
assert(audit.includes('retrieve("members",scope.memberId')&&audit.includes("creditPending")&&audit.includes("previewPending"));
assert(audit.indexOf("Array.from(ps,")<audit.indexOf("Array.from(ms,"));
console.log("PASS current and legacy Whop member shapes, exact company/member/user identity, email conflict rejection, payment priority; no credit mutation");
