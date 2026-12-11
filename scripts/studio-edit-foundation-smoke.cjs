const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {quoteVerifiedVideoEdit}=load("src/lib/studio-video-edit-quote.ts",{"./studio-agent/production-credit-policy":{productionCreditCheck:(required,available)=>({ok:required<=available,required,balance:available})}});
const {videoEditStatusPhase}=load("src/lib/studio-video-edit-status-policy.ts");
const {verifySpecialVideoEditResult}=load("src/lib/studio-video-edit-special-proof.ts");
const {assembleVerifiedSubtitleChunks}=load("src/lib/studio-video-edit-subtitle-assembly.ts");
const {draftVideoEditCommercialQuote}=load("src/lib/studio-video-edit-special-provider.ts");
const owner="7e89fa4c-2017-4d03-a71a-3a00a6260001",projectId="7e89fa4c-2017-4d03-a71a-3a00a6260002",assetId="7e89fa4c-2017-4d03-a71a-3a00a6260003";
const proof={owner,projectId,assetId,sha256:"a".repeat(64),kind:"video",mime:"video/mp4",durationMs:4000,width:1280,height:720,bytes:500000,verification:"worker_verified",proofVersion:1};
const input={projectId,assetId,operation:"upscale",target:"1080p"};
assert.equal(quoteVerifiedVideoEdit(input,proof,owner,100).quoteAvailable,false);
const tariff={version:"fixture",operation:"upscale",model:"fal-ai/bytedance-upscaler/upscale/video",target:"1080p",microUsdPerSecond:7200,creditsPerSecond:10,minBillableSeconds:1,maxSeconds:30,enabled:true};
const q=quoteVerifiedVideoEdit(input,proof,owner,100,tariff);assert.equal(q.packageCredits,40);assert.equal(q.estimatedCostMicroUSD,28800);assert.equal(q.dispatchEnabled,false);
assert.throws(()=>quoteVerifiedVideoEdit(input,proof,assetId,100,tariff));
assert.equal(quoteVerifiedVideoEdit({...input,operation:"enhance"},proof,owner,100).quoteAvailable,false);
assert.equal(quoteVerifiedVideoEdit(input,{...proof,width:1920,height:1080},owner,100,tariff).quoteAvailable,false);
assert.equal(videoEditStatusPhase("settled","completed_review",false),"review");
assert.equal(videoEditStatusPhase("settled","completed_review",true),"ready");
const geo={width:1280,height:720,durationMs:4000,hasAudio:true,decoded:true};
const alpha={codec:"vp9",mime:"video/webm",sampleCount:3,framesWithMixedAlpha:3,verifiedBy:"worker_decoded_alpha"};
assert.equal(verifySpecialVideoEditResult("background",geo,geo,alpha).settlementReady,false);
assert.throws(()=>verifySpecialVideoEditResult("background",geo,geo,{...alpha,framesWithMixedAlpha:1}));
const scope={durationMs:4000,sourceSha256:"a".repeat(64),quoteHash:"b".repeat(64)};
const chunk={chunkIndex:0,offsetMs:0,durationMs:4000,sourceSha256:scope.sourceSha256,quoteHash:scope.quoteHash,taskId:assetId,resultHash:"c".repeat(64),state:"completed_review",cues:[{start:0,end:2,text:"Hello"}]};
assert.equal(assembleVerifiedSubtitleChunks([chunk],scope).srt,"1\n00:00:00,000 --> 00:00:02,000\nHello\n");
assert.throws(()=>assembleVerifiedSubtitleChunks([{...chunk,offsetMs:1}],scope));
assert.equal(draftVideoEditCommercialQuote({operation:"upscale",seconds:4,target:"1080p"},{netMicroUSDPerCredit:1000,variableOverheadMicroUSD:0,marginBasisPoints:2000}).active,false);
console.log("PASS isolated edit quotes, cost drafts, alpha proof, subtitle assembly, delivery-state gates. No provider calls or wallet writes.");

{
 const {normalizeCaptionSegments:normalizeScribe}=load("src/lib/studio-video-edit-provider-plan.ts");
 const words=[{type:"word",text:"Merhaba",start:0,end:.4},{type:"spacing",text:" ",start:.4,end:.4},{type:"word",text:"dünya.",start:.4,end:.9},{type:"audio_event",text:"(music)"},{type:"word",text:"Yeni",start:2,end:2.4},{type:"spacing",text:" "},{type:"word",text:"sahne",start:2.4,end:3.03}];
 assert.deepEqual(normalizeScribe({words,text:"Merhaba dünya. Yeni sahne"},3),[{start:0,end:.9,text:"Merhaba dünya."},{start:2,end:3,text:"Yeni sahne"}]);
 assert.deepEqual(normalizeScribe({words:[],text:""},3),[]);
 for(const bad of [{type:"word",text:"x",start:2,end:1},{type:"word",text:"x",start:0,end:4},{type:"word",text:"x",start:null,end:1},{type:"unknown",text:"x",start:0,end:1}])assert.throws(()=>normalizeScribe({words:[bad],text:"x"},3));
 assert.throws(()=>normalizeScribe({words:[words[0],{type:"word",text:"overlap",start:.1,end:.3}],text:"Merhaba overlap"},3));
 console.log("PASS Scribe V2 word timing, bounded grouping, silence and invalid timing rejection");
}

{
 const {reviewedSpecialEditPayload}=load("src/lib/studio-video-edit-special-provider.ts");
 const {verifyEnhanceTechnicalResult,combineTimedTranscript}=load("src/lib/studio-video-edit-special-proof.ts");
 const scope={owner,projectId,requestId:assetId,sha256:"a".repeat(64)};
 const base="https://bwzxdxqgrgbsvndinmrv.supabase.co/storage/v1/object/sign/";
 const sourceUrl=base+"studio-video-edit-transfer/"+owner+"/"+projectId+"/"+assetId+"/"+scope.sha256+".mp4?token=fixture";
 const enhance=reviewedSpecialEditPayload("enhance",sourceUrl,scope);
 assert.equal(enhance.model,"topaz/upscale/video/precision");assert.equal(enhance.input.upscale_factor,1);assert.equal(enhance.dispatchEnabled,false);
 const bg=reviewedSpecialEditPayload("background",sourceUrl,scope);assert.equal(bg.model,"bria/video/background-removal/v3");assert.equal(bg.input.output_container_and_codec,"webm_vp9");assert.equal(bg.input.background_color,"Transparent");assert.equal(bg.input.auto_zoom,false);
 const obj=reviewedSpecialEditPayload("object",sourceUrl,scope,"red ball","empty floor");assert.equal(obj.input.mask_prompt,"red ball");assert.equal(obj.input.enable_safety_checker,true);assert.equal(obj.dispatchEnabled,false);
 assert.throws(()=>reviewedSpecialEditPayload("object",sourceUrl,scope,"","empty floor"));assert.throws(()=>reviewedSpecialEditPayload("enhance",sourceUrl.replace("bwzxdxqgrgbsvndinmrv","yahegfagwxvixjnybkaw"),scope));
 assert.equal(verifyEnhanceTechnicalResult(geo,geo).settlementReady,false);assert.throws(()=>verifyEnhanceTechnicalResult(geo,{...geo,width:1920}));
 const transcript={text:"Test",words:[{type:"word",text:"Test",start:0,end:1}]};
 const combined=combineTimedTranscript([{start:0,duration:2,transcript},{start:2,duration:2,transcript}],4);
 assert.deepEqual(combined,[{start:0,end:1,text:"Test"},{start:2,end:3,text:"Test"}]);
 console.log("PASS four isolated provider preparation contracts, source scope, enhancement output and subtitle timeline offsets");
}

require("./legacy-video-indexing-smoke.cjs");

(async()=>{
 const {prepareSpecialEditAttempt,submitSpecialEditOnce,pollSpecialEditOriginal}=load("src/lib/studio-video-edit-special-transport.ts");
 const env={SUPABASE_URL:"https://bwzxdxqgrgbsvndinmrv.supabase.co",STUDIO_SPECIAL_EDIT_ISOLATED_PROVIDER_ENABLED:"1",VERCEL_ENV:"preview"};
 const scope={owner,projectId,requestId:assetId,sha256:"a".repeat(64)};
 const origin=env.SUPABASE_URL+"/storage/v1/object/sign/";
 const path=owner+"/"+projectId+"/"+assetId+"/"+scope.sha256+".mp4";
 const video=origin+"studio-video-edit-transfer/"+path+"?token=fixture";
 const audioScope={...scope,chunkIndex:0},audio=origin+"studio-video-edit-audio/"+owner+"/"+projectId+"/"+assetId+"/0-"+scope.sha256+".wav?token=fixture";
 const taskId="11111111-1111-4111-8111-111111111111";
 const cases=[["enhance","topaz/upscale/video/precision"],["background","bria/video/background-removal/v3"],["object","fal-ai/void-video-inpainting"],["subtitles","fal-ai/elevenlabs/speech-to-text/scribe-v2"]];
 for(const [op,model] of cases){
  const src=op==="subtitles"?audio:video,s=op==="subtitles"?audioScope:scope,mask=op==="object"?"red ball":undefined,replacement=op==="object"?"empty floor":undefined;
  const p=prepareSpecialEditAttempt(op,src,s,mask,replacement);
  assert.equal(p.model,model);assert.equal(p.requestHash,prepareSpecialEditAttempt(op,src.replace("fixture","refreshed"),s,mask,replacement).requestHash);
  const root="https://queue.fal.run/"+model.split("/").slice(0,2).join("/")+"/requests/"+taskId;
  let sends=0,claims=0;const claim=async h=>{assert.equal(h,p.requestHash);claims++;return claims===1;};
  const mock=async(url,init)=>{sends++;assert.equal(init.redirect,"error");assert.equal(init.headers.Authorization,"Key fixture");if(init.method==="POST"){assert.equal(url,"https://queue.fal.run/"+model);assert.equal(claims,1);return Response.json({request_id:taskId,status_url:root+"/status",response_url:root});}
   if(url===root+"/status")return Response.json({request_id:taskId,status:"COMPLETED",response_url:root});
   assert.equal(url,root);return Response.json(op==="subtitles"?{text:"Test",words:[{type:"word",text:"Test",start:0,end:1}]}:{video:{url:"https://v3b.fal.media/files/fixture."+(op==="background"?"webm":"mp4"),content_type:op==="background"?"video/webm":"video/mp4"}});};
  const result=await submitSpecialEditOnce(op,src,s,"fixture",p.requestHash,claim,mask,replacement,mock,env);assert.equal(result.state,"submitted");assert.equal(result.taskId,taskId);
  await assert.rejects(()=>submitSpecialEditOnce(op,src,s,"fixture",p.requestHash,claim,mask,replacement,mock,env),/NOT_CLAIMED/);assert.equal(sends,1);
  const output=await pollSpecialEditOriginal(op,taskId,"fixture",2,mock,env);assert.equal(output.state,"completed_review");assert.equal(output.settlementReady,false);assert.equal(sends,3);
  await assert.rejects(()=>pollSpecialEditOriginal(op,taskId,"fixture",2,mock,{...env,VERCEL_ENV:"production"}),/DISABLED/);assert.equal(sends,3);
 }
 const h=prepareSpecialEditAttempt("enhance",video,scope).requestHash;
 const ambiguous=await submitSpecialEditOnce("enhance",video,scope,"fixture",h,async()=>true,undefined,undefined,async()=>{throw Error("timeout")},env);
 assert.equal(ambiguous.state,"submission_unknown");assert.equal(ambiguous.mayResubmit,false);
 await assert.rejects(()=>pollSpecialEditOriginal("enhance",taskId,"fixture",2,async()=>Response.json({request_id:assetId,status:"COMPLETED"}),env),/TASK_MISMATCH/);
 console.log("PASS isolated four-model queue protocol, duplicate claim, timeout, task identity and production guard");
})().catch(e=>{console.error(e);process.exitCode=1});

{
 const fs=require("node:fs");
 const worker=fs.readFileSync("src/lib/studio-video-edit-special-worker.ts","utf8");
 assert(worker.indexOf("await db.auth.admin.getUserById")<worker.indexOf("await submitSpecialEditOnce"));
 assert(worker.indexOf('createHash("sha256").update(bytes)')<worker.indexOf("await submitSpecialEditOnce"));
 assert(worker.includes('db.rpc("studio_special_edit_claim"')&&worker.includes('db.rpc("studio_special_edit_observe"'));
 assert(worker.includes('env.VERCEL_ENV==="production"')&&worker.includes('owner.data.user.app_metadata?.crelavo_fixture'));
 assert(worker.includes("pollSpecialEditOriginal(j.operation,j.provider_task_id"));
 console.log("PASS isolated worker durable claim, fixture ownership, source byte hash and original task contract");
}

require("./customer-review-smoke.cjs");

(async()=>{
 const {pollSpecialEditOriginal}=load("src/lib/studio-video-edit-special-transport.ts");
 const env={SUPABASE_URL:"https://bwzxdxqgrgbsvndinmrv.supabase.co",STUDIO_SPECIAL_EDIT_ISOLATED_PROVIDER_ENABLED:"1",VERCEL_ENV:"preview"};
 const taskId="11111111-1111-4111-8111-111111111111";
 const check=async(operation,host)=>{
  const root="https://queue.fal.run/"+(operation==="background"?"bria/video":"topaz/upscale")+"/requests/"+taskId;
  return pollSpecialEditOriginal(operation,taskId,"fixture",2,async(url)=>url===root+"/status"?Response.json({request_id:taskId,status:"COMPLETED",response_url:root}):Response.json({video:{url:"https://"+host+"/result.webm",content_type:null,file_size:null},warning:null}),env);
 };
 assert.equal((await check("background","temp.bria.ai")).candidate.mime,"video/webm");
 await assert.rejects(()=>check("enhance","temp.bria.ai"),/OUTPUT_SCOPE/);
 await assert.rejects(()=>check("background","temp.bria.ai.example.com"),/OUTPUT_SCOPE/);
 console.log("PASS original Bria host and nullable metadata, cross-model and deceptive domain rejection");
})().catch(e=>{console.error(e);process.exitCode=1});

{
 const {inspectObjectDeliveryGeometry}=load("src/lib/studio-video-edit-special-proof.ts");
 const source={width:640,height:360,durationMs:2048,hasAudio:true,decoded:true};
 const failed=inspectObjectDeliveryGeometry(source,{...source,durationMs:7084,hasAudio:false});
 assert.equal(failed.technicalProof,false);assert.deepEqual(failed.issues,["duration_changed","audio_lost"]);assert.equal(failed.settlementReady,false);
 assert.equal(inspectObjectDeliveryGeometry(source,source).technicalProof,true);
 const {draftBriaObjectRemoval}=load("src/lib/studio-video-edit-special-provider.ts");
 const owner="11111111-1111-4111-8111-111111111111",projectId="22222222-2222-4222-8222-222222222222",requestId="33333333-3333-4333-8333-333333333333",sha256="a".repeat(64),scope={owner,projectId,requestId,sha256};
 const url="https://bwzxdxqgrgbsvndinmrv.supabase.co/storage/v1/object/sign/studio-video-edit-transfer/"+owner+"/"+projectId+"/"+requestId+"/"+sha256+".mp4?token=fixture";
 const candidate=draftBriaObjectRemoval(url,scope,"red square",2048);
 assert.equal(candidate.model,"bria/video/erase/prompt");assert.equal(candidate.input.preserve_audio,true);assert.equal(candidate.input.auto_trim,false);assert.equal(candidate.dispatchEnabled,false);
 assert.throws(()=>draftBriaObjectRemoval(url,scope,"red square",5000));assert.throws(()=>draftBriaObjectRemoval(url.replace(owner,projectId),scope,"red square",2048));
 console.log("PASS real VOID duration/audio regression and inactive Bria erase alternative");
}

{
 const {parseSrt}=load("src/lib/studio-editor-caption-import.ts");
 const s="1\n00:00:00,100 --> 00:00:02,000\nCrelavo Studio test.\n";assert.deepEqual(parseSrt(s),[{start:.1,end:2,text:"Crelavo Studio test."}]);
 assert.equal(parseSrt("1\n00:60:00,000 --> 00:60:01,000\nBad").length,0);
 assert.equal(parseSrt("1\n00:00:00,000 --> 00:00:02,000\n"+"x".repeat(250001)).length,0);
 console.log("PASS shared editor caption parser: provider SRT format, invalid clocks and oversized input");
}

require("./studio-special-live-delivery-smoke.cjs");

require("./studio-special-customer-contract-smoke.cjs");

require("./studio-special-customer-transport-smoke.cjs");

require("./studio-special-quality-local-smoke.cjs");

require("./studio-object-mask-contract-smoke.cjs");

require("./studio-special-quality-full-frame-smoke.cjs");
