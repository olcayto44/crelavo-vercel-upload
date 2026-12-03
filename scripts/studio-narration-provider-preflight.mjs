// Read-only isolated ElevenLabs capability check. Never generates speech or authorizes billing.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const model="eleven_multilingual_v2";
const base="https://api.elevenlabs.io/v1";
const denied=(code)=>{throw new Error(code)};
async function getJson(url,key,send){
 const r=await send(url,{method:"GET",redirect:"error",signal:AbortSignal.timeout(15000),headers:{"xi-api-key":key,Accept:"application/json"}});
 if(!r.ok)denied("provider_http_"+r.status);
 if(!r.body||r.headers.get("content-type")?.split(";")[0].trim()!=="application/json")denied("provider_response_invalid");
 const reader=r.body.getReader(),parts=[];let size=0;
 try{for(;;){const c=await reader.read();if(c.done)break;size+=c.value.byteLength;if(size>2_000_000)denied("provider_response_limit");parts.push(c.value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 return JSON.parse(Buffer.concat(parts,size).toString("utf8"));
}
export async function preflight(env=process.env,send=fetch){
 if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!==origin||env.STUDIO_NARRATION_READONLY_PREFLIGHT!=="1")denied("isolated_preflight_disabled");
 const key=env.STUDIO_NARRATION_ELEVENLABS_TEST_KEY,voice=env.STUDIO_NARRATION_APPROVED_TEST_VOICE_ID;
 if(!key?.trim()||!voice||! /^[A-Za-z0-9_-]{1,100}$/.test(voice)||voice==="FixtureVoice")denied("scoped_test_configuration_required");
 const v=await getJson(base+"/voices/"+voice,key,send);
 if(v?.voice_id!==voice)denied("voice_identity_mismatch");
 if(v.safety_control!=null&&v.safety_control!=="NONE")denied("voice_safety_review_required");
 const models=await getJson(base+"/models",key,send);
 const matches=Array.isArray(models)?models.filter(m=>m?.model_id===model):[];
 if(matches.length!==1||matches[0].can_do_text_to_speech!==true||matches[0].requires_alpha_access===true)denied("tts_model_unverified");
 const max=matches[0].maximum_text_length_per_request;
 if(!Number.isSafeInteger(max)||max<1)denied("tts_model_limit_unverified");
 return {voiceMetadataAccessible:true,model,ttsCapability:true,maxPilotCharacters:Math.min(max,2400),paidDispatch:false,rightsVerified:false,priceVerified:false,settlementReady:false};
}
async function selfTest(){
 const env={SUPABASE_URL:origin,STUDIO_NARRATION_READONLY_PREFLIGHT:"1",STUDIO_NARRATION_ELEVENLABS_TEST_KEY:"mock-key",STUDIO_NARRATION_APPROVED_TEST_VOICE_ID:"MockApprovedVoice"};
 let calls=[];
 const send=async(u,o)=>{calls.push(u);assert.equal(o.method,"GET");assert.equal(o.redirect,"error");assert.equal(o.headers["xi-api-key"],"mock-key");return Response.json(u.endsWith("/models")?[{model_id:model,can_do_text_to_speech:true,maximum_text_length_per_request:10000}]:{voice_id:"MockApprovedVoice",safety_control:"NONE"})};
 const result=await preflight(env,send);assert.equal(result.maxPilotCharacters,2400);assert.equal(result.paidDispatch,false);assert.equal(result.rightsVerified,false);assert.equal(result.priceVerified,false);assert.equal(result.settlementReady,false);assert.equal(calls.length,2);
 for(const bad of [{...env,VERCEL_ENV:"production"},{...env,SUPABASE_URL:"https://example.com"},{...env,STUDIO_NARRATION_READONLY_PREFLIGHT:"0"},{...env,STUDIO_NARRATION_APPROVED_TEST_VOICE_ID:"../bad"},{...env,STUDIO_NARRATION_APPROVED_TEST_VOICE_ID:"FixtureVoice"},{...env,STUDIO_NARRATION_ELEVENLABS_TEST_KEY:""}])await assert.rejects(()=>preflight(bad,send));
 assert.equal(calls.length,2);
 await assert.rejects(()=>preflight(env,async()=>Response.json({voice_id:"wrong"})),/voice_identity_mismatch/);
 await assert.rejects(()=>preflight(env,async()=>Response.json({voice_id:"MockApprovedVoice",safety_control:"BAN"})),/voice_safety_review_required/);
 await assert.rejects(()=>preflight(env,async()=>new Response("",{status:401})),/provider_http_401/);
 await assert.rejects(()=>preflight(env,async u=>Response.json(u.endsWith("/models")?[{model_id:model,can_do_text_to_speech:false}]:{voice_id:"MockApprovedVoice"})),/tts_model_unverified/);
 await assert.rejects(()=>preflight(env,async()=>new Response("x".repeat(2_000_001),{headers:{"content-type":"application/json"}})),/provider_response_limit/);
 console.log("PASS narration read-only mock preflight");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv.length!==3)denied("explicit_mode_required");if(process.argv[2]==="--self-test")await selfTest();else if(process.argv[2]==="--confirm-readonly")console.log(JSON.stringify(await preflight()));else denied("explicit_mode_required")}
 catch{console.error("Narration preflight failed; no paid generation was requested. Check scoped configuration and provider metadata access.");process.exitCode=1}
}
