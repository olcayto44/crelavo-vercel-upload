const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{load}=require("./studio-agent-test-loader.cjs");
const sql=fs.readFileSync("docs/sql/studio-category-chat-threads.sql","utf8");
assert(sql.includes("enable row level security")&&sql.includes("revoke all on public.studio_category_chat_threads from public,anon,authenticated,service_role"));
const client=fs.readFileSync("src/lib/studio-agent/conversation-client.ts","utf8");
new vm.Script(client.slice(client.indexOf('String.raw`')+'String.raw`'.length,client.lastIndexOf('`;')));
assert(client.includes("await saveCloudCategoryChat()")&&client.includes("seq===epoch")&&client.includes("project.cloudVersion"));
let owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333";
let tokenOwner=owner,rows=[],lastFilters=[];
function chain(){let filters=[],action="select",patch;const q={select(){return q},eq(k,v){filters.push([k,v]);return q},order(){return q},limit(){return q},insert(v){action="insert";patch=v;return q},update(v){action="update";patch=v;return q},async maybeSingle(){lastFilters=filters;if(action==="insert"){if(rows.some(r=>r.id===patch.id))return{error:{code:"23505"}};rows.push({...patch});return{data:{version:patch.version},error:null}}const row=rows.find(r=>filters.every(([k,v])=>r[k]===v));if(action==="update"&&row)Object.assign(row,patch);return{data:row||null,error:null}}};return q;}
const db={auth:{getUser:async()=>({data:{user:{id:tokenOwner,email_confirmed_at:"2026-01-01"}}})},from(name){assert.equal(name,"studio_category_chat_threads");return chain()}};
const {POST}=load("src/app/api/studio/category-chat-memory/route.ts",{"@/lib/supabase":{bearerTokenFromRequest:req=>req.headers.get("authorization"),supabaseAdmin:()=>db},"@/lib/security":{rateLimit:()=>({allowed:true}),noStoreJson:(body,init)=>Response.json(body,init),rateLimitResponse:()=>new Response("",{status:429})},"@/lib/crelavo/categoryCatalog":{getCategory:id=>id==="video"?{id}:null},"@/lib/category-public-routes":{isRetiredCategory:()=>false}});
const body={action:"save",category:"video",id,version:0,title:"Project",messages:[{role:"user",content:"A video"},{role:"assistant",content:"Draft"}]};
async function request(p,origin="https://www.crelavo.com",token="test"){return POST(new Request("https://www.crelavo.com/api/studio/category-chat-memory",{method:"POST",headers:{origin,...(token?{authorization:token}:{}),"Content-Type":"application/json"},body:JSON.stringify(p)}));}
(async()=>{
 process.env.VERCEL_ENV="production";delete process.env.STUDIO_AGENT_ISOLATED_PREVIEW;
 assert.equal((await request(body,"https://evil.test")).status,403);
 assert.equal((await request(body,"https://www.crelavo.com","")).status,401);
 assert.equal((await request({...body,category:"website"})).status,400);
 let response=await request(body);assert.equal(response.status,200);assert.equal((await response.json()).version,1);
 assert.equal((await request(body)).status,409);
 tokenOwner=other;assert.equal((await request({action:"load",category:"video",id})).status,404);
 assert.equal((await request({...body,version:1})).status,409);
 tokenOwner=owner;response=await request({...body,version:1});assert.equal(response.status,200);assert.equal((await response.json()).version,2);
 assert(lastFilters.some(([k,v])=>k==="user_id"&&v===owner)&&lastFilters.some(([k,v])=>k==="category"&&v==="video")&&lastFilters.some(([k,v])=>k==="version"&&v===1));
 const {runMediaEngine,pollMediaJob}=load("src/lib/assistant-work/runMediaEngine.ts");
 process.env.HEYGEN_API_KEY="fixture-only";let calls=[];const original=global.fetch;
 try{
  global.fetch=async(url,init)=>{calls.push({url:String(url),body:JSON.parse(init.body)});return Response.json({data:{lipsync_id:"fixture-task"}})};
  let result=await runMediaEngine({category:"lip_sync",prompt:"https://cdn.example.test/video.mp4"});assert.equal(result.ok,false);assert.equal(result.spend,false);assert.equal(calls.length,0);
  result=await runMediaEngine({category:"lip_sync",prompt:"https://cdn.example.test/video.mp4 https://cdn.example.test/audio.wav"});assert.equal(result.ok,true);assert.equal(calls.length,1);assert(calls[0].url.endsWith("/v3/lipsyncs"));assert.deepEqual(calls[0].body.audio,{type:"url",url:"https://cdn.example.test/audio.wav"});assert.deepEqual(calls[0].body.video,{type:"url",url:"https://cdn.example.test/video.mp4"});assert.equal(result.taskId,"fixture-task");
  global.fetch=async(url,init)=>{assert(String(url).endsWith("/v3/lipsyncs/fixture-task"));assert.equal(init.method,"GET");return Response.json({data:{id:"fixture-task",status:"completed",video_url:"https://cdn.example.test/final.mp4"}})};const final=await pollMediaJob("lip_sync","fixture-task");assert.equal(final.status,"ready");assert.equal(final.mediaUrl,"https://cdn.example.test/final.mp4");
  const {getHeyGenAvatars,getHeyGenVoices,getHeyGenVideoStatus}=load("src/lib/providers/heygen.ts");
  global.fetch=async(url,init)=>{assert(!String(url).includes("/v2/"));if(String(url).includes("/v3/avatars/looks?"))return Response.json({data:[{id:"look-fixture",group_id:"group-fixture",name:"Fixture"}]});if(String(url).includes("/v3/voices?"))return Response.json({data:[{voice_id:"voice-fixture",name:"Fixture"}]});assert(String(url).endsWith("/v3/videos/video-fixture"));return Response.json({data:{id:"video-fixture",status:"completed"}})};
  assert.equal((await getHeyGenAvatars()).data.avatars[0].avatar_id,"look-fixture");assert.equal((await getHeyGenVoices()).data.voices[0].voice_id,"voice-fixture");assert.equal((await getHeyGenVideoStatus("video-fixture")).data.id,"video-fixture");
  global.fetch=async()=>Response.json({error:"fixture"}, {status:400});
  result=await runMediaEngine({category:"lip_sync",prompt:"https://cdn.example.test/video.mp4 https://cdn.example.test/audio.wav"});assert.equal(result.ok,false);assert.equal(result.spend,false);
 }finally{global.fetch=original}
 const {studioHandoff,workspaceHandoffInstruction}=load("src/lib/assistant-work/workspace-chat.ts");
 for(const [id,expected] of Object.entries({website:"website_builder",video:"video_quote",video_tools:"video_editor",video_clipping:"video_editor",image:"image_editor",visual_clone:"image_editor",brand_kit:"image_editor",virtual_model_studio:"image_editor",documentary:"planning_only",lip_sync:"planning_only",general:"planning_only","https://evil.test":"planning_only"}))assert.equal(studioHandoff(id),expected);
 assert.match(workspaceHandoffInstruction("video"),/explicit confirmation/);assert.match(workspaceHandoffInstruction("image"),/not a verified AI/);assert.match(workspaceHandoffInstruction("documentary"),/no verified production handoff/);
 assert(client.includes("response.handoff!==categoryHandoff()")&&client.includes("response.category!==current.id")&&client.includes("appendAssistantHandoff(card)"));
 const assistantSource=fs.readFileSync("src/app/api/assistant-work/route.ts","utf8");
 assert(assistantSource.includes("handoff: studioHandoff(category)")&&assistantSource.includes('spend: false, engine: "assistant_plan"'));
 console.log("PASS category memory owner/category/version guards, browser syntax and distinct lip-sync sources; no real provider calls.");
})().catch(e=>{console.error(e);process.exitCode=1});
