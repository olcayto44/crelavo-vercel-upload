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

