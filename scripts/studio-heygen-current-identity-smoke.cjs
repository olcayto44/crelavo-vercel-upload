const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {exactPublicIdentity,requireCurrentHeyGenPublicIdentity}=load("src/lib/studio-agent/heygen-current-identity.ts");
const sel={lookId:"selected-look",voiceId:"selected-voice",engine:"avatar_iii"};
const looks={data:[{id:sel.lookId,status:"completed",ownership:"public",default_voice_id:"different-default",supported_api_engines:["avatar_iii"]}]},voices={data:[{id:sel.voiceId,type:"public",status:"ACTIVE"}]};
(async()=>{
 assert.deepEqual(exactPublicIdentity(sel,looks,voices),{lookVerified:true,voiceVerified:true});
 assert.equal(exactPublicIdentity(sel,looks,{data:[{id:"different-default",status:"ACTIVE",type:"public"}]}).voiceVerified,false);
 assert.equal(exactPublicIdentity(sel,looks,{data:[{...voices.data[0],status:"PENDING"}]}).voiceVerified,false);
 assert.equal(exactPublicIdentity(sel,looks,{data:[{...voices.data[0],type:"private"}]}).voiceVerified,false);
 assert.equal(exactPublicIdentity(sel,{data:[{...looks.data[0],supported_api_engines:["avatar_iv"]}]},voices).lookVerified,false);
 let calls=0;const send=async(u,o)=>{calls++;assert.equal(o.method,"GET");assert.equal(o.redirect,"error");return Response.json(u.includes("/avatars/")?looks:u.includes("token=next")?voices:{data:[],next_token:"next"})};
 const result=await requireCurrentHeyGenPublicIdentity(sel,"fixture",send);assert.equal(calls,3);assert.equal(result.maySubstitute,false);assert.equal(result.renderCompatibilityVerified,false);
 await assert.rejects(()=>requireCurrentHeyGenPublicIdentity(sel,"fixture",async(u)=>Response.json(u.includes("/avatars/")?looks:{data:[{id:"different-default"}]})),/selected_identity_unavailable/);
 console.log("PASS exact current HeyGen look and voice: GET-only pagination, pending/private/stale denial, no default fallback or compatibility claims");
})().catch(e=>{console.error(e);process.exitCode=1});
