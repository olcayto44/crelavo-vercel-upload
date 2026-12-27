import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {existsSync} from "node:fs";
registerHooks({resolve(specifier,context,next){if(specifier.startsWith(".")&&context.parentURL?.startsWith("file:")){const candidate=new URL(specifier+".ts",context.parentURL);if(existsSync(candidate))return next(candidate.href,context);}return next(specifier,context);}});
const {spaceWhopPlans,spaceWhopPlanById,isSpaceWhopProduct,verifySpaceWhopVariant,spaceGrantSchedule}=await import("../src/lib/space-whop-plans.ts");
const {businessWhopPlans,BUSINESS_WHOP_COMPANY_ID}=await import("../src/lib/business-whop-plans.ts");
const {spaceSubscriptionQuote}=await import("../src/lib/space-design-credit-packs.ts");
const ids=new Set();
for(const plan of Object.values(spaceWhopPlans)){
 assert(!ids.has(plan.planId));ids.add(plan.planId);
 assert.equal(spaceWhopPlanById(plan.planId),plan);
 assert(isSpaceWhopProduct(plan.productId));
 const annual=plan.billing==="annual",q=spaceSubscriptionQuote(plan.pack,plan.billing);
 const fixture={id:plan.planId,account:{id:BUSINESS_WHOP_COMPANY_ID},product:{id:plan.productId},currency:"usd",billing_type:annual?"one_time":"renewal",billing_period:annual?null:30,expiration_days:annual?365:null,initial_price:annual?q.totalCents/100:0,renewal_price:annual?0:q.totalCents/100,trial_period_days:null,initial_price_due:{currency:"usd",amount:String(q.totalCents/100)},metadata:{credits_per_month:String(q.monthlyCredits)}};
 assert(verifySpaceWhopVariant(fixture,plan));
 for(const wrong of [{currency:"eur"},{trial_period_days:1},{product:{id:"prod_wrong"}},{account:{id:"biz_wrong"}},{initial_price_due:{currency:"usd",amount:"0"}},{metadata:{credits_per_month:"999"}},{billing_type:annual?"renewal":"one_time"},{metadata:{...fixture.metadata,subscription_starts_at:"2027-01-01"}}]){
  assert(!verifySpaceWhopVariant({...fixture,...wrong},plan));
 }
 const schedule=spaceGrantSchedule(plan,"2026-12-27T00:00:00Z");
 assert.equal(schedule.grants.length,annual?12:1);
 assert.equal(schedule.grants.reduce((sum,g)=>sum+g.credits,0),q.termCredits);
 assert.equal(Date.parse(schedule.endsAt)-Date.parse(schedule.grants[0].availableAt),(annual?365:30)*86400000);
 assert(schedule.grants.every(g=>Date.parse(g.availableAt)<Date.parse(schedule.endsAt)));
 assert.deepEqual(schedule.grants.map(g=>g.installment),Array.from({length:annual?12:1},(_,i)=>i+1));
 for(const [i,g] of schedule.grants.entries()){assert.equal(g.credits,q.monthlyCredits);assert.equal(Date.parse(g.availableAt),Date.parse("2026-12-27T00:00:00Z")+i*30*86400000);}
 assert.equal(new Set(schedule.grants.map(g=>g.availableAt)).size,schedule.grants.length);
 assert.equal(q.checkoutEnabled,false);
}
for(const p of Object.values(businessWhopPlans)){assert(!spaceWhopPlanById(p.planId));assert(!isSpaceWhopProduct(p.productId));}
assert.throws(()=>spaceGrantSchedule(spaceWhopPlans.starter_monthly,"not-a-date"));
console.log("PASS: 6 plans, 6 disjoint Business plans, pricing/trial/currency/identity failures, 1/12 installment schedule; checkout disabled");
const {readSpacePlan}=await import("../src/lib/space-whop-plan-read.ts");
const plan=spaceWhopPlans.starter_monthly;
const fixture={id:plan.planId,company:{id:BUSINESS_WHOP_COMPANY_ID},product:{id:plan.productId},currency:"usd",plan_type:"renewal",billing_period:30,expiration_days:null,initial_price:0,renewal_price:19,trial_period_days:null,initial_price_due:{currency:"usd",amount:"19.00"},metadata:{credits_per_month:"1500",private:"DO_NOT_RETURN"}};
const calls=[];
const mock=async(url,init)=>{calls.push([url,init.next.revalidate]);return url.includes("/variants/")?new Response("private upstream body",{status:404}):Response.json(fixture)};
const result=await readSpacePlan(plan,"test-secret",mock);
assert.equal(result.verified,true);assert.equal(result.checkoutEnabled,false);assert.equal(calls.length,2);
assert(calls.every(c=>c[1]===300));assert(!JSON.stringify(result).includes("DO_NOT_RETURN"));assert(!JSON.stringify(result).includes("test-secret"));
const missing=await readSpacePlan(plan,"test-secret",async()=>Response.json({...fixture,initial_price_due:undefined,trial_period_days:1}));
assert.equal(missing.verified,false);assert(missing.attempts.every(a=>a.checks?.dueNow===false&&a.checks?.noTrial===false));
assert(!verifySpaceWhopVariant({...fixture,billing_type:"one_time"},plan));
console.log("PASS: versioned fallback, strict missing evidence, conflicts, no upstream data leakage");

