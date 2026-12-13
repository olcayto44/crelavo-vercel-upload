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

const {verifiedPartnerPayment,matchesPartnerCheckout}=load("src/lib/partner-paid-attribution.ts");
const paidTime="2026-12-09T12:00:00Z",now=Date.parse("2026-12-09T12:01:00Z");
const pp={id:"pay_test123",status:"paid",substatus:"succeeded",paid_at:paidTime,usd_total:59,amount_after_fees:{currency:"usd",amount:"55.00"},billing_reason:"subscription_create"};
assert(verifiedPartnerPayment(pp,"pay_test123","monthly","subscription",true,now)?.value===59);
assert.equal(verifiedPartnerPayment({...pp,billing_reason:"subscription_cycle"},"pay_test123","monthly","subscription",true,now),null);
assert.equal(verifiedPartnerPayment({...pp,refunded_at:paidTime},"pay_test123","monthly","subscription",true,now),null);
assert.equal(verifiedPartnerPayment({...pp,amount_after_fees:null},"pay_test123","monthly","subscription",true,now),null);
assert.equal(verifiedPartnerPayment(pp,"pay_test123","monthly","subscription",false,now),null);
const intent={checkout_url:"https://whop.com/checkout/plan_test?ref=CRELAVO-TEST",started_at:"2026-12-08T12:00:00Z"};
assert(matchesPartnerCheckout(intent,"plan_test","CRELAVO-TEST",paidTime));
assert(!matchesPartnerCheckout({...intent,checkout_url:intent.checkout_url+"&ref=OTHER"},"plan_test","CRELAVO-TEST",paidTime));
assert(!matchesPartnerCheckout({...intent,started_at:"2026-10-01T00:00:00Z"},"plan_test","CRELAVO-TEST",paidTime));
assert(webhook.includes('partner.status!=="live"')&&webhook.includes("confirmed_payment_owner_required")&&webhook.includes("intents.every")&&webhook.includes('error?.code==="23505"')&&webhook.includes('payout_status:"pending_review"'));
console.log("PASS affiliate exact paid receipt, net evidence, no renewals or preview, bounded checkout attribution, duplicate guard, pending only");

const partnerStatusRoute=fs.readFileSync("src/app/api/admin/partners/applications/[id]/status/route.ts","utf8"),partnerCreateRoute=fs.readFileSync("src/app/api/admin/partners/applications/[id]/create-profile/route.ts","utf8"),partnerMigration=fs.readFileSync("docs/sql/partner-commission-payment-reference-unique.sql","utf8");
assert(partnerStatusRoute.includes('status:"live"')&&partnerStatusRoute.includes('Active referral links are required')&&partnerStatusRoute.includes('partner_profile_status_conflict'));
assert(partnerCreateRoute.includes('Approve the application before creating referral links'));
assert(partnerMigration.includes('create unique index')&&partnerMigration.includes("'whop_webhook'")&&partnerMigration.includes("'stripe_webhook'"));
console.log("PASS affiliate application/profile lifecycle guard and Whop ledger schema migration contract");

const {commissionReviewEvidence}=load("src/lib/partner-commission-release.ts");const cr={payment_reference:"pay_test123",purchase_amount:59,commission_amount:8.85,currency:"USD",source:"whop_webhook",payout_window:"2027-01-08"};const hold=Date.parse("2027-01-08T12:00:00Z");assert.equal(commissionReviewEvidence(pp,cr,hold-1),false);assert.equal(commissionReviewEvidence(pp,cr,hold),true);assert.equal(commissionReviewEvidence({...pp,refunded_at:paidTime},cr,hold),false);assert.equal(commissionReviewEvidence({...pp,dispute_created_at:paidTime},cr,hold),false);assert.equal(commissionReviewEvidence(pp,{...cr,source:"manual_admin"},hold),false);assert.equal(commissionReviewEvidence(pp,{...cr,commission_amount:56},hold),false);assert.equal(commissionReviewEvidence(pp,{...cr,payout_window:"2026-12-09"},hold),false);const approvalRoute=fs.readFileSync("src/app/api/admin/partners/commissions/[id]/status/route.ts","utf8"),manualRoute=fs.readFileSync("src/app/api/admin/partners/commissions/route.ts","utf8");assert(approvalRoute.includes("commissionReviewEvidence(payment,row)")&&approvalRoute.includes("body.marginReviewed!==true")&&approvalRoute.includes('payoutStatus==="paid"')&&approvalRoute.includes('.eq("payout_status",row.payout_status)'));assert(manualRoute.includes('["pending_review", "rejected", "manual_margin_review", "no_commission"]')&&!manualRoute.includes('event_type: "purchase"'));console.log("PASS 30-day affiliate hold, current refund/dispute and net checks, manual draft and terminal status guards");

const {creditPaymentDecision}=load("src/lib/whop-credit-payment-decision.ts");
const full={id:"pay_terms123",status:"paid",substatus:"succeeded",paid_at:paidTime,usd_total:{amount:"59.00",currency:"usd"},billing_reason:"subscription_cycle"};
const business=findPaymentProduct("business"),topup=findPaymentProduct("topup_starter"),pro=findPaymentProduct("pro"),team=findPaymentProduct("team");
assert.equal(creditPaymentDecision(business,"monthly",full,full.id,now).add,true);
assert.equal(creditPaymentDecision(business,"monthly",{...full,usd_total:10},full.id,now).review,true);
assert.equal(creditPaymentDecision(business,"monthly",{...full,usd_total:10,billing_reason:"subscription_create"},full.id,now).reason,"preview_setup_payment_no_full_credits");
assert.equal(creditPaymentDecision(business,"monthly",{...full,usd_total:1,billing_reason:"subscription_create"},full.id,now).review,true);
assert.equal(creditPaymentDecision(topup,"one_time",{...full,usd_total:0.10},full.id,now).review,true);
assert.equal(creditPaymentDecision(topup,"one_time",{...full,usd_total:10},full.id,now).add,true);
assert.equal(creditPaymentDecision(topup,"monthly",full,full.id,now).review,true);
assert.equal(creditPaymentDecision(business,"monthly",{...full,status:"failed"},full.id,now).add,false);
assert.equal(creditPaymentDecision(business,"monthly",{...full,refunded_at:paidTime},full.id,now).add,false);
assert.equal(creditPaymentDecision(business,"monthly",{...full,usd_total:{amount:"59.00",currency:"eur"}},full.id,now).review,true);
assert.equal(creditPaymentDecision(pro,"monthly",{...full,usd_total:0,membership:{status:"trialing"}},full.id,now).reason,"free_trial_started_no_full_credits");
assert.equal(creditPaymentDecision(team,"yearly",{...full,usd_total:1300},full.id,now).add,true);
assert.equal(creditPaymentDecision(team,"yearly",{...full,usd_total:130},full.id,now).review,true);
assert(webhook.indexOf("if(activationDecision?.review)")<webhook.indexOf("const profile = email ? await profileByEmail(email, name) : null;"));
assert(c.indexOf("if(activationDecision?.review)",start)<c.indexOf("const analyticsProfile",start));
assert(webhook.includes("const verifiedPayment=verifiedWhopPurchase(payment,paymentReference)")&&!webhook.includes("inferWhopAmountUsd("));
console.log("PASS shared Whop verified payment terms, structured USD, preview separation and underpayment rejection");

const {matchesFulfilledPartnerPayment}=load("src/lib/partner-paid-attribution.ts");const fulfilledRow={whop_payment_id:"pay_test123",user_id:"fixture-owner",plan_id:"plan_fixture",amount_usd:"59.00",credits:12000,kind:"credits",status:"fulfilled"};const fulfillScope={reference:"pay_test123",owner:"fixture-owner",plan:"plan_fixture",credits:12000,amount:59};assert(matchesFulfilledPartnerPayment(fulfilledRow,fulfillScope));for(const patch of [{status:"pending_user"},{status:"reversed"},{credits:0},{credits:800},{user_id:"wrong-owner"},{amount_usd:"10.00"},{plan_id:"plan_other"},{kind:"skipped_preview"}])assert(!matchesFulfilledPartnerPayment({...fulfilledRow,...patch},fulfillScope));assert(webhook.indexOf("const partnerCommissionResult = fulfillmentComplete")>webhook.indexOf('status: fulfillmentComplete ? "fulfilled" : "pending_user"'));assert(approvalRoute.includes("matchesFulfilledPartnerPayment(fulfillment.data"));console.log("PASS affiliate commission requires actual matching fulfillment before accrual and approval");

// A webhook can fulfil the order before the buyer returns to Crelavo. Preserve
// the verified purchase evidence on that path without granting credits twice.
const prior=c.slice(c.indexOf("const priorFulfillment=await readPaymentFulfillment(resolvedPaymentId)"),c.indexOf("const activation = await addCredits",c.indexOf("const priorFulfillment=await readPaymentFulfillment(resolvedPaymentId)")));
assert(prior.includes('purchaseConversion:priorFulfillment.user_id===owner.id?verifiedWhopPurchase(payment,resolvedPaymentId):null'));
assert(prior.includes('priorFulfillment.status==="reversed"')&&prior.includes('priorFulfillment.status==="skipped"'));
assert(ui.includes('sendPurchaseConversion(payload.purchaseConversion)'));
assert(ui.includes('const sentKey = "crelavo_ads_sent_v1:"')&&ui.includes('sessionStorage.getItem(sentKey)')&&ui.includes('transaction_id: paymentId'));
console.log("PASS verified already-fulfilled purchase evidence, owner scope and browser duplicate guard");
