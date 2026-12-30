import assert from "node:assert/strict";
import {registerHooks,stripTypeScriptTypes} from "node:module";
import {existsSync,readFileSync} from "node:fs";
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


const {businessWhopPlans,businessWebhookCatalog,resolveBusinessWebhookScope,businessProviderCatalogReference}=await import("../src/lib/business-whop-plans.ts");
const {whopManagedReferences}=await import("../src/lib/whop-payment-state.ts");
for(const plan of Object.values(businessWhopPlans)){
 const hints=[{plan_id:plan.planId},{product_id:plan.productId},{membership:{plan:{uid:plan.planId}}},{payment:{member:{product_id:plan.productId}}},{plan_id:"plan_foreign",variant_id:plan.planId}];
 for(const hint of hints){
  const catalog=businessWebhookCatalog(hint);assert(catalog.isBusiness);assert(!spaceWebhookCatalog(hint).isSpace);
  const forbidden=async()=>{throw Error("unexpected_lookup")};
  for(const event of ["payment.succeeded","payment.failed","refund.created","dispute.created","membership.deactivated","membership.activated"])assert(await resolveBusinessWebhookScope(event,catalog,paymentId,membershipId,forbidden,forbidden));
 }
 assert(businessProviderCatalogReference({id:paymentId,plan_id:plan.planId},paymentId));
}
const businessSparse=businessWebhookCatalog({id:paymentId}),businessForeign=businessWebhookCatalog({plan_id:"plan_foreign"});
for(const event of ["payment.succeeded","payment.failed","refund.created","dispute.created","membership.deactivated"]){
 calls=[];assert(await resolveBusinessWebhookScope(event,businessSparse,paymentId,membershipId,known,provider));assert.deepEqual(calls,[["known",paymentId,membershipId],["provider",paymentId,membershipId]]);
 calls=[];assert(await resolveBusinessWebhookScope(event,businessSparse,paymentId,membershipId,async()=>true,provider));assert.equal(calls.length,0);
 await assert.rejects(resolveBusinessWebhookScope(event,businessSparse,paymentId,membershipId,known,async()=>{throw Error("provider_unavailable")}),/provider_unavailable/);
}
calls=[];assert(!await resolveBusinessWebhookScope("payment.succeeded",businessForeign,paymentId,membershipId,known,provider));assert.equal(calls.length,0);
calls=[];assert(!await resolveBusinessWebhookScope("refund.created",businessForeign,paymentId,membershipId,known,provider));assert.deepEqual(calls,[["known",paymentId,membershipId]]);
assert(!businessProviderCatalogReference({id:paymentId,plan_id:"plan_foreign"},paymentId));
assert.throws(()=>businessProviderCatalogReference({id:"pay_wrong",plan_id:Object.values(businessWhopPlans)[0].planId},paymentId),/provider_reference_mismatch/);
assert.throws(()=>businessProviderCatalogReference({id:paymentId},paymentId),/provider_catalog_unconfirmed/);
assert.deepEqual(whopManagedReferences({id:"refund_fixture",payment_id:paymentId,membership_id:membershipId},{payment:{id:paymentId,membership:{id:membershipId}}}),{paymentId,membershipId,conflict:false});
assert.deepEqual(whopManagedReferences({id:membershipId}),{paymentId:null,membershipId,conflict:false});
assert(whopManagedReferences({id:paymentId},{payment_id:"pay_other"}).conflict);
assert(whopManagedReferences({id:paymentId,membership_id:membershipId},{payment:{id:paymentId,membership:{id:"mem_other"}}}).conflict);
assert(!whopManagedReferences({id:"refund_fixture"}).paymentId);
const mixed={plan_id:Object.values(businessWhopPlans)[0].planId,product_id:Object.values(spaceWhopPlans)[0].productId};
assert(businessWebhookCatalog(mixed).isBusiness&&spaceWebhookCatalog(mixed).isSpace);
assert(spaceWebhookCatalog({payment:{member:{product_id:Object.values(spaceWhopPlans)[0].productId}}}).isSpace);
console.log("PASS: six Business plans, sparse and nested paid/adverse routing, no legacy fallback on provider errors, reference conflict and managed catalogue isolation");

const {creativePackages,creativeBudget}=await import("../src/lib/ecommerce-creative-packages.ts");
const {verifyCreativePayment}=await import("../src/lib/business-whop-payment-proof.ts");
const {verifyBusinessMembership}=await import("../src/lib/business-whop-membership-proof.ts");
for(const [key,plan] of Object.entries(businessWhopPlans)){
 const [packageId,billing]=key.split("_"),pack=creativePackages.find(x=>x.id===packageId),price=creativeBudget(pack,billing).totalUSD,days=billing==="annual"?365:30;
 const ends=new Date(Date.parse(starts)+days*86400000).toISOString();
 const base={plan:{id:plan.planId},product:{id:plan.productId},company:{id:company},user,promo_code:null};
 const payment={...base,id:paymentId,membership:{id:membershipId},status:"paid",substatus:"succeeded",currency:"usd",subtotal:price,total:price+1,refunds:[],disputes:[],refunded_amount:0,dispute_alerted_at:null,paid_at:starts,billing_reason:"subscription_create"};
 const proof=verifyCreativePayment(payment,expected);assert(proof.ok);assert.equal(proof.subtotalUSD,price);assert.equal(proof.limits.images,pack.images);assert.equal(proof.limits.videos,pack.videos);
 const membership={...base,id:membershipId,status:"active",canceled_at:null,payment_collection_paused:false,cancel_at_period_end:false,renewal_period_start:starts,renewal_period_end:ends};
 assert(verifyBusinessMembership(membership,payment,proof,email,now).ok);
 assert(verifyCreativePayment({...payment,billing_reason:"subscription_cycle"},expected).ok);
 assert(!verifyCreativePayment({...payment,refunded_amount:1},expected).ok);
 assert(!verifyCreativePayment({...payment,subtotal:price-1},expected).ok);
 assert(!verifyBusinessMembership({...membership,cancel_at_period_end:true},payment,proof,email,now).ok);
 assert(!verifyBusinessMembership({...membership,renewal_period_end:starts},payment,proof,email,now).ok);
 if(key==="premium_annual")assert.equal(price,2500);
}
console.log("PASS: six Business price and period fixtures, package limits, renewals, cancellation and reversal review");

const source=readFileSync(new URL("../src/app/api/webhooks/whop/route.ts",import.meta.url),"utf8");
const pos=source.indexOf("export async function POST(request: Request)");assert(pos>=0);
const executable=stripTypeScriptTypes(source.slice(pos)).replace("export async function POST","async function POST");
let events=[],legacy=0,live=true,knownBusiness=false,providerBusiness=false,providerFails=false,seenPayment=null,seenMember=null;
const mocks={
 verifyWhopWebhook:()=>true,eventType:p=>p.type,eventData:p=>p.data,paymentFromPayload:p=>p.data.payment??p.data,paymentId:p=>p.id??"",
 spaceWebhookCatalog,resolveSpaceWebhookScope,spaceBillingKnownReference:async()=>false,spaceBillingProviderReference:async()=>false,
 businessWebhookCatalog,resolveBusinessWebhookScope,businessBillingKnownReference:async()=>knownBusiness,businessBillingProviderReference:async()=>{if(providerFails)throw Error("provider_unavailable");return providerBusiness},
 whopManagedReferences,liveBusiness:()=>live,recordWhopReversalNotice:async(_id,_event,pay)=>{seenPayment=pay},
 supabaseAdmin:()=>({from:()=>({upsert:async row=>{events.push(row);return {error:null}}})}),
 holdSpaceEvent:async()=>true,reconcileSpacePaid:async()=>({activated:true}),holdManagedAdverseEvent:async(_id,_event,pay,mem)=>{seenPayment=pay;seenMember=mem},
 reconcileManagedPayment:async(pay,mem)=>{seenPayment=pay;seenMember=mem;return {activated:true}},
 handlePaymentSucceeded:async()=>{legacy++;return {}},handleAttentionEvent:async()=>{legacy++;return {}}
};
const post=new Function(...Object.keys(mocks),executable+"\nreturn POST;")(...Object.values(mocks));
const call=(type,data)=>post(new Request("https://fixture.example/api/webhooks/whop",{method:"POST",headers:{"webhook-id":"evt_fixture"},body:JSON.stringify({type,data})}));
const bp=Object.values(businessWhopPlans)[0],sp=Object.values(spaceWhopPlans)[0];
assert.equal((await call("payment.succeeded",{id:paymentId,membership_id:membershipId,product_id:bp.productId})).status,200);assert(events.at(-1).event_id.startsWith("business:"));assert.equal(legacy,0);
providerBusiness=true;assert.equal((await call("payment.succeeded",{id:paymentId,membership_id:membershipId})).status,200);assert.equal(legacy,0);
providerBusiness=false;knownBusiness=true;
assert.equal((await call("refund.created",{id:"refund_fixture",payment_id:paymentId,membership_id:membershipId})).status,200);assert.equal(seenPayment,paymentId);assert.equal(seenMember,membershipId);assert.equal(legacy,0);
knownBusiness=false;providerFails=true;assert.equal((await call("payment.failed",{id:paymentId,membership_id:membershipId})).status,503);assert.equal(legacy,0);
providerFails=false;live=false;assert.equal((await call("payment.failed",{id:paymentId,plan_id:bp.planId})).status,503);assert.equal(legacy,0);
live=true;assert.equal((await call("payment.succeeded",{id:paymentId,payment_id:"pay_other",plan_id:bp.planId})).status,503);
assert.equal((await call("payment.succeeded",{id:paymentId,plan_id:bp.planId,product_id:sp.productId})).status,503);assert.equal(legacy,0);
assert.equal((await call("payment.succeeded",{id:paymentId,membership_id:membershipId,plan_id:sp.planId})).status,200);assert(events.at(-1).event_id.startsWith("space:"));assert.equal(legacy,0);
assert.equal((await call("payment.succeeded",{id:paymentId,plan_id:"plan_foreign"})).status,200);assert.equal(legacy,1);
console.log("PASS: signed webhook routing handler fixtures, Business/Space isolation, retryable failures and legacy compatibility");

const {verifySpaceBillingCatalog}=await import("../src/lib/space-whop-plans.ts");
const rows=Object.values(spaceWhopPlans).map(plan=>{
 const {quote}=prepareSpaceCheckout(plan.planId,binding);
 return {plan_id:plan.planId,product_id:plan.productId,subtotal_cents:quote.totalCents,monthly_credits:quote.monthlyCredits,installments:quote.months,term_days:plan.billing==="annual"?365:30,renewing:plan.billing==="monthly"};
});
assert(verifySpaceBillingCatalog(rows));
assert(verifySpaceBillingCatalog([...rows].reverse()));
for(const change of [{product_id:"prod_other"},{subtotal_cents:1},{monthly_credits:1},{installments:3},{term_days:31},{renewing:null},{plan_id:"plan_unknown"},{subtotal_cents:String(rows[0].subtotal_cents)}])assert(!verifySpaceBillingCatalog([{...rows[0],...change},...rows.slice(1)]));
assert(!verifySpaceBillingCatalog(rows.slice(1)));assert(!verifySpaceBillingCatalog([rows[0],rows[0],...rows.slice(2)]));assert(!verifySpaceBillingCatalog(null));assert(!verifySpaceBillingCatalog([...rows,rows[0]]));
console.log("PASS: dedicated Space ledger catalogue must exactly match all six plans before checkout");
