const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {centralVideoQuote,videoModels}=load("src/lib/studio-agent/central-video-policy.ts");
const {getCategory}=load("src/lib/crelavo/categoryCatalog.ts");
const {studioConversationClientScript}=load("src/lib/studio-agent/conversation-client.ts");
new Function(studioConversationClientScript);
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
const packs=getCategory("video").packs;
assert.equal(videoModels.length,4);
for(const model of videoModels)for(const pack of packs){
 const brief={modelId:model.id,packId:pack.id,prompt:"A synthetic product scene",duration:5,aspect:"16:9"};
 if(!model.quoteReady){assert.throws(()=>centralVideoQuote(brief,owner,0,{}),/video_model_contract_review/);continue;}
 const q=centralVideoQuote(brief,owner,0,{});
 assert.equal(q.packageCredits,pack.credits);assert.equal(q.creditCheck.status,402);assert.equal(q.dispatchEnabled,false);
 assert.notEqual(q.planHash,centralVideoQuote(brief,other,0,{}).planHash);
 assert.notEqual(q.planHash,centralVideoQuote({...brief,prompt:"A revised synthetic scene"},owner,0,{}).planHash);
 assert.notEqual(q.planHash,centralVideoQuote({...brief,aspect:"9:16"},owner,0,{}).planHash);
 assert.notEqual(q.planHash,centralVideoQuote({...brief,duration:6},owner,0,{}).planHash);
 assert.throws(()=>centralVideoQuote({...brief,referenceUrls:["https://example.test/ref.png"]},owner,0,{}));
}
const route=fs.readFileSync("src/app/api/studio/video-quote/route.ts","utf8");
assert(route.includes('CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED==="1"'));
assert(route.includes('CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID!==owner'));
assert(route.includes('bwzxdxqgrgbsvndinmrv.supabase.co'));
assert(route.includes('req.headers.get("origin")!==new URL(req.url).origin'));
for(const part of ["videoModels||[]","videoPacks||[]","/api/studio/video-quote","!Object.keys(d.refs).length","JSON.stringify(d)===identity","q.dispatchEnabled!==false"])assert(studioConversationClientScript.includes(part),part);
console.log("PASS: video Studio quote wiring, client script syntax, owner/model/package/prompt/format/duration hash, test canary and no dispatch. Browser acceptance pending.");

const {draftVideoEditCommercialQuote}=load("src/lib/studio-video-edit-special-provider.ts");
// Synthetic commercial terms only; never a live credit price.
const terms={netMicroUSDPerCredit:1000,variableOverheadMicroUSD:10000,marginBasisPoints:4000};
const cases=[
 [{operation:"upscale",seconds:4.2,target:"1080p"},36000],
 [{operation:"upscale",seconds:4.2,target:"2k"},72000],
 [{operation:"upscale",seconds:4.2,target:"4k"},144000],
 [{operation:"enhance",seconds:4.2,maxProviderUnits:20},200000],
 [{operation:"background",seconds:4.24},250000],
 [{operation:"object",seconds:4.25,maxProviderUnits:2},100000],
 [{operation:"subtitles",seconds:65,audioChunks:[65]},16000],
 [{operation:"semantic_clipping",seconds:65,audioChunks:[65],maxSemanticMicroUSD:20000},36000]
];
for(const [input,cost] of cases){
 const q=draftVideoEditCommercialQuote(input,terms);
 assert.equal(q.providerCostMicroUSD,cost);
 assert.equal(q.suggestedCredits,Math.ceil((cost+10000)/600));
 assert.equal(q.active,false);assert.equal(q.dispatchEnabled,false);assert.equal(q.accountRateVerified,false);
}
assert.throws(()=>draftVideoEditCommercialQuote({operation:"enhance",seconds:5,maxProviderUnits:0},terms));
assert.throws(()=>draftVideoEditCommercialQuote({operation:"semantic_clipping",seconds:65,audioChunks:[60],maxSemanticMicroUSD:20000},terms));
assert.throws(()=>draftVideoEditCommercialQuote({operation:"background",seconds:30},terms));
assert.throws(()=>draftVideoEditCommercialQuote({operation:"object",seconds:5,maxProviderUnits:2},{...terms,netMicroUSDPerCredit:0}));
assert.throws(()=>draftVideoEditCommercialQuote({operation:"subtitles",seconds:8,audioChunks:[8]},{...terms,marginBasisPoints:10000}));
console.log("PASS video-edit commercial drafts: distinct billing units, combined semantic costs, rounded credits, invalid inputs and no activation");

const {planVideoEditQueue}=load("src/lib/studio-video-edit-queue-policy.ts");
const queueNow=1800000000000,queueAt=new Date(queueNow-1000).toISOString();
const queueId="33333333-3333-4333-8333-333333333333",queueProject="44444444-4444-4444-8444-444444444444",task="55555555-5555-4555-8555-555555555555";
const res={id:queueId,user_id:owner,project_id:queueProject,state:"reserved",operation:"upscale",target:"1080p",estimated_micro_usd:36000,created_at:queueAt};
const release={reservation_id:queueId,request_hash:"a".repeat(64),max_micro_usd:36000,expires_at:new Date(queueNow+60000).toISOString()};
const attempt={reservation_id:queueId,request_hash:"a".repeat(64),state:"submitted",provider_task_id:task};
const row={reservation:res,attempt:null,release:null};
const plan=(r=row)=>planVideoEditQueue([r],owner,queueNow);
assert.equal(plan().jobs[0].action,"await_release");
assert.equal(plan({...row,release}).jobs[0].action,"await_explicit_submit");
assert.equal(plan({...row,release:{...release,max_micro_usd:35999}}).jobs[0].action,"await_release");
assert.equal(plan({...row,release:{...release,expires_at:queueAt}}).jobs[0].action,"await_release");
assert.equal(plan({...row,attempt}).nextOriginalPoll,queueId);
assert.equal(plan({...row,attempt:{...attempt,state:"submission_unknown",provider_task_id:null}}).jobs[0].action,"manual_review");
assert.equal(plan({...row,attempt:{...attempt,state:"claimed",provider_task_id:null}}).nextOriginalPoll,null);
assert.equal(plan({...row,reservation:{...res,state:"refunded"}}).jobs[0].action,"terminal");
assert.equal(plan({...row,reservation:{...res,operation:"enhance"}}).jobs[0].action,"manual_review");
assert.equal(plan({...row,release}).jobs[0].mayAutoSubmit,false);
assert.equal(plan().walletWrites,false);assert.equal(plan().dispatchEnabled,false);
assert.throws(()=>plan({...row,reservation:{...res,user_id:other}}));
assert.throws(()=>plan({...row,attempt:{...attempt,reservation_id:other}}));
assert.throws(()=>planVideoEditQueue([row,row],owner,queueNow));
assert.throws(()=>planVideoEditQueue(Array(21).fill(row),owner,queueNow));
const worker=fs.readFileSync("scripts/studio-video-edit-run-once.mjs","utf8");
assert(worker.includes('mode==="queue-check"'));assert(worker.includes('STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED!=="0"'));assert(worker.includes('planVideoEditQueue(joined,owner)'));
console.log("PASS isolated read-only video-edit queue: scope, release caps and expiry, original-task recovery, no resubmit, no wallet writes");

const {prepareVideoEditSettlement,validateVideoEditSettlementResult}=load("src/lib/studio-video-edit-settlement-policy.ts");
const receipt={state:"receipt",taskId:task,actualMicroUSD:30000,evidence:"fal-billing-event:"+"b".repeat(64),unit:"seconds",quantity:5};
const media={sha256:"c".repeat(64),bytes:50000,width:1920,height:1080,durationMs:4200};
const settlement={reservationId:queueId,taskId:task,providerState:"completed_review",maxMicroUSD:36000,receipt,artifact:media};
const paid=prepareVideoEditSettlement(settlement);assert.equal(paid.expectedState,"settled");assert.equal(paid.row.outcome,"delivered");assert.equal(paid.walletWrites,false);
const failure={...settlement,providerState:"failed_review",receipt:{...receipt,actualMicroUSD:0},artifact:null};
assert.equal(prepareVideoEditSettlement(failure).expectedState,"refunded");
for(const bad of [{...settlement,artifact:null},{...settlement,receipt:{...receipt,taskId:other}},{...settlement,receipt:{...receipt,actualMicroUSD:36001}},{...settlement,receipt:{...receipt,actualMicroUSD:0}},{...settlement,receipt:{...receipt,state:"pending"}},{...settlement,receipt:{...receipt,evidence:"unverified"}},{...failure,receipt},{...failure,artifact:media}])assert.throws(()=>prepareVideoEditSettlement(bad));
assert.equal(validateVideoEditSettlementResult({state:"settled"},"settled").confirmed,true);
assert.equal(validateVideoEditSettlementResult({state:"refunded"},"refunded").confirmed,true);
for(const result of [null,{}, {state:"reconcile_required"},{state:"refunded"}])assert.throws(()=>validateVideoEditSettlementResult(result,"settled"));
assert(worker.includes("prepareVideoEditSettlement({reservationId:id"));assert(worker.includes("validateVideoEditSettlementResult(finished,settlement.expectedState)"));
console.log("PASS settlement admission: exact original task, bounded verified cost, private media proof, confirmed zero-cost failure, explicit terminal database response");

const {videoEditStatusPhase,shouldRefreshVideoEditStatus,nextVideoEditStatusDelay}=load("src/lib/studio-video-edit-status-policy.ts");
for(const [state,provider,verified,expected] of [["reserved",null,false,"queued"],["reserved","submitted",false,"processing"],["reserved","processing",false,"processing"],["reserved","completed_review",false,"verification"],["reserved","failed_review",false,"verification"],["reserved","submission_unknown",false,"review"],["reserved","claimed",false,"review"],["settled","completed_review",false,"review"],["settled","completed_review",true,"ready"],["settled","processing",true,"review"],["refunded","failed_review",false,"refunded"],["cancelled",null,false,"cancelled"],["unknown",null,false,"review"]])assert.equal(videoEditStatusPhase(state,provider,verified),expected);
for(const phase of ["ready","refunded","cancelled","review"])assert.equal(shouldRefreshVideoEditStatus(phase),false);
for(const phase of ["queued","processing","verification"])assert.equal(shouldRefreshVideoEditStatus(phase),true);
assert.deepEqual([0,1,2,3,4,100].map(nextVideoEditStatusDelay),[10000,20000,40000,60000,60000,60000]);assert.throws(()=>nextVideoEditStatusDelay(-1));
const editPanel=fs.readFileSync("src/components/studio/VideoEditTestPanel.tsx","utf8");
assert(editPanel.includes("if(failures<5)schedule(nextVideoEditStatusDelay(failures))"));assert(editPanel.includes("if(shouldRefreshVideoEditStatus(phase))"));assert(editPanel.includes("clearTimeout(timer)"));assert(!editPanel.includes("setInterval(refresh"));
console.log("PASS video edit status: verified terminal phases, bounded read-only refresh backoff, no false success or new production");

const {reviewVideoEditTariff}=load("src/lib/studio-video-edit-tariff-review.ts");
const priceInput={operation:"upscale",seconds:4.2,target:"1080p"};
const evidencePlans=[{planId:"fixture-monthly",currency:"USD",grossMicroUSD:10000000,netMicroUSD:8000000,grantedCredits:1000,receiptEvidence:"a".repeat(64),verified:true},{planId:"fixture-annual",currency:"USD",grossMicroUSD:9000000,netMicroUSD:6000000,grantedCredits:1200,receiptEvidence:"b".repeat(64),verified:true}];
const commercialTerms={version:"fixture-v1",sources:evidencePlans,requiredPlanIds:evidencePlans.map(p=>p.planId),variableOverheadMicroUSD:10000,marginBasisPoints:4000};
const review=reviewVideoEditTariff(priceInput,commercialTerms);
assert.equal(review.netCreditFloorMicroUSD,5000);assert.equal(review.suggestedCredits,16);assert.equal(review.commercialTariffApproved,false);assert.equal(review.dispatchEnabled,false);
assert.equal(review.reviewHash,reviewVideoEditTariff(priceInput,{...commercialTerms,sources:[...evidencePlans].reverse()}).reviewHash);
assert.notEqual(review.reviewHash,reviewVideoEditTariff({...priceInput,seconds:5.1},commercialTerms).reviewHash);
for(const sources of [[evidencePlans[0]],[evidencePlans[0],{...evidencePlans[1],netMicroUSD:0}],[evidencePlans[0],{...evidencePlans[1],verified:false}],[evidencePlans[0],{...evidencePlans[1],netMicroUSD:10000000}],[evidencePlans[0],{...evidencePlans[1],receiptEvidence:evidencePlans[0].receiptEvidence}]])assert.throws(()=>reviewVideoEditTariff(priceInput,{...commercialTerms,sources}));
console.log("PASS video-edit tariff review: complete package coverage, net credit floor, immutable review hash, zero-net and conflicting evidence denied");
