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
