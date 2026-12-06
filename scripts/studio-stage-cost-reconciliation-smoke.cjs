const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {reconcileVerifiedStageOnce}=load("src/lib/studio-agent/stage-cost-reconciliation.ts");
const {createHash}=require("node:crypto");
const {recoveryAuthorized,runCentralRecovery,recoveryLanes}=load("src/lib/studio-agent/central-recovery-contract.ts");
const {recommendCentralModel}=load("src/lib/studio-agent/central-model-selection.ts");
(async()=>{
const token="a".repeat(64),hash=createHash("sha256").update(token).digest("hex");
assert(recoveryAuthorized("Bearer "+token,hash));assert(!recoveryAuthorized("Bearer "+"b".repeat(64),hash));assert(!recoveryAuthorized(null,hash));assert(!recoveryAuthorized("Bearer "+token,undefined));
const out=await runCentralRecovery({rpc:async(name,args)=>{assert.equal(name,"studio_central_recover_once");return {data:{lane:args.p_lane,state:"idle",processed:0,paidDispatch:false},error:null}}});
assert.equal(out.ok,true);assert.deepEqual(out.results.map(x=>x.lane),recoveryLanes);
const bad=await runCentralRecovery({rpc:async(name,args)=>({data:{lane:args.p_lane,state:"idle",processed:0,paidDispatch:args.p_lane==="stage"},error:null})});
assert.equal(bad.ok,false);assert.equal(bad.results[0].processed,null);
const candidate={id:"reviewed",provider:"fixture",model:"fixture",contract:"video-4s-1080p-audio",accessVerified:true,artifactVerified:true,reviewedTariff:true,liveCustomerApproved:true,costCeilingMicroUSD:300000,qualityScore:90,capacityVerified:true,availableSlots:1};
const settings={contract:candidate.contract,budgetMicroUSD:400000,minimumQuality:80,mode:"economy"};
const recommendation=recommendCentralModel({...settings,candidates:[candidate,{...candidate,id:"cheaper-unverified",costCeilingMicroUSD:50000,reviewedTariff:false},{...candidate,id:"wrong-contract",contract:"image",costCeilingMicroUSD:1000}]});
assert.equal(recommendation.recommended,"reviewed");assert.equal(recommendation.dispatchEnabled,false);assert.equal(recommendation.automaticFallback,false);
assert.equal(recommendCentralModel({...settings,candidates:[{...candidate,capacityVerified:false}]}).recommended,null);
assert.equal(recommendCentralModel({...settings,candidates:[{...candidate,accessVerified:"true"}]}).recommended,null);
assert.equal(recommendCentralModel({...settings,candidates:[{...candidate,liveCustomerApproved:1}]}).recommended,null);
assert.throws(()=>recommendCentralModel({...settings,candidates:[candidate,candidate]}),/invalid_candidate_identity/);
assert.throws(()=>recommendCentralModel({...settings,mode:"unknown",candidates:[candidate]}),/invalid_selection/);
assert.throws(()=>recommendCentralModel({...settings,candidates:[{...candidate,id:""}]}),/invalid_candidate_identity/);
await require("./central-production-recovery.cjs").run({}).then(x=>assert.equal(x.state,"disabled"));
console.log("PASS central recovery scope, dedicated hash authentication, independent lanes, evidence-gated model comparison, no new paid dispatch");
if(process.env.VERCEL_ENV==="production"&&process.env.VERCEL_GIT_COMMIT_REF==="release/central-production-closure-20261205"){
 const {checkOrdinaryProviders}=load("src/lib/provider-readonly-audit.ts");
 const {reviewWebsiteModelAccess}=load("src/lib/website-release-review.ts");
 const [providers,website]=await Promise.all([checkOrdinaryProviders(process.env),reviewWebsiteModelAccess(process.env)]);
 console.log("CENTRAL_PROVIDER_READONLY "+JSON.stringify({providers,website,paidDispatch:false,creditsChanged:false}));
}
let calls=0;const db={rpc:async(name)=>{calls++;assert.equal(name,"studio_stage_reconcile_next");return {data:{state:"ready",processed:1},error:null}}};
assert.deepEqual(await reconcileVerifiedStageOnce(db),{state:"ready",processed:1,paidDispatch:false});assert.equal(calls,1);
assert.deepEqual(await reconcileVerifiedStageOnce({rpc:async()=>({data:{state:"idle",processed:0},error:null})}),{state:"idle",processed:0,paidDispatch:false});
for(const data of [null,{state:"ready",processed:0},{state:"idle",processed:1},{state:"ready",processed:2},{state:"unknown",processed:1}, {state:"ready",processed:1,paidDispatch:true},{state:"ready",processed:1,paidDispatch:"false"},[]])await assert.rejects(()=>reconcileVerifiedStageOnce({rpc:async()=>({data,error:null})}));
await assert.rejects(()=>reconcileVerifiedStageOnce({rpc:async()=>({data:null,error:"rpc failed"})}));
const route=fs.readFileSync("src/app/api/studio/stage-worker/route.ts","utf8");
assert(route.includes('e.scope==="production"'));assert(route.includes('reconcileVerifiedStageOnce(e.db)'));assert(route.indexOf("timingSafeEqual(Buffer")<route.indexOf("reconcileVerifiedStageOnce(e.db)"));
console.log("PASS verified-cost worker: one atomic settlement call, no provider dispatch, production/auth guard, malformed replies denied");
})().catch(e=>{console.error(e);process.exitCode=1});
