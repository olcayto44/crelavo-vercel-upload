"use strict";
// Existing Preview credentials only. Read-only GETs; never create jobs or print account data.
const assert=require("node:assert/strict");
const {publicHeyGenVoices}=require("./studio-agent-test-loader.cjs").load("src/lib/heygen-public-catalogue.ts");
const branch="feat/studio-live-video-settings-20261129",origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const specs=[
 {id:"elevenlabs",keys:["ELEVENLABS_API_KEY","ELEVENLABS_KEY"],url:"https://api.elevenlabs.io/v1/models",header:"xi-api-key",shape:d=>Array.isArray(d)&&d.some(m=>m?.model_id==="eleven_multilingual_v2"&&m.can_do_text_to_speech===true)},
 {id:"heygen",keys:["HEYGEN_API_KEY","HEYGEN_KEY"],url:"https://api.heygen.com/v3/users/me",header:"X-Api-Key",shape:d=>typeof d?.data?.username==="string"&&d.data.username.length>0},
 {id:"heygen_public_avatar_catalog",keys:["HEYGEN_API_KEY","HEYGEN_KEY"],url:"https://api.heygen.com/v3/avatars/looks?ownership=public&limit=1",header:"X-Api-Key",shape:d=>Array.isArray(d?.data?.looks)||Array.isArray(d?.data?.avatar_looks)||Array.isArray(d?.data)},
 {id:"heygen_public_voice_catalog",keys:["HEYGEN_API_KEY","HEYGEN_KEY"],url:"https://api.heygen.com/v3/voices?type=public&limit=10",header:"X-Api-Key",shape:d=>publicHeyGenVoices(d,"public").data.length>0},
 {id:"poyo",keys:["POYO_API_KEY"],url:"https://api.poyo.ai/api/user/balance",header:"Authorization",prefix:"Bearer ",shape:d=>d?.code===200&&typeof d?.data?.credits_amount==="number"&&Number.isFinite(d.data.credits_amount)&&d.data.credits_amount>=0}
];
async function probe(env,send=fetch){
 const report=(state,providers=[])=>({state,providers,paidDispatch:false,creditsChanged:false,generationVerified:false,settlementReady:false});
 if(env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!==branch||env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||env.STUDIO_AGENT_TEST_DATABASE_URL!==origin||env.STUDIO_CATEGORY_READONLY_PROBE!=="1")return report("disabled");
 const providers=await Promise.all(specs.map(async p=>{
  const result=state=>({provider:p.id,state});
  const k=p.keys.map(n=>env[n]?.trim()).find(x=>x&&!/^(TODO|your_|change_me)/i.test(x));
  if(!k)return result("key_missing");
  if(k.length>4096||/[^\x21-\x7e]/.test(k))return result("invalid_key_format");
  try{
   const res=await send(p.url,{method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000),headers:{[p.header]:(p.prefix||"")+k,Accept:"application/json"}});
   if(!res.ok){await res.body?.cancel().catch(()=>{});return result("http_"+res.status);}
   const rd=res.body?.getReader();if(!rd)return result("response_unverified");
   const parts=[];let size=0;
   try{for(;;){const x=await rd.read();if(x.done)break;size+=x.value.length;if(size>4000000)throw Error("limit");parts.push(Buffer.from(x.value));}}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}
   const d=JSON.parse(Buffer.concat(parts,size).toString("utf8"));
   return result(p.shape(d)?"read_access_verified":"response_unverified");
  }catch{return result("response_unverified");}
 }));
 return report("checked",providers);
}
async function selfTest(){
 const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:branch,STUDIO_AGENT_ISOLATED_PREVIEW:"true",STUDIO_AGENT_TEST_DATABASE_URL:origin,STUDIO_CATEGORY_READONLY_PROBE:"1",ELEVENLABS_API_KEY:"fixture",HEYGEN_API_KEY:"fixture",POYO_API_KEY:"fixture"};
 let calls=0;
 const send=async(url,init)=>{calls++;assert.equal(init.method,"GET");assert.equal(init.redirect,"error");const p=specs.find(x=>x.url===url);assert(p);assert.equal(init.headers[p.header],(p.prefix||"")+"fixture");return Response.json(p.id==="elevenlabs"?[{model_id:"eleven_multilingual_v2",can_do_text_to_speech:true}]:p.id==="heygen"?{data:{username:"fixture"}}:p.id==="heygen_public_avatar_catalog"?{data:{looks:[]}}:p.id==="heygen_public_voice_catalog"?{data:[{voice_id:"fixture",name:"Public fixture"}]}:{code:200,data:{credits_amount:0}});};
 for(const bad of [{...env,VERCEL_ENV:"production"},{...env,STUDIO_AGENT_ISOLATED_PREVIEW:"false"},{...env,VERCEL_GIT_COMMIT_REF:"main"},{...env,STUDIO_AGENT_TEST_DATABASE_URL:"https://example.test"},{...env,STUDIO_CATEGORY_READONLY_PROBE:"0"}])assert.equal((await probe(bad,send)).state,"disabled");
 assert.equal(calls,0);
 const ok=await probe(env,send);assert.equal(calls,5);assert(ok.providers.every(x=>x.state==="read_access_verified"));assert.equal(ok.generationVerified,false);
 const denied=await probe(env,async()=>new Response("",{status:403}));assert(denied.providers.every(x=>x.state==="http_403"));
 console.log("PASS read-only provider gate: GET only, exact preview scope, no generation or account disclosure");
}
if(require.main===module)(async()=>{await selfTest();if(process.argv.includes("--check"))console.log("CATEGORY_READONLY_RESULT "+JSON.stringify(await probe(process.env)));})().catch(()=>{console.error("Read-only provider smoke failed");process.exitCode=1});
module.exports={probe};
