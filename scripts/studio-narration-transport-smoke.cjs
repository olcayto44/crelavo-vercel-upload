const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {prepareStudioNarration,submitStudioNarrationOnce}=load("src/lib/studio-agent/voice-narration-transport.ts");
(async()=>{
 const owner="11111111-1111-4111-8111-111111111111",jobId="22222222-2222-4222-8222-222222222222",projectId="33333333-3333-4333-8333-333333333333",approvalHash="a".repeat(64);
 const raw={owner,jobId,projectId,category:"talking_video",script:"Merhaba dünya.",voiceAlias:"approved-voice",approvalHash};
 const v={owner,alias:raw.voiceAlias,providerVoiceId:"FixtureVoice",model:"eleven_multilingual_v2",rights:"verified",permissionVersion:1,evidenceHash:"b".repeat(64)};
 const env={SUPABASE_URL:"https://bwzxdxqgrgbsvndinmrv.supabase.co",STUDIO_NARRATION_TEST_ENABLED:"1"},p=prepareStudioNarration(raw,v);
 assert.equal(p.input.text,raw.script);assert.equal(p.characters,14);assert(p.url.endsWith("/FixtureVoice?output_format=mp3_44100_128"));
 assert.throws(()=>prepareStudioNarration(raw,{...v,rights:"revoked"}));
 assert.throws(()=>prepareStudioNarration(raw,{...v,owner:jobId}));
 assert.throws(()=>prepareStudioNarration({...raw,voiceAlias:"unknown"},v));
 assert.throws(()=>prepareStudioNarration(raw,{...v,providerVoiceId:"../secret"}));
 assert.notEqual(prepareStudioNarration(raw,{...v,permissionVersion:2}).requestHash,p.requestHash);
 let sends=0,claimed=false;
 const claim=async h=>{assert.equal(h,p.requestHash);if(claimed)return false;claimed=true;return true};
 const send=async (u,o)=>{sends++;assert.equal(u,p.url);assert.equal(o.redirect,"error");assert.deepEqual(JSON.parse(o.body),p.input);const bytes=Buffer.alloc(256);bytes.write("ID3");return new Response(bytes,{headers:{"content-type":"audio/mpeg","request-id":"fixture"}})};
 const result=await submitStudioNarrationOnce(raw,v,"fixture",claim,send,env);assert.equal(result.state,"audio_review");assert.equal(result.settlementReady,false);
 await assert.rejects(()=>submitStudioNarrationOnce(raw,v,"fixture",claim,send,env));assert.equal(sends,1);
 await assert.rejects(()=>submitStudioNarrationOnce(raw,v,"fixture",async()=>true,send,{...env,VERCEL_ENV:"production"}));assert.equal(sends,1);
 const lost=await submitStudioNarrationOnce(raw,v,"fixture",async()=>true,async()=>{throw Error("timeout")},env);assert.equal(lost.state,"submission_unknown");assert.equal(lost.mayResubmit,false);
 const bad=await submitStudioNarrationOnce(raw,v,"fixture",async()=>true,async()=>Response.json({ok:true}),env);assert.equal(bad.state,"submission_unknown");

 // Static regression for the legacy public bridge: never auto-create or expose a bucket.
 const fs=require("node:fs"),storage=fs.readFileSync("src/lib/providers/storage.ts","utf8");
 const upload=storage.slice(storage.indexOf("export async function uploadProviderAsset"),storage.indexOf("function contentTypeFromResponse"));
 assert(upload.includes('config.data?.public !== true'));assert(!upload.includes("updateBucket("));assert(!upload.includes("createBucket("));assert(upload.includes("await body.arrayBuffer()"));
 console.log("PASS isolated narration: trusted voice binding, immutable request, single mock dispatch, no automatic retry, bounded candidate and production guard");
})().catch(e=>{console.error(e);process.exitCode=1});
