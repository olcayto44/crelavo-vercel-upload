import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {normalizeBusinessRequest,businessRequestSummary} from "../src/lib/business-request.ts";
import {businessLocales,businessPath,businessLanguageLinks} from "../src/lib/business-locales.ts";
const valid={extraImages:10,extraVideos:2,extraSeconds:30,channels:["Instagram","Shopify","Instagram"],brandCharacter:true};
const result=normalizeBusinessRequest(valid);
assert.ok(result);assert.deepEqual(result.channels,["Instagram","Shopify"]);assert.match(businessRequestSummary(result),/Additional video seconds: 30/);
for(const change of [{extraImages:-1},{extraImages:1001},{extraVideos:1.5},{extraSeconds:3001},{channels:["arbitrary"]},{brandCharacter:"true"},{extraVideos:"2"}])assert.equal(normalizeBusinessRequest({...valid,...change}),null);
assert.equal(normalizeBusinessRequest(null),null);
assert.equal(new Set(businessLocales.map(businessPath)).size,5);
for(const locale of businessLocales){const path="src/app"+businessPath(locale)+"/page.tsx";assert.ok(existsSync(path),path)}
assert.equal(businessLanguageLinks["x-default"],businessPath("en"));
const contact=readFileSync("src/app/api/contact/route.ts","utf8");assert.ok(contact.includes("normalizeBusinessRequest(body.businessRequest)"));assert.ok(contact.includes("{businessRequest}"));
console.log("Business scope validation and five locale routes passed. No payment, email or AI calls were made.");

import {classifyBusinessEvent,businessAllowanceWindow} from "../src/lib/business-whop-event.ts";
assert.equal(classifyBusinessEvent({plan:{id:"plan_bJ3pFDg6K49hY"}}).isBusiness,true);
assert.equal(classifyBusinessEvent({payment:{membership:{product:{id:"prod_YYfWWkuq4Yb2W"}}}}).isBusiness,true);
assert.equal(classifyBusinessEvent({plan:{id:"plan_DTxjYMeiRPBWz"}}).isBusiness,false);
assert.equal(classifyBusinessEvent({plan_id:""}).isBusiness,false);
const start="2026-01-01T00:00:00.000Z",end="2027-01-01T00:00:00.000Z";
assert.equal(businessAllowanceWindow(start,end,"2026-01-01T00:00:00Z","annual")?.index,0);
assert.equal(businessAllowanceWindow(start,end,"2026-01-31T00:00:00Z","annual")?.index,1);
assert.equal(businessAllowanceWindow(start,end,"2026-12-31T00:00:00Z","annual")?.index,11);
assert.equal(businessAllowanceWindow(start,end,end,"annual"),null);
assert.equal(businessAllowanceWindow(start,end,start,"monthly"),null);
const webhook=readFileSync("src/app/api/webhooks/whop/route.ts","utf8");
assert.ok(webhook.indexOf("if(businessRelated)")<webhook.indexOf('if (event === "payment.succeeded")'));
assert.match(webhook,/entitlementsGranted:false/);
console.log("Creative webhook isolation and annual allowance window smoke passed.");

import {assessCreativeQuota} from "../src/lib/business-creative-quota.ts";
const limits={images:20,videos:10,seconds:150},used={images:6,videos:3,seconds:40},reserved={images:2,videos:1,seconds:15};
assert.deepEqual(assessCreativeQuota(limits,used,reserved,{images:1,videos:2,seconds:30}),{allowed:true,remaining:{images:11,videos:4,seconds:65}});
assert.equal(assessCreativeQuota(limits,used,reserved,{images:13,videos:0,seconds:0}).allowed,false);
assert.equal(assessCreativeQuota(limits,used,reserved,{images:0,videos:0,seconds:1}).allowed,false);
assert.equal(assessCreativeQuota(limits,used,reserved,{images:0,videos:7,seconds:1}).allowed,false);
assert.equal(assessCreativeQuota(limits,used,reserved,{images:-1,videos:0,seconds:0}).allowed,false);
assert.equal(assessCreativeQuota(limits,{images:21,videos:0,seconds:0},reserved,{images:1,videos:0,seconds:0}).allowed,false);
console.log("Creative quota arithmetic smoke passed. No real reservation made.");

import {verifyCreativePayment} from "../src/lib/business-whop-payment-proof.ts";
const evidence={id:"pay_fixture_123",plan:{id:"plan_bJ3pFDg6K49hY"},product:{id:"prod_BrcoF5zNkFCrC"},membership:{id:"mem_fixture_123"},company:{id:"biz_NzUNLBa0iKX4KW"},user:{email:"fixture@example.test"},status:"paid",substatus:"succeeded",billing_reason:"subscription_create",currency:"usd",subtotal:99,total:118.8,promo_code:null,refunds:[],disputes:[],refunded_amount:0,dispute_alerted_at:null};
const binding={paymentId:"pay_fixture_123",membershipId:"mem_fixture_123",email:"fixture@example.test"};
assert.equal(verifyCreativePayment(evidence,binding).ok,true);
for(const change of [{subtotal:98},{total:90},{currency:"eur"},{status:"pending"},{promo_code:{}},{refunds:[{}]},{disputes:[{}]},{company:{id:"biz_other"}},{product:{id:"prod_other"}},{plan:{id:"plan_DTxjYMeiRPBWz"}},{user:{email:"other@example.test"}},{billing_reason:"one_time"}])assert.equal(verifyCreativePayment({...evidence,...change},binding).ok,false);
assert.equal(verifyCreativePayment({...evidence,plan:{id:"plan_26ATQkVSUlenu"},subtotal:950.4,total:950.4},binding).ok,true);
console.log("Creative payment proof fixture checks passed. No provider call or paid entitlement activation.");

import {creativeCostEnvelope} from "../src/lib/business-cost-policy.ts";
const costInput={packageId:"premium" as const,billing:"annual" as const,paymentFeeBps:500,affiliateBps:3000,targetMarginBps:3000,fixedCostMicroUSD:10000000,imageCostMicroUSD:null,videoSecondCostMicroUSD:80000,revisionCostMicroUSD:null,characterCostMicroUSD:null,brandCostMicroUSD:null};
const cost=creativeCostEnvelope(costInput);
assert.equal(cost.grossMicroUSD,279200000);
assert.equal(cost.knownCostMicroUSD,48000000);
assert.equal(cost.providerAndServiceCostCapMicroUSD,87720000);
assert.equal(cost.estimatedTotalCostMicroUSD,null);
assert.equal(cost.assessment,"incomplete_cost_evidence");
assert.equal(cost.dispatchEnabled,false);
assert.equal(creativeCostEnvelope({...costInput,videoSecondCostMicroUSD:200000}).assessment,"over_budget");
assert.equal(creativeCostEnvelope({...costInput,videoSecondCostMicroUSD:null}).assessment,"incomplete_cost_evidence");
assert.equal(creativeCostEnvelope({...costInput,imageCostMicroUSD:100000,revisionCostMicroUSD:100000,characterCostMicroUSD:100000,brandCostMicroUSD:100000}).assessment,"within_estimated_budget");
assert.throws(()=>creativeCostEnvelope({...costInput,affiliateBps:9000}));
assert.throws(()=>creativeCostEnvelope({...costInput,imageCostMicroUSD:-1}));
console.log("Business cost evidence: annual monthly revenue, affiliate, missing rates, margin and over-budget checks passed.");

const localized=readFileSync("src/components/LocalizedBusiness.tsx","utf8"),english=readFileSync("src/app/ecommerce-creative-packages/page.tsx","utf8"),gallery=readFileSync("src/components/BusinessVideoGallery.tsx","utf8"),selection=readFileSync("src/lib/business-gallery.ts","utf8");
assert.match(localized,/BusinessVideoGallery examples=\{examples\} locale=\{locale\}/);
assert.match(english,/selectBusinessExamples\(videos,config\)/);
assert.match(selection,/publishStatus==="published"/);
assert.match(localized,/annualUnavailable\[locale\]/);
assert.match(english,/annual payment plan not yet available/);
assert.match(localized,/id="package-comparison"/);
assert.match(localized,/robots:\{index:false,follow:true\}/);
assert.match(english,/robots:\{index:false,follow:true\}/);
assert.match(gallery,/business=1&creativeExample=/);
assert.deepEqual(normalizeBusinessRequest({...valid,channels:["Pinterest"]})?.channels,["Pinterest"]);
console.log("PASS: shared published portfolio, locale comparison, unavailable annual plan disclosure and inquiry-only release guard (source checks).");

assert.equal(classifyBusinessEvent({variant:{id:evidence.plan.id}}).isBusiness,true);
assert.equal(classifyBusinessEvent({payment:{membership:{variant_id:evidence.plan.id}}}).isBusiness,true);
assert.equal(classifyBusinessEvent({variant_id:"plan_DTxjYMeiRPBWz"}).isBusiness,false);
const {plan,...rest}=evidence;
assert.equal(verifyCreativePayment({...rest,variant:plan},binding).ok,true);
assert.equal(verifyCreativePayment({...rest,variant_id:plan.id},binding).ok,true);
assert.equal(verifyCreativePayment({...evidence,variant:plan},binding).ok,true);
assert.equal(verifyCreativePayment({...evidence,variant:{id:"plan_DTxjYMeiRPBWz"}},binding).ok,false);
assert.equal(verifyCreativePayment({...evidence,variant_id:"plan_DTxjYMeiRPBWz"},binding).ok,false);
assert.equal(verifyCreativePayment({...rest,variant:{id:plan.id},refunds:[{}]},binding).ok,false);
assert.match(english,/<BusinessPhotoPortfolio photos=\{config.photos\}/);
assert.match(localized,/<BusinessPhotoPortfolio photos=\{config.photos\} locale=\{locale\}/);
assert.match(readFileSync("src/app/api/admin/business-payment-proof/route.ts","utf8"),/"Api-Version-Date":"2026-11-25"/);
console.log("PASS: Business plan/variant isolation, conflicting aliases and reversal rejection, shared photo portfolio (source and fixture checks).");

import {verifyBusinessMembership} from "../src/lib/business-whop-membership-proof.ts";
const paidEvidence={...evidence,user:{...evidence.user,id:"user_fixture"},paid_at:"2026-01-01T00:01:00Z"};
const paidProof=verifyCreativePayment(paidEvidence,binding);
assert.ok(paidProof.ok);
const membership={id:binding.membershipId,plan:evidence.plan,product:evidence.product,company:evidence.company,user:paidEvidence.user,status:"active",cancel_at_period_end:false,canceled_at:null,payment_collection_paused:false,promo_code:null,renewal_period_start:"2026-01-01T00:00:00Z",renewal_period_end:"2026-01-31T00:00:00Z"};
const now="2026-01-10T00:00:00Z";
assert.equal(verifyBusinessMembership(membership,paidEvidence,paidProof,binding.email,now).ok,true);
for(const change of [{status:"trialing"},{status:"past_due"},{cancel_at_period_end:true},{payment_collection_paused:true},{user:{id:"wrong",email:binding.email}},{product:{id:"wrong"}},{variant:{id:"wrong"}},{renewal_period_end:"2026-01-30T00:00:00Z"},{renewal_period_start:null}])assert.equal(verifyBusinessMembership({...membership,...change},paidEvidence,paidProof,binding.email,now).ok,false);
assert.equal(verifyBusinessMembership(membership,{...paidEvidence,paid_at:"2025-12-01T00:00:00Z"},paidProof,binding.email,now).ok,false);
assert.equal(verifyBusinessMembership(membership,paidEvidence,paidProof,binding.email,"2026-01-31T00:00:00Z").ok,false);
console.log("PASS: Whop membership proof fixture checks, paid period, cancellation, identity and stale payment rejection. No activation.");

import {businessServiceCopy,businessServiceSchema} from "../src/lib/business-service-content.ts";
for(const locale of businessLocales){const copy=businessServiceCopy[locale];assert.equal(copy.items.length,4);assert.equal(new Set(copy.items.map(x=>x[0])).size,4);const schema=businessServiceSchema(locale);assert.equal(schema.url,"https://www.crelavo.com"+businessPath(locale));assert.equal(schema.mainEntity["@type"],"Service");assert.equal(schema.mainEntity.hasOfferCatalog.itemListElement.length,4);assert.equal(JSON.stringify(schema).includes('"price"'),false);}
assert.match(english,/<BusinessServiceOverview\/>/);assert.match(localized,/<BusinessServiceOverview locale=\{locale\}\/>/);
console.log("PASS: five-language commercial service content and inquiry-only semantic markup (no offers or payment activation).");
