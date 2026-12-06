const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {studioVideoReport}=load("src/lib/studio-agent/studio-video-admin-report.ts");
const row=(id,state="reserved")=>({id,user_id:"fixture-owner",pack_id:"controlled_1080p_video_test",credits:600,duration:4,aspect:"16:9",estimated_micro_usd:320000,state,created_at:"2026-12-02T00:00:00Z"});
const a=(id,state="finished_review")=>({reservation_id:id,user_id:"fixture-owner",state,task_id:"task-"+id,reported_credits:64,updated_at:"2026-12-02T00:00:00Z"});
const file=id=>({reservation_id:id,user_id:"fixture-owner",task_id:"task-"+id,width:1920,height:1080,byte_length:1234});
const cost=id=>({reservation_id:id,task_id:"task-"+id,actual_micro_usd:320000});
const result=studioVideoReport([row("held"),row("unknown"),row("file"),row("cost"),row("ok","settled"),row("wrong","settled"),row("cancel","cancelled")],[a("unknown","submission_unknown"),a("file"),a("cost"),a("ok"),a("wrong")],[],[file("cost"),file("ok"),file("wrong")],[cost("ok"),{...cost("wrong"),task_id:"unrelated"}]);
assert.deepEqual(result.entries.map(x=>x.phase),["held","review","artifact_review","cost_review","settled","inconsistent","cancelled"]);
assert.equal(result.knownCostMicroUSD,320000);assert.equal(result.settledCredits,600);assert.equal(result.heldCredits,2400);assert.equal(result.missingCostCount,5);
assert.equal(result.entries[5].actualMicroUSD,null);assert.equal(result.entries[5].delivery,false);
assert(!JSON.stringify(result).includes("fixture-owner"));assert(!JSON.stringify(result).includes("task-ok"));
console.log("PASS: report phases, exact task cost evidence, missing cost and held/settled credits; synthetic only.");

const {videoEditPilotSources,summarizeVideoEditPilots,verifiedVideoEditContribution}=load("src/lib/studio-video-edit-admin-report.ts");
const pilots=videoEditPilotSources.map((s,i)=>({id:s.id,model:s.model,estimated_micro_usd:s.cap,state:"verified_technical",task_id:"11111111-1111-4111-8111-"+String(i+1).padStart(12,"0"),receipt:{actualMicroUSD:s.cap,evidence:"fal-billing-event:"+"a".repeat(64)},user_id:"PRIVATE_FIXTURE_OWNER"}));
const report=summarizeVideoEditPilots(pilots);
assert.equal(report.rows.length,7);assert.equal(report.verifiedCostMicroUSD,644000);assert.equal(report.missingCostCount,0);assert.equal(report.profitMicroUSD,null);assert.equal(report.netRevenueMicroUSD,null);
assert(!JSON.stringify(report).includes("PRIVATE_FIXTURE_OWNER"));assert(!JSON.stringify(report).includes(pilots[0].task_id));assert(!JSON.stringify(report).includes(pilots[0].receipt.evidence));
const mixed=summarizeVideoEditPilots([null,{...pilots[1],receipt:null},{...pilots[2],task_id:pilots[3].task_id},pilots[3],{...pilots[4],receipt:{...pilots[4].receipt,actualMicroUSD:9000}},pilots[5],pilots[6]]);
assert.equal(mixed.missingCostCount,4);assert.equal(mixed.rows[4].overBudget,true);assert.equal(mixed.rows[4].technicalVerified,false);assert.equal(mixed.verifiedCostMicroUSD,45000);
const terms={netRevenueMicroUSD:100000,providerCostMicroUSD:30000,otherVariableCostMicroUSD:10000,revenueVerified:true,costVerified:true};
assert.deepEqual(verifiedVideoEditContribution(terms),{contributionMicroUSD:60000,marginPercent:60});assert.equal(verifiedVideoEditContribution({...terms,revenueVerified:false}),null);assert.equal(verifiedVideoEditContribution({...terms,otherVariableCostMicroUSD:null}),null);assert.equal(verifiedVideoEditContribution({...terms,netRevenueMicroUSD:0}).marginPercent,null);assert.equal(verifiedVideoEditContribution({...terms,netRevenueMicroUSD:10000}).contributionMicroUSD,-30000);
const page=require("node:fs").readFileSync("src/app/admin/studio-reconciliation/page.tsx","utf8");
assert(page.indexOf("isOwnerMonitorAllowed(session.email")<page.indexOf("videoEditPilotSources.map"));assert(page.includes('e?.scope==="isolated"'));assert(page.includes("e.db.from(source.table)"));assert(page.includes("Gerçek katkı kârı / marjı"));
console.log("PASS isolated video-edit pilot cost report, duplicate and unavailable evidence, owner-only view, no invented commercial profit");

const {whopPaymentReadiness}=load("src/lib/studio-agent/whop-readiness.ts");
(async()=>{
 const env={VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://yahegfagwxvixjnybkaw.supabase.co",WHOP_COMPANY_ID:"biz_fixture",WHOP_API_KEY:"fixture-secret"};
 let calls=0;
 const send=async(url,opts)=>{calls++;assert.equal(url.origin,"https://api.whop.com");assert.equal(url.pathname,"/api/v1/payments");assert.equal(url.searchParams.get("company_id"),"biz_fixture");assert.equal(url.searchParams.get("first"),"1");assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");return new Response(JSON.stringify({data:[{company:{id:"biz_fixture"},id:"pay_fixture",amount_after_fees:10,user:{email:"private@example.invalid"}}],page_info:{has_next_page:false}}));};
 const good=await whopPaymentReadiness(env,send);assert.equal(good.state,"verified_read");assert.equal(good.paymentRecordPresent,true);assert.equal(good.feeFieldPresent,true);assert.equal(good.netRevenueVerified,false);assert.equal(good.creditsChanged,false);assert.equal(good.paidRequests,0);assert(!JSON.stringify(good).includes("private"));assert(!JSON.stringify(good).includes("pay_fixture"));
 assert.equal((await whopPaymentReadiness({...env,VERCEL_ENV:"preview"},send)).state,"environment_disabled");
 assert.equal((await whopPaymentReadiness({...env,WHOP_API_KEY:""},send)).state,"configuration_required");assert.equal(calls,1);
 let lookupCalls=0;
 const discover=async(url,opts)=>{
  lookupCalls++;assert.equal(opts.method,"GET");
  if(url.pathname.startsWith("/api/v1/plans/"))return new Response(JSON.stringify({id:url.pathname.split("/").pop(),company:{id:"biz_fixture"}}));
  return send(url,opts);
 };
 const discovered=await whopPaymentReadiness({...env,WHOP_COMPANY_ID:""},discover);assert.equal(discovered.state,"verified_read");assert.equal(discovered.companyScope,"matched_plans");assert.equal(lookupCalls,3);
 let mismatchCalls=0;
 const mismatch=await whopPaymentReadiness({...env,WHOP_COMPANY_ID:""},async(url)=>{
  mismatchCalls++;assert(url.pathname.startsWith("/api/v1/plans/"));return new Response(JSON.stringify({id:url.pathname.split("/").pop(),company:{id:"biz_fixture"+mismatchCalls}}));
 });
 assert.equal(mismatch.state,"read_unconfirmed");assert.equal(mismatchCalls,2);
 assert.equal((await whopPaymentReadiness(env,async()=>new Response("",{status:403}))).state,"read_unconfirmed");
 assert.equal((await whopPaymentReadiness(env,async()=>new Response(JSON.stringify({data:[{company:{id:"biz_wrong"},id:"pay_fixture"}],page_info:{has_next_page:false}})))).state,"read_unconfirmed");
 const empty=await whopPaymentReadiness(env,async()=>new Response(JSON.stringify({data:[],page_info:{has_next_page:false}})));assert.equal(empty.state,"verified_read");assert.equal(empty.paymentRecordPresent,false);
 assert(page.includes("launch?await whopPaymentReadiness():null"));
 console.log("PASS Whop read-only merchant probe: company scoping, no PII, configuration/permission errors and no payment or credit mutation (mock transport)");
})().catch(e=>{console.error(e);process.exitCode=1;});

const catalogue=load("src/lib/data.ts"),rollover=load("src/lib/credit-rollover.ts"),whopCatalogue=load("src/lib/whop.ts");
const auditedCreditTerms=[
 ["pro","monthly",29,5,2500],["pro","yearly",290,5,30000],
 ["business","monthly",59,10,12000],["business","yearly",590,10,144000],
 ["team","monthly",130,20,12000],["team","yearly",1300,20,174000],
 ["ultra","monthly",199,15,25000],["ultra","yearly",1990,15,300000],
 ["topup_starter","one_time",10,0,800],["topup_creator","one_time",25,0,2500],["topup_business","one_time",60,0,7000]
];
const checkedPlanIds=new Set();
for(const [id,billing,price,preview,credits] of auditedCreditTerms){
 const product=catalogue.findPaymentProduct(id);assert(product);
 assert.equal(billing==="yearly"?product.yearlyPriceUsd??product.priceUsd*10:product.priceUsd,price);
 assert.equal(product.setupFeeUsd??0,preview);assert.equal(rollover.creditsForBilling(product,billing),credits);
 const plan=whopCatalogue.whopPlanIdForProduct(id,billing);assert(/^plan_/.test(plan)&&!checkedPlanIds.has(plan));checkedPlanIds.add(plan);
 assert.equal(whopCatalogue.whopProductForPlanId(plan).productId,id);
}
assert.equal(checkedPlanIds.size,11);assert.equal(catalogue.findPaymentProduct("pro_24h_free_trial").priceUsd,9.99);
const pricingSource=require("node:fs").readFileSync("src/components/PricingPageBody.tsx","utf8");
assert(pricingSource.includes('creditsForBilling(p, "yearly")'));assert(pricingSource.includes('["topup_creator", "topup_business"].map'));assert(!pricingSource.includes('9,000 credits / mo'));
console.log("PASS eleven credit terms match audited Whop prices, annual entitlements and shared catalogue; hidden Starter not displayed, legacy trial unchanged");
