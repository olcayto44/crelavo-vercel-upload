const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {prepareHeyGenMedia,submitHeyGenMediaOnce}=load("src/lib/studio-agent/heygen-media-approval-transport.ts");
const u="11111111-1111-4111-8111-111111111111",p="22222222-2222-4222-8222-222222222222",j="33333333-3333-4333-8333-333333333333",vm="44444444-4444-4444-8444-444444444444",am="55555555-5555-4555-8555-555555555555";
const hash=x=>x.repeat(64),base={owner:u,projectId:p,jobId:j,planHash:hash("a"),quoteHash:hash("b"),tariffVersion:"fixture-v1",credits:10,maximumMicroUSD:100000},reserved={...base,state:"reserved"};
const av={...base,operation:"avatar_video",lookId:"LookFixture",voiceId:"VoiceFixture",engine:"avatar_iv",script:"Hello Crelavo",aspect:"16:9",resolution:"720p",identityEvidence:hash("c")};
const ref={owner:u,projectId:p,lookId:av.lookId,voiceId:av.voiceId,lookScope:"public",voiceScope:"public",supportedEngines:["avatar_iv"],evidenceHash:av.identityEvidence,rights:"verified"};
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const ls={...base,operation:"audio_lipsync",videoAsset:vm,audioAsset:am,videoSha:hash("d"),audioSha:hash("e"),videoPermissionVersion:1,audioPermissionVersion:2};
const source=(kind,assetId,sha256,permissionVersion)=>{const path=u+"/"+p+"/"+assetId+"/"+sha256+(kind==="video"?".mp4":".mp3");return {owner:u,projectId:p,assetId,sha256,permissionVersion,rights:"verified",temporaryProviderTransferConsent:true,kind,path,url:origin+"/storage/v1/object/sign/studio-private/"+path+"?token=fixture"}};
const src={video:source("video",vm,ls.videoSha,1),audio:source("audio",am,ls.audioSha,2)};
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"feat/studio-live-video-settings-20261129",STUDIO_AGENT_ISOLATED_PREVIEW:"true",STUDIO_AGENT_TEST_DATABASE_URL:origin,STUDIO_HEYGEN_MEDIA_TEST_ENABLED:"1"};
(async()=>{
 const a=prepareHeyGenMedia(av,reserved,ref);assert.equal(a.endpoint,"/v3/videos");assert.equal(a.input.avatar_id,av.lookId);assert.equal(a.input.output_format,"mp4");
 const l=prepareHeyGenMedia(ls,reserved,src);assert.equal(l.endpoint,"/v3/lipsyncs");assert.equal(l.input.mode,"speed");assert.equal(l.input.audio.url,src.audio.url);assert.notEqual(l.requestHash,a.requestHash);
 assert.throws(()=>prepareHeyGenMedia({...av,engine:"avatar_iii"},reserved,ref));assert.equal(prepareHeyGenMedia({...av,engine:"avatar_iii"},reserved,{...ref,supportedEngines:["avatar_iii"]}).input.engine.type,"avatar_iii");assert.throws(()=>prepareHeyGenMedia(av,{...reserved,credits:11},ref));assert.throws(()=>prepareHeyGenMedia(av,reserved,{...ref,supportedEngines:["avatar_v"]}));assert.throws(()=>prepareHeyGenMedia(av,reserved,{...ref,voiceScope:"private"}));
 for(const patch of [{url:src.audio.url.replace(am,vm)},{url:src.audio.url+"&token=duplicate"},{permissionVersion:3},{temporaryProviderTransferConsent:false},{owner:vm}])assert.throws(()=>prepareHeyGenMedia(ls,reserved,{...src,audio:{...src.audio,...patch}}));
 let calls=0,claimed=new Set();const claim=async h=>{if(claimed.has(h))return false;claimed.add(h);return true;};
 const send=async(url,init)=>{calls++;assert.equal(init.method,"POST");assert.equal(init.redirect,"error");assert.equal(init.headers["X-Api-Key"],"fixture");return Response.json({data:url.endsWith("/videos")?{video_id:"video_fixture"}:{lipsync_id:"lipsync_fixture"}})};
 for(const pair of [[av,ref],[ls,src]]){const x=await submitHeyGenMediaOnce(pair[0],reserved,pair[1],"fixture",claim,send,env);assert.equal(x.state,"provider_accepted");assert.equal(x.settlementReady,false);await assert.rejects(()=>submitHeyGenMediaOnce(pair[0],reserved,pair[1],"fixture",claim,send,env));}
 assert.equal(calls,2);
 await assert.rejects(()=>submitHeyGenMediaOnce(av,reserved,ref,"fixture",claim,send,{...env,VERCEL_ENV:"production"}));assert.equal(calls,2);
 const unknown=await submitHeyGenMediaOnce(av,reserved,ref,"fixture",async()=>true,async()=>{throw Error("timeout")},env);assert.equal(unknown.state,"reconciliation_required");assert.equal(unknown.mayRetry,false);
 console.log("PASS HeyGen v3 avatar and audio lipsync: immutable quote, public identity, exact signed assets, one claim and no retry (mock only)");
})().catch(e=>{console.error(e);process.exitCode=1});
