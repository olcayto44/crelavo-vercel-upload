const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {centralVideoQuote}=load("src/lib/studio-agent/central-video-policy.ts");
const owner="11111111-1111-4111-8111-111111111111",input={modelId:"runway-gen4.5",packId:"controlled_1080p_video_test",prompt:"A synthetic scene",duration:8,aspect:"16:9"};
const a=centralVideoQuote(input,owner,599,{RUNWAY_API_KEY:"fixture"});
assert.equal(a.packageCredits,600);assert.equal(a.creditCheck.status,402);assert.equal(a.creditCheck.shortfall,1);assert.equal(a.providerConfigured,true);assert.equal(a.dispatchEnabled,false);assert.equal(a.providerCostMicroUSD,null);assert.equal(a.fallbackAllowed,false);
const b=centralVideoQuote(input,owner,600,{});assert.equal(b.creditCheck.ok,true);assert.equal(b.providerConfigured,false);assert.equal(a.planHash,b.planHash);
assert.notEqual(centralVideoQuote({...input,duration:9},owner,600,{}).planHash,a.planHash);
assert.notEqual(centralVideoQuote({...input,modelId:"magi-2"},owner,600,{}).planHash,a.planHash);
assert.throws(()=>centralVideoQuote({...input,credits:1},owner,600,{}));assert.throws(()=>centralVideoQuote({...input,modelId:"unknown"},owner,600,{}));assert.throws(()=>centralVideoQuote({...input,duration:99},owner,600,{}));
console.log("PASS central video quote: explicit model, server tariff, owner-bound hash, insufficient credit, no provider dispatch or fallback");

const {falQueuePaths,decodeFalTask}=load("src/lib/providers/fal-queue-boundary.ts");const task="22222222-2222-4222-8222-222222222222",model="fal-ai/wan/v2.2-a14b/text-to-video/turbo";const encoded="fal:"+encodeURIComponent(JSON.stringify({id:task,model,statusUrl:"https://evil.example/steal",responseUrl:"https://evil.example/steal"}));assert.equal(decodeFalTask(encoded,model).statusUrl,"https://queue.fal.run/fal-ai/wan/requests/"+task+"/status");assert.throws(()=>decodeFalTask("fal:%ZZ",model));assert.throws(()=>decodeFalTask(encoded,"other/model"));assert.throws(()=>falQueuePaths("evil.example",task));assert.throws(()=>falQueuePaths(model,"../other"));const status=require("node:fs").readFileSync("src/app/api/assistant-work/status/route.ts","utf8");for(const forbidden of ["startRunwayFallback","startFalFallback","generateStableAudio","createVoiceover","mirrorProviderVideoVertical"])assert(!status.includes(forbidden));assert(status.includes('.eq("user_id",user.id)')&&status.includes("saved_provider_task_required"));console.log("PASS provider poll boundary, owner-scoped stored jobs, no automatic paid replacement or audio dispatch");

const {compareVideoProviderEvidence,suggestVideoRoute}=load("src/lib/studio-agent/video-provider-evidence.ts");assert.equal(a.priceComparison[0].listEstimateMicroUSD,960000);assert.equal(a.recommendation.provider,"runway");assert.equal(suggestVideoRoute({...input,duration:15},{RUNWAY_API_KEY:"x"}),null);assert.equal(suggestVideoRoute({...input,aspect:"1:1"},{RUNWAY_API_KEY:"x"}),null);assert.equal(suggestVideoRoute(input,{}),null);assert.equal(suggestVideoRoute({...input,modelId:"hailuo-2.3"},{FAL_KEY:"x",RUNWAY_API_KEY:"x"}),null);assert(compareVideoProviderEvidence({...input,modelId:"hailuo-2.3"},{FAL_KEY:"x"}).some(x=>x.publishedPriceMicroUSD===490000));console.log("PASS source-dated provider price evidence; exact model/shape route; unverified compatibility never recommended");

assert(a.candidateTariff&&a.candidateTariff.minimumCandidateCredits>0);assert.equal(a.candidateTariff.isApprovedTariff,false);assert.equal(a.candidateTariff.invoiceVerified,false);assert.equal(centralVideoQuote({...input,duration:30},owner,600,{RUNWAY_API_KEY:"x"}).candidateTariff,null);console.log("PASS candidate credit cost derived from existing published commercial policy, not an approved tariff");

const {runwayPayload,submitRunwayVideo,pollRunwayVideo}=load("src/lib/studio-agent/runway-central-video.ts");
const {centralVideoSubmit,centralVideoPoll}=load("src/lib/studio-agent/central-video-runner.ts");
const v={model:"gen4.5",prompt:"A blue glass vase on a wooden table",duration:4,aspect:"9:16"};
assert.deepEqual(runwayPayload(v),{model:"gen4.5",promptText:v.prompt,duration:4,ratio:"720:1280"});
assert.throws(()=>runwayPayload({...v,duration:11}));assert.throws(()=>runwayPayload({...v,aspect:"1:1"}));assert.throws(()=>runwayPayload({...v,model:"gen4_turbo"}));
(async()=>{let posted=0;const calls=[];const transport=async(url,opts)=>{if(opts.method==="POST"){posted++;assert.equal(url,"https://api.dev.runwayml.com/v1/text_to_video");assert.equal(opts.redirect,"error");return Response.json({id:task})}assert.equal(url,"https://api.dev.runwayml.com/v1/tasks/"+task);return Response.json({id:task,status:"SUCCEEDED",output:["https://approved-provider.example/output.mp4"]})};
const rpc=async(name,args)=>{calls.push(name);switch(name){case "central_video_claim":return {data:{claimed:posted===0,state:posted===0?"submitting":"submitted",ordinal:0,token:task,input:v,credits:600}};case "central_video_record_task":assert.equal(args.p_task,task);return {data:{state:"submitted"}};case "central_video_poll_claim":return {data:{claimed:true,state:"submitted",ordinal:0,lease:task,taskId:task,input:v}};case "central_video_poll_finish":assert.equal(args.p_outcome,"ready");assert.equal(args.p_proof.fixture,true);return {data:{state:"ready"}};default:throw Error(name)}};
const deps={enabled:()=>true,key:"fixture",rpc,transport,prepareDelivery:async(id,url)=>{assert.equal(id.owner,owner);assert.equal(url,"https://approved-provider.example/output.mp4");return {fixture:true}}};
assert.equal((await centralVideoSubmit(owner,task,"a".repeat(64),deps)).state,"submitted");assert.equal((await centralVideoSubmit(owner,task,"a".repeat(64),deps)).dispatched,false);assert.equal(posted,1);assert.equal((await centralVideoPoll(owner,task,deps)).state,"ready");assert.deepEqual(calls,["central_video_claim","central_video_record_task","central_video_claim","central_video_poll_claim","central_video_poll_finish"]);
assert.equal((await centralVideoSubmit(owner,task,"a".repeat(64),{...deps,enabled:()=>false})).dispatched,false);
let failedPosts=0;const uncertain=await centralVideoSubmit(owner,task,"a".repeat(64),{...deps,rpc:async(name)=>name==="central_video_claim"?{data:{claimed:true,state:"submitting",ordinal:0,token:task,input:v,credits:600}}:{data:{state:"review"}},transport:async()=>{failedPosts++;throw Error("timeout")}});assert.equal(uncertain.state,"review");assert.equal(failedPosts,1);console.log("PASS Runway adapter exact payload, one paid submission, persisted task, read-only polling, verified delivery hook, ambiguous outcome no retry (mock transport/RPC)");
})().catch(e=>{console.error(e);process.exitCode=1});

const {videoCanaryPlan}=load("src/lib/studio-agent/central-video-canary-plan.ts");
const draft={jobId:task,title:"Canary fixture",input:v,autoResume:true};
const plan=videoCanaryPlan(draft,owner,task,480000,99999);
assert.equal(plan.estimatedProviderMicroUSD,480000);assert(plan.totalCredits>0);assert.equal(plan.testOnly,true);assert.equal(plan.customerTariffApproved,false);
assert.throws(()=>videoCanaryPlan(draft,owner,task,479999,99999));assert.throws(()=>videoCanaryPlan(draft,owner,owner,480000,99999));assert.notEqual(plan.planHash,videoCanaryPlan(draft,task,task,480000,99999).planHash);
assert(!videoCanaryPlan(draft,owner,task,480000,0).creditCheck.ok);
console.log("PASS isolated one-job canary plan, exact cost bound, owner hash and preflight credits");

const fsCanary=require("node:fs");const screen=fsCanary.readFileSync("src/components/studio/CanaryVideoWorkspace.tsx","utf8"),route=fsCanary.readFileSync("src/app/api/studio/central-video-canary/route.ts","utf8"),page=fsCanary.readFileSync("src/app/studio-video-canary/page.tsx","utf8");assert(screen.includes('persistSession:false')&&screen.includes('confirmProduction:true')&&screen.includes('central-video-private/')&&screen.includes('action:"download"'));assert(route.includes('v.action==="poll"')&&route.includes('user.id!==env.e.canary'));assert(page.includes('payload.role==="anon"')&&page.includes('notFound()'));console.log("PASS isolated customer workflow boundaries (static checks), separate quote/create/tick/poll, signed private preview");

const {centralCategoryInventory,centralCategoryContract}=load("src/lib/studio-agent/central-category-contract.ts");
const categoryInventory=centralCategoryInventory();assert.equal(categoryInventory.length,28);assert.equal(new Set(categoryInventory.map(c=>c.id)).size,28);assert.equal(centralCategoryContract("admin_project"),null);assert(categoryInventory.every(c=>c.operations.length&&c.operations.every(o=>o.executionReady===false&&o.requiresOwnerBinding&&o.requiresExplicitApproval&&o.automaticFallback===false)));assert.equal(centralCategoryContract("video_clipping").operations.find(o=>o.operation==="semantic_genre_highlights").adapter,"not_implemented");assert.equal(centralCategoryContract("website").operations[0].adapter,"website");console.log("PASS 28-category shared contract, explicit adapter gaps and fail-closed readiness");

const magiQuote=centralVideoQuote({...input,modelId:"magi-2",duration:30},owner,600,{POYO_API_KEY:"fixture"});assert.equal(magiQuote.provider,"poyo");assert.equal(magiQuote.recommendation.listEstimateMicroUSD,2400000);assert.equal(magiQuote.providerConfigured,true);assert.equal(magiQuote.dispatchEnabled,false);assert.equal(magiQuote.candidateTariff.isApprovedTariff,false);assert.equal(compareVideoProviderEvidence({...input,modelId:"magi-2",duration:4},{})[0].listEstimateMicroUSD,320000);assert.equal(suggestVideoRoute({...input,modelId:"magi-2",duration:31},{POYO_API_KEY:"fixture"}),null);console.log("PASS MAGI-2 PoYo published price and exact model planning only");

const {poyoMagiPayload,poyoMagiCost,submitPoyoMagi,pollPoyoMagi}=load("src/lib/studio-agent/poyo-magi-central-video.ts");
const {poyoMagiCanaryPlan}=load("src/lib/studio-agent/poyo-magi-canary-plan.ts");
const magiInput={model:"magi-2",prompt:"A blue glass vase on a table. Quiet room ambience.",duration:4,aspect:"16:9",generateAudio:true};
assert.deepEqual(poyoMagiPayload(magiInput),{model:"magi-2",input:{prompt:magiInput.prompt,duration:4,aspect_ratio:"16:9",generate_audio:true}});
assert.deepEqual(poyoMagiCost(magiInput),{credits:64,microUSD:320000});
assert.throws(()=>poyoMagiPayload({...magiInput,duration:31}));
const magiDraft={jobId:task,title:"PoYo isolated fixture",input:magiInput,autoResume:false};
const magiPlan=poyoMagiCanaryPlan(magiDraft,owner,task,320000,99999);
assert.equal(magiPlan.expectedProviderCredits,64);assert.equal(magiPlan.dispatchEnabled,false);assert.equal(magiPlan.customerTariffApproved,false);
assert.equal(magiPlan.creditCheck.ok,true);assert.equal(poyoMagiCanaryPlan(magiDraft,owner,task,320000,0).creditCheck.ok,false);
assert.throws(()=>poyoMagiCanaryPlan({...magiDraft,input:{...magiInput,duration:5}},owner,task,320000,99999));
assert.throws(()=>poyoMagiCanaryPlan(magiDraft,owner,task,319999,99999));
assert.throws(()=>poyoMagiCanaryPlan(magiDraft,owner,owner,320000,99999));
assert.notEqual(magiPlan.planHash,poyoMagiCanaryPlan(magiDraft,task,task,320000,99999).planHash);
(async()=>{
 let calls=0;const fixtureId="poyo-test-task";
 const transport=async(url,opts)=>{
  calls++;assert.equal(opts.redirect,"error");
  if(opts.method==="POST"){assert.equal(url,"https://api.poyo.ai/api/generate/submit");assert.deepEqual(JSON.parse(opts.body),poyoMagiPayload(magiInput));return Response.json({code:200,data:{task_id:fixtureId,status:"not_started"}});}
  assert.equal(url,"https://api.poyo.ai/api/generate/status/"+fixtureId);
  return Response.json({code:200,data:{task_id:fixtureId,status:"finished",credits_amount:64,files:[{file_type:"video",file_url:"https://fixture.invalid/video.mp4"}]}});
 };
 assert.equal((await submitPoyoMagi(magiInput,"fixture",transport)).taskId,fixtureId);
 assert.equal((await pollPoyoMagi(fixtureId,"fixture",64,transport)).providerCredits,64);
 assert.equal((await pollPoyoMagi(fixtureId,"fixture",80,transport)).state,"review");
 await assert.rejects(()=>pollPoyoMagi("../bad","fixture",64,transport));
 assert.equal(calls,3);
 let attempts=0;await assert.rejects(()=>submitPoyoMagi(magiInput,"fixture",async()=>{attempts++;throw Error("timeout")}));assert.equal(attempts,1);
 await assert.rejects(()=>submitPoyoMagi(magiInput,"fixture",async()=>Response.json({code:400,data:null})));
 console.log("PASS PoYo MAGI-2 exact payload, owner-bound four-second budget, receipt check and no retry (mock only)");
})().catch(e=>{console.error(e);process.exitCode=1});

const {poyoCanarySubmit,poyoCanaryPoll}=load("src/lib/studio-agent/poyo-magi-canary-runner.ts");
(async()=>{
 const calls=[];let posts=0;
 const digest="b".repeat(64),fixtureTask="poyo-task-001";
 const d={enabled:()=>true,key:"fixture",rpc:async(name,args)=>{
  calls.push(name);
  if(name==="central_poyo_claim")return {data:{claimed:posts===0,state:posts===0?"submitting":"submitted",ordinal:0,token:task,input:magiInput}};
  if(name==="central_poyo_record_task"){assert.equal(args.p_task,fixtureTask);return {data:{state:"submitted"}};}
  if(name==="central_poyo_poll_claim")return {data:{claimed:true,state:"polling",ordinal:0,lease:task,taskId:fixtureTask,input:magiInput}};
  if(name==="central_poyo_poll_finish"){assert.equal(args.p_outcome,"ready");assert.equal(args.p_proof.providerCredits,64);assert.equal(args.p_proof.width,1920);return {data:{state:"ready"}};}
  throw Error(name);
 },transport:async(url,opts)=>{
  if(opts.method==="POST"){posts++;return Response.json({code:200,data:{task_id:fixtureTask,status:"not_started"}});}
  return Response.json({code:200,data:{task_id:fixtureTask,status:"finished",credits_amount:64,files:[{file_type:"video",file_url:"https://fixture.invalid/video.mp4"}]}});
 },prepareDelivery:async(id)=>({status:"decoded_mp4",width:1920,height:1080,audioVerified:true,durationSeconds:4,sha256:digest,byteLength:100,path:id.owner+"/"+id.job+"/0/"+digest+".mp4"})};
 assert.equal((await poyoCanarySubmit(owner,task,"a".repeat(64),d)).state,"submitted");
 assert.equal((await poyoCanarySubmit(owner,task,"a".repeat(64),d)).dispatched,false);
 assert.equal(posts,1);
 assert.equal((await poyoCanaryPoll(owner,task,d)).state,"ready");
 assert.deepEqual(calls,["central_poyo_claim","central_poyo_record_task","central_poyo_claim","central_poyo_poll_claim","central_poyo_poll_finish"]);
 assert.equal((await poyoCanarySubmit(owner,task,"a".repeat(64),{...d,enabled:()=>false})).state,"disabled");
 console.log("PASS isolated PoYo runner mock: persisted opaque task, no repeat POST, receipt and geometry/audio proof");
})().catch(e=>{console.error(e);process.exitCode=1});

const {MagiStudioDraft,magiStudioQuote,magiStudioPayload}=load("src/lib/studio-agent/poyo-magi-full-contract.ts");
const md={mode:"text",prompt:"A cinematic shot",duration:30,aspect:"21:9",generateAudio:false,seed:2147483647};
const origin="https://fixture.supabase.co";
assert.equal(magiStudioQuote(md).providerCredits,480);
assert.equal(magiStudioQuote(md).providerMicroUSD,2400000);
assert.equal(magiStudioQuote(md).dispatchEnabled,false);
assert.deepEqual(magiStudioPayload(md,owner,[],origin),{model:"magi-2",input:{prompt:md.prompt,duration:30,aspect_ratio:"21:9",resolution:"1080p",generate_audio:false,seed:2147483647}});
const ids=Array.from({length:21},(_,i)=>"33333333-3333-4333-8333-"+String(i+1).padStart(12,"0"));
const asset=(id,kind,mime,durationSeconds)=>({id,owner,kind,mime,durationSeconds,url:origin+"/storage/v1/object/sign/private/"+id+"?token=fixture"});
const assets=[...ids.slice(0,10).map(id=>asset(id,"image","image/png")),...ids.slice(10,15).map(id=>asset(id,"video","video/mp4",6)),...ids.slice(15,20).map(id=>asset(id,"audio","audio/mpeg",6))];
const frames={mode:"frames",prompt:md.prompt,frames:ids.slice(0,2)};
assert.equal(magiStudioPayload(frames,owner,assets,origin).input.aspect_ratio,"auto");
assert.equal(magiStudioPayload(frames,owner,assets,origin).input.image_urls.length,2);
assert.throws(()=>MagiStudioDraft.parse({...frames,aspect:"16:9"}));
assert.throws(()=>MagiStudioDraft.parse({...frames,images:[ids[0]]}));
assert.throws(()=>MagiStudioDraft.parse({...frames,frames:ids.slice(0,3)}));
const references={mode:"references",prompt:md.prompt,images:ids.slice(0,10),videos:ids.slice(10,15),audio:ids.slice(15,20)};
const payload=magiStudioPayload(references,owner,assets,origin).input;
assert.equal(payload.reference_image_urls.length,10);
assert.equal(payload.reference_video_urls.length,5);
assert.equal(payload.reference_audio_urls.length,5);
assert.throws(()=>magiStudioPayload(references,owner,assets.map(a=>a.id===ids[10]?{...a,durationSeconds:7}:a),origin));
assert.throws(()=>magiStudioPayload(references,owner,assets.map(a=>a.id===ids[15]?{...a,durationSeconds:1}:a),origin));
assert.throws(()=>magiStudioPayload(frames,task,assets,origin));
assert.throws(()=>magiStudioPayload(frames,owner,assets.map(a=>({...a,url:"https://evil.example/file"})),origin));
assert.throws(()=>MagiStudioDraft.parse({mode:"references",prompt:"x"}));
assert.throws(()=>MagiStudioDraft.parse({...md,seed:2147483648}));
assert.throws(()=>MagiStudioDraft.parse({...md,duration:3}));
assert.throws(()=>MagiStudioDraft.parse({...md,prompt:"x".repeat(15001)}));
console.log("PASS MAGI-2 complete planning contract: modes, frame auto ratio, seed, reference count/duration, ownership and signed media origin (no paid calls)");

const {compileMagiContinuity}=load("src/lib/studio-agent/magi-continuity-profile.ts");
const cp={id:owner,version:1,name:"Series profile",character:{name:"Mira",appearance:"short brown hair",wardrobe:"blue jacket",referenceImages:[ids[0],ids[1]]},voice:{speaker:"Mira",language:"English",tone:"calm",referenceAudio:[ids[15]]},visual:{style:"cinematic",palette:"warm amber",referenceImages:[ids[1],ids[2]]},brand:{name:"Example",appearance:"blue bottle",referenceImages:[ids[3]]},seed:42};
const scene={prompt:"Mira walks through a studio",duration:8,previousFrame:ids[4]};
const c1=compileMagiContinuity(cp,scene,owner),c2=compileMagiContinuity(cp,{...scene,prompt:"Mira opens a door"},owner);
assert.deepEqual(c1.draft.images,ids.slice(0,5));assert.deepEqual(c1.draft.images,c2.draft.images);assert.deepEqual(c1.draft.audio,c2.draft.audio);assert.equal(c1.draft.seed,42);assert.equal(c1.continuityGuarantee,false);assert.equal(c1.dispatchEnabled,false);assert.notEqual(c1.hash,c2.hash);assert.notEqual(c1.hash,compileMagiContinuity({...cp,version:2},scene,owner).hash);assert.notEqual(c1.hash,compileMagiContinuity(cp,scene,task).hash);
assert(c1.draft.prompt.includes("Mira"));assert(c1.draft.prompt.includes("warm amber"));assert(c1.draft.prompt.includes("Previous scene ending reference image position: 5"));
assert.throws(()=>compileMagiContinuity(cp,{...scene,mode:"frames"},owner));assert.throws(()=>compileMagiContinuity(cp,{...scene,generateAudio:false},owner));
assert.throws(()=>compileMagiContinuity(cp,{...scene,lastFrame:ids[5]},owner));
const frameOnly=compileMagiContinuity({id:owner,version:1,name:"Scene profile"},{...scene,mode:"frames",lastFrame:ids[5]},owner);
assert.equal(frameOnly.draft.aspect,"auto");assert.deepEqual(frameOnly.draft.frames,[ids[4],ids[5]]);
assert.throws(()=>compileMagiContinuity({...cp,character:{...cp.character,referenceImages:ids.slice(0,10)}},{...scene,previousFrame:ids[10]},owner));
assert.equal(magiStudioPayload({mode:"references",prompt:"motion",videos:[ids[10]]},owner,[asset(ids[10],"video","video/quicktime",3)],origin).input.reference_video_urls.length,1);
console.log("PASS MAGI-2 continuity planning: reused character/voice/style references, stable seed, immutable version hash, owner binding, frame/reference conflict and MOV support (mock only)");

const {planMagiCastScene}=load("src/lib/studio-agent/magi-cast-planning.ts");
const personalActor={id:ids[6],name:"Self actor",version:1,identity:"self",appearance:"User-approved likeness",voice:"Natural speaking voice",language:"Turkish",images:[ids[0]],audio:[ids[15]]};
const fictionalActor={id:ids[7],name:"Fictional actor",version:1,identity:"fictional",appearance:"Original fictional character"};
const castRecords=[{owner,actor:personalActor},{owner,actor:fictionalActor}];
const consent={owner,actorId:personalActor.id,version:1,purpose:"video_generation",identity:"self",status:"verified",faceAllowed:true,voiceAllowed:true,assetIds:[ids[0],ids[15]]};
const castScene={prompt:"Two characters introduce a product",duration:10,roles:[{actor:personalActor.id,role:"Presenter",dialogue:"Welcome",emotion:"Friendly"},{actor:fictionalActor.id,role:"Guest",dialogue:"Thank you"}]};
const castPlan=planMagiCastScene(owner,castScene,castRecords,[consent]);
assert.equal(castPlan.dispatchEnabled,false);assert.equal(castPlan.identityGuarantee,false);
assert.equal(castPlan.draft.mode,"references");assert.deepEqual(castPlan.draft.images,[ids[0]]);assert.deepEqual(castPlan.draft.audio,[ids[15]]);
assert.equal(castPlan.cast.length,2);assert(castPlan.draft.prompt.includes("Presenter"));assert(castPlan.draft.prompt.includes("Guest"));
assert.throws(()=>planMagiCastScene(owner,castScene,castRecords,[]));
assert.throws(()=>planMagiCastScene(owner,castScene,castRecords,[{...consent,status:"revoked"}]));
assert.throws(()=>planMagiCastScene(owner,castScene,castRecords,[{...consent,version:2}]));
assert.throws(()=>planMagiCastScene(owner,castScene,castRecords,[{...consent,voiceAllowed:false}]));
assert.throws(()=>planMagiCastScene(owner,castScene,castRecords,[{...consent,assetIds:[ids[0]]}]));
assert.throws(()=>planMagiCastScene(task,castScene,castRecords,[consent]));
assert.throws(()=>planMagiCastScene(owner,{...castScene,generateAudio:false},castRecords,[consent]));
assert.throws(()=>planMagiCastScene(owner,castScene,[{owner,actor:{...personalActor,identity:"fictional"}},castRecords[1]],[consent]));
assert.throws(()=>planMagiCastScene(owner,{...castScene,roles:[castScene.roles[0],castScene.roles[0]]},castRecords,[consent]));
console.log("PASS personal character and cast planning: consent scope, version and asset binding, revocation, owner checks, dialogue and reference mapping (mock only)");

const {compileLibraryScene,buildLibraryProviderPayload}=load("src/lib/studio-agent/library-model-planning.ts");
const refImage={id:ids[0],owner,kind:"image",mime:"image/png",durationMs:null,bytes:100,sha256:"a".repeat(64),status:"verified",identityKind:"self",faceAllowed:true,voiceAllowed:false};
const refVoice={...refImage,id:ids[15],kind:"audio",mime:"audio/wav",durationMs:3000,voiceAllowed:true};
const refVideo={...refImage,id:ids[10],kind:"video",mime:"video/mp4",durationMs:3000,voiceAllowed:true};
const libProfile={id:ids[6],version:2,kind:"character",name:"Actor",description:"Authorized actor",attributes:{wardrobe:"blue jacket"},mediaIds:[refImage.id,refVoice.id,refVideo.id]};
const libScene={model:"magi-2",prompt:"Present product",duration:4,aspect:"16:9",generateAudio:true,seed:123};
const libPlan=compileLibraryScene(owner,libScene,[libProfile],[refImage,refVoice,refVideo]);
assert.equal(libPlan.providerCredits,64);assert.equal(libPlan.dispatchEnabled,false);assert(libPlan.draft.prompt.includes("@Image1")&&libPlan.draft.prompt.includes("@Audio1")&&libPlan.draft.prompt.includes("@Video1"));
const mapped=buildLibraryProviderPayload(libPlan,owner,[asset(refImage.id,"image","image/png"),asset(refVoice.id,"audio","audio/wav",3),asset(refVideo.id,"video","video/mp4",3)],origin);
assert.equal(mapped.model,"magi-2");assert.equal(mapped.input.reference_image_urls.length,1);assert.equal(mapped.input.reference_video_urls.length,1);assert.equal(mapped.input.reference_audio_urls.length,1);
const flash=compileLibraryScene(owner,{...libScene,model:"seedance-2.5-flash",seed:undefined},[libProfile],[refImage,refVoice,refVideo]);assert.equal(flash.resolution,"720p");assert.equal(flash.providerMicroUSD,892500);assert.equal(flash.dispatchEnabled,false);
assert.equal(buildLibraryProviderPayload(flash,owner,[asset(refImage.id,"image","image/png"),asset(refVoice.id,"audio","audio/wav",3),asset(refVideo.id,"video","video/mp4",3)],origin).model,"seedance-2.5-flash");
const standard=compileLibraryScene(owner,{...libScene,model:"seedance-2.5",seed:undefined},[libProfile],[refImage,refVoice,refVideo]);assert.equal(standard.providerMicroUSD,2397500);
assert.throws(()=>compileLibraryScene(owner,{...libScene,model:"seedance-2.5-flash"},[libProfile],[refImage,refVoice,refVideo]));
assert.throws(()=>compileLibraryScene(owner,{...libScene,model:"seedance-2.5-flash",seed:undefined,resolution:"1080p"},[libProfile],[refImage,refVoice,refVideo]));
assert.throws(()=>compileLibraryScene(owner,libScene,[libProfile],[refImage,refVoice,{...refVideo,voiceAllowed:false}]));
assert.throws(()=>compileLibraryScene(owner,libScene,[libProfile],[refImage,{...refVoice,status:"revoked"},refVideo]));
assert.throws(()=>compileLibraryScene(task,libScene,[libProfile],[refImage,refVoice,refVideo]));
assert.throws(()=>compileLibraryScene(owner,{...libScene,model:"seedance-2.5",seed:undefined},[{...libProfile,mediaIds:[refVoice.id]}],[refVoice]));
assert.notEqual(libPlan.hash,compileLibraryScene(owner,libScene,[{...libProfile,version:3}],[refImage,refVoice,refVideo]).hash);
const framePlan=compileLibraryScene(owner,{...libScene,mode:"frames",frames:[refImage.id]},[{...libProfile,mediaIds:[refImage.id]}],[refImage]);assert.equal(framePlan.draft.aspect,"auto");
assert.throws(()=>compileLibraryScene(owner,{...libScene,mode:"frames",frames:[refImage.id]},[libProfile],[refImage,refVoice,refVideo]));
console.log("PASS library model planning: MAGI-2 and two Seedance variants, exact payload mapping, price estimates, reference roles, frame conflicts and permission scope; no paid calls");

const fractional=compileLibraryScene(owner,{...libScene,model:"seedance-2.5-flash",seed:undefined},[libProfile],[refImage,refVoice,{...refVideo,durationMs:3900}]);assert.equal(fractional.providerMicroUSD,892500);console.log("PASS Seedance fractional reference duration billing");

const {compileLibraryStoryboard}=load("src/lib/studio-agent/library-storyboard.ts");
const storyboard={title:"Product film",aspect:"16:9",generateAudio:true,seed:42,budgetMicroUSD:4800000,scenes:[{id:ids[8],title:"Arrival",prompt:"Actor enters",duration:20,continuePrevious:false},{id:ids[9],title:"Presentation",prompt:"Actor presents",duration:20,continuePrevious:true},{id:ids[11],title:"Exit",prompt:"Actor leaves",duration:20,continuePrevious:true}]};
const story=compileLibraryStoryboard(owner,ids[12],storyboard,[libProfile],[refImage,refVoice,refVideo]);
assert.equal(story.totalSeconds,60);assert.equal(story.providerMicroUSD,4800000);assert.equal(story.providerCredits,960);
assert.equal(story.dispatchEnabled,false);assert.equal(story.continuityGuaranteed,false);
assert.deepEqual(story.scenes.map(s=>[s.startSeconds,s.endSeconds]),[[0,20],[20,40],[40,60]]);
assert.deepEqual(story.scenes.map(s=>s.dependsOn),[null,ids[8],ids[9]]);
assert(story.scenes.every(s=>s.plan.draft.seed===42&&s.plan.draft.images[0]===refImage.id&&s.plan.draft.audio[0]===refVoice.id));
assert.throws(()=>compileLibraryStoryboard(owner,ids[12],{...storyboard,budgetMicroUSD:4799999},[libProfile],[refImage,refVoice,refVideo]),/storyboard_budget_exceeded/);
assert.throws(()=>compileLibraryStoryboard(owner,ids[12],{...storyboard,scenes:[{...storyboard.scenes[0],continuePrevious:true},...storyboard.scenes.slice(1)]},[libProfile],[refImage,refVoice,refVideo]),/storyboard_order/);
assert.throws(()=>compileLibraryStoryboard(owner,ids[12],{...storyboard,scenes:[storyboard.scenes[0],storyboard.scenes[0]]},[libProfile],[refImage,refVoice,refVideo]),/storyboard_order/);
assert.throws(()=>compileLibraryStoryboard(owner,ids[12],storyboard,[libProfile],[refImage,{...refVoice,status:"revoked"},refVideo]),/permission_review_required/);
const tenImages=Array.from({length:10},(_,i)=>({...refImage,id:ids[i]}));
assert.throws(()=>compileLibraryStoryboard(owner,ids[12],storyboard,[{...libProfile,mediaIds:tenImages.map(x=>x.id)}],tenImages),/storyboard_frame_capacity/);
assert.notEqual(story.hash,compileLibraryStoryboard(owner,ids[12],storyboard,[{...libProfile,version:3}],[refImage,refVoice,refVideo]).hash);
assert.notEqual(story.hash,compileLibraryStoryboard(owner,ids[13],storyboard,[libProfile],[refImage,refVoice,refVideo]).hash);
console.log("PASS storyboard: ordered 60-second scene plan, shared pinned references and seed, predecessor dependency, budget, revoked rights, reference slot and plan hash; no paid dispatch");

const {compileStoryboardContinuation}=load("src/lib/studio-agent/storyboard-continuation.ts");
const continuationFrame={...refImage,id:ids[5],mime:"image/jpeg",sha256:"d".repeat(64)};
const previousReceipt={owner,storyboardId:ids[14],sceneId:story.scenes[0].id,ordinal:0,planHash:story.scenes[0].plan.hash,videoHash:"e".repeat(64),frameId:continuationFrame.id,frameHash:continuationFrame.sha256,frameSourceVideoHash:"e".repeat(64),state:"verified_delivery"};
const continueArgs=[owner,ids[14],story.hash,ids[12],storyboard,1,[libProfile],[refImage,refVoice,refVideo]];
const nextScene=compileStoryboardContinuation(...continueArgs,previousReceipt,continuationFrame);
assert.equal(nextScene.dispatchEnabled,false);assert.equal(nextScene.framePosition,2);
assert.deepEqual(nextScene.plan.draft.images,[refImage.id,continuationFrame.id]);
assert.deepEqual(nextScene.plan.draft.audio,[refVoice.id]);assert.deepEqual(nextScene.plan.draft.videos,[refVideo.id]);assert.equal(nextScene.plan.draft.seed,42);
assert.equal(nextScene.plan.providerMicroUSD,story.scenes[1].plan.providerMicroUSD);
assert(nextScene.plan.draft.prompt.includes("@Image2"));
assert.throws(()=>compileStoryboardContinuation(...continueArgs,{...previousReceipt,sceneId:story.scenes[2].id},continuationFrame),/continuation_receipt_scope/);
assert.throws(()=>compileStoryboardContinuation(...continueArgs,{...previousReceipt,owner:task},continuationFrame),/continuation_receipt_scope/);
assert.throws(()=>compileStoryboardContinuation(...continueArgs,{...previousReceipt,frameSourceVideoHash:"f".repeat(64)},continuationFrame),/continuation_receipt_scope/);
assert.throws(()=>compileStoryboardContinuation(...continueArgs,previousReceipt,{...continuationFrame,status:"revoked"}),/continuation_frame_unverified/);
assert.throws(()=>compileStoryboardContinuation(...continueArgs,previousReceipt,{...continuationFrame,sha256:"0".repeat(64)}),/continuation_frame_unverified/);
console.log("PASS storyboard predecessor-frame handoff: owner and scene scoped receipt, exact source hash, retained references and unchanged provider estimate; no dispatch");

const {storyboardSubmit,storyboardPoll}=load("src/lib/studio-agent/poyo-storyboard-runner.ts");
(async()=>{
 const job=ids[14],token=ids[13],lease=ids[12],sceneHash="a".repeat(64),digest="b".repeat(64);
 let state="queued",ordinal=0,posts=0,gets=0,deny=false,uncertain=false,invalidProof=false,recordFailed=false,creditLow=true;
 const scenes=[{mode:"text",prompt:"First scene",duration:4,aspect:"16:9",generateAudio:true},{mode:"references",prompt:"Next scene @Image1",duration:6,aspect:"16:9",generateAudio:true,images:[ids[5]],videos:[],audio:[]}];
 const signed={id:ids[5],owner,kind:"image",mime:"image/jpeg",url:origin+"/storage/v1/object/sign/model-original-quarantine/"+owner+"/"+ids[5]+"/original?token=fixture"};
 const d={enabled:()=>true,key:"fixture",origin,rpc:async(name,args)=>{
  assert.equal(args.p_user,owner);assert.equal(args.p_job,job);
  if(name==="central_storyboard_claim"){
   if(creditLow)return {data:{claimed:false,state:"paused_credits"},error:null};
   if(state!=="queued")return {data:{claimed:false,state},error:null};
   state="claimed";return {data:{claimed:true,state,ordinal,token,sceneHash},error:null};
  }
  if(name==="central_storyboard_record_task"){assert.equal(args.p_token,token);if(recordFailed)return {error:"fixture error",data:null};state="submitted"}
  else if(name==="central_storyboard_release_unsubmitted"){state="queued"}
  else if(name==="central_storyboard_submission_review"){state="review"}
  else if(name==="central_storyboard_poll_claim"){if(state!=="submitted")return {data:{claimed:false,state},error:null};state="polling";return {data:{claimed:true,state,ordinal,lease,taskId:"fixture_"+ordinal,duration:scenes[ordinal].duration},error:null}}
  else if(name==="central_storyboard_poll_finish"){
   assert.equal(args.p_lease,lease);
   if(args.p_outcome==="ready"){assert.equal(args.p_proof.providerCredits,scenes[ordinal].duration*16);ordinal++;state=ordinal===scenes.length?"ready":"queued"}else state=args.p_outcome==="pending"?"submitted":"review";
  }else throw Error("unexpected RPC "+name);
  return {data:{state},error:null};
 },prepare:async(_owner,_job,n,h)=>({draft:scenes[n],assets:n?[signed]:[],sceneHash:h}),authorize:async()=>!deny,
 transport:async(url,opt)=>{
  if(opt.method==="POST"){
   posts++;assert.equal(url,"https://api.poyo.ai/api/generate/submit");
   const payload=JSON.parse(opt.body);assert.equal(payload.model,"magi-2");assert.equal(payload.input.duration,scenes[ordinal].duration);
   if(ordinal===1)assert.deepEqual(payload.input.reference_image_urls,[signed.url]);
   if(uncertain)throw Error("mock timeout");
   return new Response(JSON.stringify({code:200,data:{task_id:"fixture_"+ordinal,status:"pending"}}));
  }
  gets++;return new Response(JSON.stringify({code:200,data:{task_id:"fixture_"+ordinal,status:"finished",credits_amount:scenes[ordinal].duration*16,files:[{file_type:"video",file_url:"https://cdn.doculator.org/fixture.mp4"}]}}));
 },storeFrame:async(_owner,_job,p)=>({id:ids[5],sha256:"a".repeat(64),sourceVideoHash:p.sha256,bytes:100,width:1920,height:1080,path:owner+"/"+ids[5]+"/original"}),deliver:async(id,url,e)=>({status:"decoded_mp4",sha256:digest,byteLength:100,durationSeconds:e.duration,width:1920,height:1080,path:owner+"/"+job+"/"+id.ordinal+"/"+digest+".mp4",audioVerified:true,providerCredits:invalidProof?1:e.providerCredits})};
 assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).state,"paused_credits");assert.equal(posts,0);
 creditLow=false;deny=true;assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).state,"not_dispatched");assert.equal(posts,0);
 deny=false;assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).state,"submitted");
 assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).dispatched,false);assert.equal(posts,1);
 assert.equal((await storyboardPoll(owner,job,d)).state,"queued");assert.equal(ordinal,1);
 assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).state,"submitted");assert.equal(posts,2);
 assert.equal((await storyboardPoll(owner,job,d)).state,"ready");assert.equal(gets,2);
 assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).dispatched,false);
 state="queued";ordinal=0;uncertain=true;assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).state,"review");assert.equal(posts,3);assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).dispatched,false);assert.equal(posts,3);
 state="queued";uncertain=false;recordFailed=true;assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).state,"review");assert.equal(posts,4);
 state="queued";recordFailed=false;invalidProof=true;assert.equal((await storyboardSubmit(owner,job,sceneHash,d)).state,"submitted");assert.equal((await storyboardPoll(owner,job,d)).state,"review");assert.equal(ordinal,0);
 assert.equal((await storyboardSubmit(owner,job,sceneHash,{...d,enabled:()=>false})).state,"disabled");assert.equal(posts,5);
 console.log("PASS storyboard runner mock: ordered 4s and 6s scenes, credit pause, permission denial, duplicate prevention, timeout/record failure review, invalid receipt rejection, no real provider call");
})().catch(e=>{console.error(e);process.exitCode=1});
