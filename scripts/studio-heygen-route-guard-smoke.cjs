const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs"),fs=require("node:fs");
let calls=0,voiceCalls=0,verified=true;
const auth={"@/lib/supabase":{bearerTokenFromRequest:r=>r.headers.get("Authorization"),supabaseAdmin:()=>({auth:{getUser:async()=>({data:{user:verified?{id:"fixture",email_confirmed_at:"confirmed"}:{id:"fixture"}}})}})}};
const providers={"@/lib/providers/heygen":{listHeyGenAvatarLooks:async input=>{calls++;assert.equal(input.ownership,"public");return {data:{looks:[]}};},getHeyGenVoicesV3:async input=>{voiceCalls++;assert.equal(input.type,"public");return {data:[{voice_id:"public1",name:"Public voice",secret:"not exported"},{voice_id:"private1",name:"Private",type:"private"},{voice_id:"private2",name:"Private",ownership:"private"},{voice_id:"public2",name:"Public",type:"public",preview_audio_url:"https://evil.test/voice.mp3"}]};},listHeyGenVideoAgentStyles:async()=>({}),searchHeyGenSounds:async()=>({})}};
(async()=>{
 const main=load("src/app/api/heygen/route.ts",{...auth,...providers}),agent=load("src/app/api/heygen-agent/route.ts",auth);
 const req=(action,token=true)=>new Request("https://example.test/api/heygen?action="+action,{headers:token?{Authorization:"fixture"}:{}});
 for(const route of [main,agent]){assert.equal((await route.POST(req("generate",false))).status,401);assert.equal((await route.POST(req("generate"))).status,503);}
 assert.equal((await agent.GET(req("status",false))).status,401);assert.equal((await agent.GET(req("status"))).status,403);
 for(const action of ["status","v3_video_status","video_agent_status"]){assert.equal((await main.GET(req(action,false))).status,401);assert.equal((await main.GET(req(action))).status,403);}
 assert.equal((await main.GET(req("avatar_looks&ownership=private"))).status,403);
 assert.equal((await main.GET(req("avatar_looks&group_id=foreign"))).status,403);
 assert.equal((await main.GET(req("avatar_looks",false))).status,401);
 assert.equal((await main.GET(req("avatar_looks"))).status,200);assert.equal(calls,1);
 assert.equal((await main.GET(req("voices",false))).status,401);assert.equal((await main.GET(req("voices&type=private"))).status,403);assert.equal(voiceCalls,0);
 const v=await main.GET(req("voices"));assert.equal(v.status,200);const rows=(await v.json()).result.data;assert.deepEqual(rows.map(x=>x.voice_id),["public1","public2"]);assert(!rows[0].secret&&!rows[1].preview_audio_url);assert.equal(voiceCalls,1);
 verified=false;assert.equal((await main.GET(req("avatar_looks"))).status,403);assert.equal(calls,1);
 const ui=fs.readFileSync("src/components/WorkAssistant.tsx","utf8");assert(ui.includes('fetch(url,{headers:authHeaders(auth.accessToken),cache:"no-store"})'));
 console.log("PASS HeyGen route guard: unauthenticated and unreserved requests denied, private catalogue denied, verified public v3 gallery only");
})().catch(e=>{console.error(e);process.exitCode=1});
