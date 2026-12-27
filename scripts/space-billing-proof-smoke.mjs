import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {existsSync} from "node:fs";
registerHooks({resolve(specifier,context,next){if(specifier.startsWith(".")&&context.parentURL?.startsWith("file:")){const candidate=new URL(specifier+".ts",context.parentURL);if(existsSync(candidate))return next(candidate.href,context);}return next(specifier,context);}});
const {spaceWhopPlans}=await import("../src/lib/space-whop-plans.ts");
const {BUSINESS_WHOP_COMPANY_ID:company}=await import("../src/lib/business-whop-plans.ts");
const {verifySpacePayment,verifySpaceMembership}=await import("../src/lib/space-whop-payment-proof.ts");
const {prepareSpaceCheckout,verifySpaceCheckoutResponse,createSpaceCheckoutOnce}=await import("../src/lib/space-whop-checkout.ts");
const binding="8135a010-6023-43c5-a917-408a55fc9091",email="customer@example.com",paymentId="pay_fixture",membershipId="mem_fixture",user={id:"user_fixture",email},expected={paymentId,membershipId,email},starts="2026-12-27T00:00:00Z",now="2026-12-27T00:01:00Z";
for(const plan of Object.values(spaceWhopPlans)){
 const annual=plan.billing==="annual",prepared=prepareSpaceCheckout(plan.planId,binding),quote=prepared.quote,price=quote.totalCents/100;
 const ends=new Date(Date.parse(starts)+(annual?365:30)*86400000).toISOString();
 const base={plan:{id:plan.planId},product:{id:plan.productId},company:{id:company},user,promo_code:null};
 const payment={...base,id:paymentId,membership:{id:membershipId},status:"paid",substatus:"succeeded",currency:"usd",subtotal:price,total:price+1,refunds:[],disputes:[],refunded_amount:0,dispute_alerted_at:null,paid_at:starts,billing_reason:annual?"one_time":"subscription_create"};
 const p=verifySpacePayment(payment,expected);assert(p.ok);
 const membership={...base,id:membershipId,status:"active",canceled_at:null,payment_collection_paused:false,cancel_at_period_end:false,current_period_start:starts,current_period_end:ends,...(annual?{expires_at:ends}:{})};
 assert(verifySpaceMembership(membership,p,email,now).ok);
 if(!annual)assert(verifySpacePayment({...payment,billing_reason:"subscription_cycle"},expected).renewal);
 for(const change of [{currency:"eur"},{subtotal:price-1},{total:0},{refunds:[{}]},{refunded_amount:1},{disputes:[{}]},{promo_code:{}},{status:"open"},{user:{...user,email:"other@example.com"}},{plan_id:"wrong"},{paid_at:null}])assert(!verifySpacePayment({...payment,...change},expected).ok,JSON.stringify(change));
 for(const change of [{status:"trialing"},{payment_collection_paused:true},{canceled_at:now},{current_period_end:starts},{user:{...user,id:"another"}},...(annual?[{expires_at:null}]:[{cancel_at_period_end:true}])])assert(!verifySpaceMembership({...membership,...change},p,email,now).ok,JSON.stringify(change));
 const checkout={id:"ch_fixture",company_id:company,metadata:{crelavo_space_binding_id:binding},purchase_url:"https://whop.com/checkout/"+plan.planId+"?session=ch_fixture",plan:{id:plan.planId,currency:"usd",trial_period_days:null,billing_type:annual?"one_time":"renewal",billing_period:annual?null:30,expiration_days:annual?365:null,initial_price:annual?price:0,renewal_price:annual?0:price}};
 assert.equal(verifySpaceCheckoutResponse(checkout,prepared).checkoutId,"ch_fixture");
 for(const change of [{purchase_url:"https://example.com/checkout/"+plan.planId}, {purchase_url:checkout.purchase_url+"&session=ch_other"},{purchase_url:checkout.purchase_url+"&session=ch_fixture"},{purchase_url:checkout.purchase_url+"#fragment"},{purchase_url:checkout.purchase_url.replace("https://","https://user@")},{metadata:{}},{company_id:"wrong"},{plan:{...checkout.plan,trial_period_days:1}},{plan:{...checkout.plan,renewal_price:1}},{plan:{...checkout.plan,currency:"eur"}}])assert.throws(()=>verifySpaceCheckoutResponse({...checkout,...change},prepared));
 let calls=0;const mock=async(url,init)=>{calls++;assert.equal(init.method,"POST");assert.equal(JSON.parse(init.body).metadata.crelavo_space_binding_id,binding);return Response.json(checkout)};
 await assert.rejects(createSpaceCheckoutOnce(plan.planId,binding,"test",async()=>false,mock));assert.equal(calls,0);
 assert.equal((await createSpaceCheckoutOnce(plan.planId,binding,"test",async()=>true,mock)).checkoutId,"ch_fixture");assert.equal(calls,1);
}
console.log("PASS: 6 payment/membership and checkout fixtures, renewal, wrong account/currency/amount/trial/refund/expiry/destination, durable claim before provider call.");


const {spaceWebhookCatalog,resolveSpaceWebhookScope,spaceProviderCatalogReference}=await import("../src/lib/space-whop-payment-proof.ts");
for(const plan of Object.values(spaceWhopPlans)){
 const direct=[{plan:{id:plan.planId}},{plan_id:"plan_other",variant_id:plan.planId},{product_id:plan.productId},{product:{id:"prod_other"},product_id:plan.productId},{membership:{plan:{id:plan.planId}}},{member:{product_id:plan.productId}}];
 for(const hint of direct){
  assert(spaceWebhookCatalog(hint).isSpace);
  const forbidden=async()=>{throw Error("unexpected_lookup")};
  for(const event of ["payment.succeeded","refund.created","dispute.created","payment.failed","membership.deactivated","membership.activated"])
   assert(await resolveSpaceWebhookScope(event,spaceWebhookCatalog(hint),paymentId,membershipId,forbidden,forbidden));
 }
 assert(spaceProviderCatalogReference({id:paymentId,plan_id:plan.planId},paymentId));
}
let calls=[];
const known=async(...ids)=>{calls.push(["known",...ids]);return false};
const provider=async(...ids)=>{calls.push(["provider",...ids]);return true};
const sparse=spaceWebhookCatalog({id:paymentId}),foreign=spaceWebhookCatalog({plan_id:"plan_foreign"});
for(const event of ["payment.succeeded","refund.created","dispute.created","payment.failed","membership.deactivated"]){
 calls=[];assert(await resolveSpaceWebhookScope(event,sparse,paymentId,membershipId,known,provider));
 assert.deepEqual(calls,[["known",paymentId,membershipId],["provider",paymentId,membershipId]]);
 await assert.rejects(resolveSpaceWebhookScope(event,sparse,paymentId,membershipId,known,async()=>{throw Error("provider_unavailable")}),/provider_unavailable/);
 calls=[];assert(await resolveSpaceWebhookScope(event,sparse,paymentId,membershipId,async()=>true,provider));assert.equal(calls.length,0);
}
calls=[];assert(!await resolveSpaceWebhookScope("payment.succeeded",foreign,paymentId,membershipId,known,provider));assert.equal(calls.length,0);
calls=[];assert(!await resolveSpaceWebhookScope("refund.created",foreign,paymentId,membershipId,known,provider));assert.deepEqual(calls,[["known",paymentId,membershipId]]);
calls=[];assert(!await resolveSpaceWebhookScope("payment.succeeded",sparse,null,null,known,provider));assert.equal(calls.length,0);
assert(!spaceProviderCatalogReference({id:paymentId,plan_id:"plan_foreign"},paymentId));
assert.throws(()=>spaceProviderCatalogReference({id:"pay_wrong",plan_id:Object.values(spaceWhopPlans)[0].planId},paymentId),/provider_reference_mismatch/);
assert.throws(()=>spaceProviderCatalogReference({id:paymentId},paymentId),/provider_catalog_unconfirmed/);
console.log("PASS: six Space plans, nested/conflicting hints, sparse paid/adverse events, known reference, provider failure, foreign payment isolation and provider response identity");
