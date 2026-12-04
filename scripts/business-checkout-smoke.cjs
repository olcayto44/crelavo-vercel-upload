const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {prepareBusinessCheckout,verifyBusinessCheckoutResponse,createBusinessCheckoutOnce}=load("src/lib/business-whop-checkout.ts");
(async()=>{
 const planId="plan_bJ3pFDg6K49hY",bindingId="11111111-1111-4111-8111-111111111111",expected=prepareBusinessCheckout(planId,bindingId);
 const premium=prepareBusinessCheckout("plan_3Dnq4mZwKxMqP",bindingId);assert.equal(premium.price,2500);assert.equal(premium.days,365);
 assert.equal(expected.body.plan_id,planId);assert.equal(expected.body.plan,undefined);assert.equal(expected.body.metadata.crelavo_business_binding_id,bindingId);
 const fixture={id:"ch_fixture12345",company_id:"biz_NzUNLBa0iKX4KW",metadata:expected.body.metadata,plan:{id:planId,billing_period:30,initial_price:0,renewal_price:99,trial_period_days:null},purchase_url:"/checkout/"+planId+"?session=ch_fixture12345"};
 assert.equal(verifyBusinessCheckoutResponse(fixture,expected).checkoutId,fixture.id);
 for(const changed of [{company_id:"biz_wrong"},{metadata:{crelavo_business_binding_id:"wrong"}},{plan:{...fixture.plan,renewal_price:1}},{plan:{...fixture.plan,id:"wrong"}},{purchase_url:"https://example.test/checkout/"+planId+"?session=ch_fixture12345"},{purchase_url:"/checkout/"+planId+"?session=ch_wrong"}])assert.throws(()=>verifyBusinessCheckoutResponse({...fixture,...changed},expected));
 let claimed=false,calls=0;const claim=async()=>{if(claimed)return false;claimed=true;return true};
 const transport=async(url,o)=>{calls++;assert.equal(url,"https://api.whop.com/api/v1/checkout_configurations");assert.deepEqual(JSON.parse(o.body),expected.body);return Response.json(fixture)};
 assert.equal((await createBusinessCheckoutOnce(planId,bindingId,"fixture-key",claim,transport)).checkoutId,fixture.id);
 await assert.rejects(()=>createBusinessCheckoutOnce(planId,bindingId,"fixture-key",claim,transport),/not_claimed/);assert.equal(calls,1);
 console.log("PASS: Business checkout existing plan, metadata binding, expected price/period, strict URL, duplicate claim; no external checkout created.");
})().catch(e=>{console.error(e);process.exitCode=1});
