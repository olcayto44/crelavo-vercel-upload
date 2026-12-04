const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs"),crypto=require("node:crypto"),sharp=require("sharp");
const {buildImageStagePlan,stageCreditNotice,activeStageCategories}=load("src/lib/studio-agent/stage-plan.ts");
const {executeStage}=load("src/lib/studio-agent/stage-execution.ts");
const jobId="11111111-1111-4111-8111-111111111111",userId="22222222-2222-4222-8222-222222222222",token="33333333-3333-4333-8333-333333333333";
const tariff={version:"fixture-v1",credits:100,maxMicroUSD:40000};
const draft={jobId,category:"image",title:"Test visuals",brief:"Professional blue and gold design",aspect:"1:1",count:2,autoResume:true};
(async()=>{
 assert.equal(activeStageCategories.length,28);
 const {selectImageStagePlan}=load("src/lib/studio-agent/stage-image-provider-selection.ts");
 const {estimatedStageUnitMicroUSD}=load("src/lib/studio-agent/stage-commercial-policy.ts");
 assert.equal(estimatedStageUnitMicroUSD("minimax"),3500);
 assert.equal(estimatedStageUnitMicroUSD("stability"),30000);
 assert.equal(estimatedStageUnitMicroUSD("stability","upscale"),20000);
 assert.equal(estimatedStageUnitMicroUSD("stability","outpaint"),40000);
 assert.equal(estimatedStageUnitMicroUSD("stability","remove_background"),50000);
 assert.throws(()=>estimatedStageUnitMicroUSD("minimax","upscale"));
 assert.throws(()=>estimatedStageUnitMicroUSD("stability","unknown"));

 const routingTariff={version:"routing-fixture",credits:10000,maxMicroUSD:40000,editCredits:10000,editMaxMicroUSD:50000};
 const opts={readiness:{minimax:true,stability:true,stabilityEdit:true},availableCredits:20000,maximumTotalMicroUSD:80000};
 const pick=selectImageStagePlan(draft,routingTariff,opts);
 assert.equal(pick.state,"candidate");assert.equal(pick.plan.provider,"minimax");assert.equal(pick.estimatedMicroUSD,7000);assert.equal(pick.dispatchEnabled,false);assert.equal(pick.estimateOnly,true);
 assert.equal(selectImageStagePlan(draft,routingTariff,{...opts,preferredProvider:"stability"}).plan.provider,"stability");
 assert.equal(selectImageStagePlan(draft,routingTariff,{...opts,readiness:{...opts.readiness,minimax:false}}).plan.provider,"stability");
 assert.equal(selectImageStagePlan({...draft,category:"virtual_model_studio"},routingTariff,{...opts,preferredProvider:"stability"}).plan.provider,"minimax");
 assert.equal(selectImageStagePlan({...draft,category:"virtual_model_studio"},routingTariff,{...opts,readiness:{...opts.readiness,minimax:false}}).state,"no_eligible_provider");
 const edit={...draft,count:1,operation:"inpaint",source:{jobId,ordinal:0},referenceConsent:true,mask:"fixture"};
 assert.equal(selectImageStagePlan(edit,routingTariff,opts).plan.provider,"stability");
 assert.equal(selectImageStagePlan(edit,routingTariff,{...opts,readiness:{...opts.readiness,stabilityEdit:false}}).state,"no_eligible_provider");
 const low=selectImageStagePlan(draft,routingTariff,{...opts,availableCredits:19999});assert.equal(low.state,"paused_credits");assert.equal(low.shortfall,1);
 assert.equal(selectImageStagePlan(draft,routingTariff,{...opts,maximumTotalMicroUSD:79999}).state,"no_eligible_provider");
 assert.equal(selectImageStagePlan(draft,routingTariff,{...opts,readiness:{minimax:false,stability:false,stabilityEdit:false}}).state,"no_eligible_provider");
 assert.throws(()=>selectImageStagePlan(draft,routingTariff,{...opts,availableCredits:-1}));
 console.log("PASS advisory image provider routing, reference restrictions, budgets and credit pause");
 const fs=require("node:fs");
 const envSource=fs.readFileSync("src/lib/studio-agent/stage-environment.ts","utf8");
 assert(envSource.includes('return Boolean(e.scope==="isolated"&&tariff&&stageCommercialReview'));
 console.log("PASS legacy estimate settlement isolated-environment release guard (source check)");

 const api=fs.readFileSync("src/app/api/studio/stage-jobs/route.ts","utf8");
 const ui=fs.readFileSync("src/components/studio/StageProductionWorkspace.tsx","utf8");
 const recommendStart=api.indexOf('if(v.action==="recommend")');
 const recommendEnd=api.indexOf('if(!stageEnabled(e,user))',recommendStart);
 assert(recommendStart>=0&&recommendEnd>recommendStart);
 const advisory=api.slice(recommendStart,recommendEnd);
 for(const token of ['e.scope!=="isolated"','e.canary!==user','CRELAVO_STAGE_IMAGE_RECOMMENDATION_TEST_ENABLED','recommendation_text_only','.eq("user_id",user)','balance-reserved','estimateOnly:true','dispatchEnabled:false'])assert(advisory.includes(token),token);
 assert(!/\.rpc\(|runNextStage\(|generateStage|studio_stage_create/.test(advisory));
 assert(api.indexOf('v.planHash!==plan.planHash')<api.indexOf('e.db.rpc("studio_stage_create"'));
 assert(api.includes('v.approvedCredits!==plan.totalCredits'));
 const uiStart=ui.indexOf("async function recommend()"),uiEnd=ui.indexOf("async function prepare()",uiStart);
 assert(uiStart>=0&&uiEnd>uiStart);
 const uiAdvisory=ui.slice(uiStart,uiEnd);
 for(const token of ['action:"recommend"','epoch!==recommendationEpoch.current','uid!==owner.current','d.dispatchEnabled!==false','d.estimateOnly!==true'])assert(uiAdvisory.includes(token),token);
 assert(!/action:"create"|confirmProduction:true|setQuote\(/.test(uiAdvisory));
 assert(ui.includes('recommendationEnabled&&!operation&&!reference&&!source'));
 console.log("PASS isolated recommendation API and UI separation from production (source wiring guards)");

 const plan=buildImageStagePlan(draft,tariff);
 assert.equal(plan.totalCredits,200);assert.equal(plan.steps.length,2);
 assert.equal(buildImageStagePlan({...draft,category:"brand_kit"},tariff).steps.length,2);
 assert.equal(buildImageStagePlan({...draft,category:"virtual_model_studio"},tariff).steps[1].input.referenceFromFirst,true);
 assert.throws(()=>buildImageStagePlan({...draft,category:"visual_clone"},tariff));
 assert.throws(()=>buildImageStagePlan({...draft,category:"documentary"},tariff));
 assert.equal(stageCreditNotice(50,100,100,"paused_credits").shortfall,50);
 assert.equal(stageCreditNotice(5,100,100,"queued").level,"low");
 assert.equal(stageCreditNotice(0,0,0,"ready").level,"none");
 let claims=0,generations=0,settles=0,available=150,next=0,state="queued",base64="";
 const bytes=await sharp({create:{width:1024,height:1024,channels:3,background:"#284167"}}).png().toBuffer();
 const generated={state:"artifact_validated",bytes,receipt:{provider:"minimax",model:"image-01",providerRequestId:"fixture-image-1",sha256:crypto.createHash("sha256").update(bytes).digest("hex"),imageCount:1,width:1024,height:1024,mime:"image/png",costState:"pending_reconciliation"}};
 const job={id:jobId,user_id:userId,category:"image",plan_hash:plan.planHash,tariff_version:tariff.version,state,auto_resume:true};
 const deps={enabled:()=>true,tariffVersion:tariff.version,credits:100,loadFirstArtifact:async()=>base64,
  rpc:async(name,args)=>{
   if(name==="studio_stage_claim"){claims++;if(state==="running"||state==="ready")return {data:{state,claimed:false},error:null};if(available<100){state="paused_credits";return {data:{state,claimed:false,available,required:100,shortfall:100-available},error:null};}state="running";available-=100;return {data:{claimed:true,state,ordinal:next,token,operation:"image_generate",input:plan.steps[next].input,credits:100},error:null};}
   assert.equal(name,"studio_stage_finish");assert.equal(args.p_outcome,"ready");assert.equal(args.p_ordinal,next);assert.equal(args.p_token,token);base64=args.p_artifact;assert.equal(crypto.createHash("sha256").update(Buffer.from(base64,"base64")).digest("hex"),args.p_receipt.deliverySha256);settles++;next++;state=next===2?"ready":available<100?"paused_credits":"queued";return {data:{state},error:null};
  },generate:async()=>{generations++;return generated;}
 };
 assert.equal((await executeStage(job,{...deps,enabled:()=>false})).dispatched,false);assert.equal(claims,0);
 await executeStage(job,deps);assert.equal(state,"paused_credits");assert.equal(generations,1);assert.equal(settles,1);
 await executeStage(job,deps);assert.equal(generations,1);
 available+=50;await executeStage(job,deps);assert.equal(state,"ready");assert.equal(generations,2);assert.equal(settles,2);
 await executeStage(job,deps);assert.equal(generations,2);assert.equal(available,0);
 // Exercise actual execution boundary with isolated RPC fixtures, not a paid provider.
 const outcomes=[];
 let paidCalls=0;
 const guardDeps={...deps,rpc:async(name,args)=>{
  if(name==="studio_stage_claim")return {data:{claimed:true,state:"running",ordinal:0,token,operation:"image_generate",input:plan.steps[0].input,credits:100},error:null};
  assert.equal(name,"studio_stage_finish");outcomes.push(args);return {data:{state:"failed"},error:null};
 },generate:async()=>{paidCalls++;throw Error("unexpected provider call");}};
 const wrongProvider=await executeStage(job,{...guardDeps,imageProvider:"stability"});
 assert.equal(wrongProvider.dispatched,false);assert.equal(paidCalls,0);assert.equal(outcomes.length,1);assert.equal(outcomes[0].p_outcome,"not_dispatched");assert.equal(outcomes[0].p_artifact,null);
 outcomes.length=0;
 const wrongTariff=await executeStage(job,{...guardDeps,tariffVersion:"changed"});
 assert.equal(wrongTariff.dispatched,false);assert.equal(paidCalls,0);assert.equal(outcomes.length,0);
 const uncertain=await executeStage(job,{...guardDeps,generate:async()=>{paidCalls++;return {state:"reconciliation_required",code:"image_provider_outcome_unconfirmed"};}});
 assert.equal(uncertain.dispatched,true);assert.equal(paidCalls,1);assert.equal(outcomes.length,1);assert.equal(outcomes[0].p_outcome,"uncertain");assert.equal(outcomes[0].p_artifact,null);
 outcomes.length=0;
 await executeStage(job,{...guardDeps,generate:async()=>{paidCalls++;return {...generated,receipt:{...generated.receipt,provider:"stability",model:"core"}};}});
 assert.equal(paidCalls,2);assert.equal(outcomes.length,1);assert.equal(outcomes[0].p_outcome,"uncertain");
 console.log("PASS execution provider lock, changed tariff, uncertain outcomes and receipt mismatch (mock transport)");
 outcomes.length=0;
 let checks=0;
 const callsBeforeRevocation=paidCalls;
 const revoked=await executeStage(job,{...guardDeps,enabled:()=>++checks<3});
 assert.equal(revoked.dispatched,false);assert.equal(paidCalls,callsBeforeRevocation);
 assert.equal(outcomes.length,1);assert.equal(outcomes[0].p_outcome,"not_dispatched");
 assert.equal(outcomes[0].p_code,"authorization_changed_before_dispatch");
 let finishAttempts=0;checks=0;
 await assert.rejects(()=>executeStage(job,{...guardDeps,enabled:()=>++checks<3,rpc:async(name,args)=>{
  if(name==="studio_stage_finish"){finishAttempts++;assert.equal(args.p_outcome,"not_dispatched");return {data:null,error:"fixture settlement unavailable"};}
  return guardDeps.rpc(name,args);
 }}),/stage_settlement_unconfirmed/);
 assert.equal(finishAttempts,1);assert.equal(paidCalls,callsBeforeRevocation);
 console.log("PASS revoked authorization before dispatch and failed release never reported as paid dispatch");
 outcomes.length=0;
 const callsBeforeBudget=paidCalls;
 for(const maximum of [3499,0,-1,NaN,3500.5]){
  outcomes.length=0;
  const denied=await executeStage(job,{...guardDeps,maxMicroUSD:maximum});
  assert.equal(denied.dispatched,false);assert.equal(paidCalls,callsBeforeBudget);
  assert.equal(outcomes.length,1);assert.equal(outcomes[0].p_outcome,"not_dispatched");
  assert.equal(outcomes[0].p_code,"provider_estimate_exceeds_budget");
 }
 outcomes.length=0;
 const exactBudget=await executeStage(job,{...guardDeps,maxMicroUSD:3500,generate:async()=>{paidCalls++;return generated;}});
 assert.equal(exactBudget.dispatched,true);assert.equal(paidCalls,callsBeforeBudget+1);
 assert.equal(outcomes[0].p_receipt.estimatedProviderMicroUSD,3500);
 assert.equal(outcomes[0].p_receipt.costState,"pending_reconciliation");
 console.log("PASS actual execution budget boundary, no provider call on invalid budget, estimate remains unverified");


 console.log("Studio stage smoke: 28 active categories; four image scopes; verified WebP fixture, low-credit pause, resume without duplicate dispatch (mock transport)");
})().catch(e=>{console.error(e);process.exitCode=1;});
