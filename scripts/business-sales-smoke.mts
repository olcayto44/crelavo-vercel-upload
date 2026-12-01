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
