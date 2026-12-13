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
 for(const [id,expected] of Object.entries({website:"website_builder",video:"video_quote",video_tools:"video_editor",video_clipping:"video_editor",image:"image_quote",visual_clone:"image_editor",brand_kit:"image_quote",campaign:"video_quote",virtual_model_studio:"image_editor",documentary:"video_quote",animation:"video_quote",music_video:"video_quote",drama:"video_quote",cinematic_video:"video_quote",anime_short_film:"video_quote",drone_video:"video_quote",stickman_animation:"video_quote",studio:"video_quote",lip_sync:"planning_only",general:"planning_only","https://evil.test":"planning_only"}))assert.equal(studioHandoff(id),expected);
 assert.match(workspaceHandoffInstruction("video"),/explicit confirmation/);assert.match(workspaceHandoffInstruction("visual_clone"),/not a verified AI/);assert.match(workspaceHandoffInstruction("image"),/1024x1024 text-to-image PNG/);assert.match(workspaceHandoffInstruction("brand_kit"),/not a finished brand kit/);assert.match(workspaceHandoffInstruction("campaign"),/not scraping a product URL/);assert.match(workspaceHandoffInstruction("documentary"),/single short illustrative scene/);assert.match(workspaceHandoffInstruction("lip_sync"),/no verified production handoff/);assert(client.includes("categoryHandoff()===\x27video_quote\x27&&!status?.isolatedPreview"));
 assert(client.includes("response.handoff!==categoryHandoff()")&&client.includes("response.category!==current.id")&&client.includes("appendAssistantHandoff(card)"));
 const assistantSource=fs.readFileSync("src/app/api/assistant-work/route.ts","utf8");
 assert(assistantSource.includes("handoff: studioHandoff(category)")&&assistantSource.includes('spend: false, engine: "assistant_plan"'));
 // Exercise the real browser persistence functions, not a reimplementation.
 const raw=client.slice(client.indexOf("function localCategoryKey(){"),client.indexOf("async function sendMessage(defaults=[])"));
 const storage=new Map(),remote=new Map(),events=[];
 const sandbox={session:{userId:owner},current:{id:"video",label:"Video"},status:{realEnabled:false},mode:"real",epoch:1,busy:false,uiError:"",language:"en",project:null,serverPlanning:null,walletCache:null,crypto:require("node:crypto").webcrypto,TextEncoder,sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},draw(){},async request(path,body){events.push(body.action);if(body.action==="list")return{threads:[...remote.values()]};if(body.action==="load")return{thread:remote.get(body.id)};if(body.action==="save"){const prev=remote.get(body.id);if((prev?.version||0)!==body.version)throw Error("conflict");const entry={id:body.id,title:body.title,version:body.version+1,messages:body.messages};remote.set(body.id,entry);return{version:entry.version}}}};
 vm.createContext(sandbox);vm.runInContext(raw,sandbox);
 sandbox.restoreLocalCategoryChat();sandbox.project.messages=[{role:"user",content:"draft 1"}];sandbox.project.cloudDirty=true;await sandbox.saveCloudCategoryChat();
 const savedId=sandbox.project.id;assert.equal(sandbox.project.cloudVersion,1);assert.equal(sandbox.project.cloudDirty,false);
 sandbox.project.messages.push({role:"assistant",content:"unsaved answer"});sandbox.project.cloudDirty=true;sandbox.saveLocalCategoryChat();
 remote.get(savedId).version=2;await sandbox.restoreCloudCategoryChat();assert.equal(sandbox.project.id,savedId);assert.equal(sandbox.project.messages.at(-1).content,"unsaved answer");assert.equal(sandbox.project.cloudDirty,true);
 await sandbox.recoverCloudDraft(false);assert.equal(sandbox.project.cloudDirty,true);assert.equal(remote.get(savedId).version,2);
 await sandbox.recoverCloudDraft(true);assert.notEqual(sandbox.project.id,savedId);assert.equal(sandbox.project.cloudDirty,false);assert.equal(remote.size,2);
 const selected=sandbox.project.id;await sandbox.restoreCloudCategoryChat();assert.equal(sandbox.project.id,selected);assert.equal(sandbox.project.messages.at(-1).content,"unsaved answer");
 sandbox.session={userId:other};sandbox.restoreLocalCategoryChat();assert.equal(sandbox.project.messages.length,0);
 console.log("PASS category memory owner/category/version guards, browser syntax and distinct lip-sync sources; no real provider calls.");
})().catch(e=>{console.error(e);process.exitCode=1});

(async()=>{
 const {fluxHash,verifyFluxMedia,fluxAdmission,fluxRequestBase,fluxPolicy}=load("src/lib/studio-agent/flux-customer.ts",{"server-only":{},"@/lib/supabase":{supabaseAdmin:()=>{throw Error("no real db")}}});
 const owner="11111111-1111-4111-8111-111111111111",sharp=require("sharp");
 assert.equal(fluxRequestBase(owner),"https://queue.fal.run/fal-ai/flux/requests/"+owner);assert.throws(()=>fluxRequestBase("https://evil.test"));
 const original=process.env.CRELAVO_FLUX_ACCEPTANCE_REQUEST_ID;process.env.CRELAVO_FLUX_ACCEPTANCE_REQUEST_ID=owner;
 const proof={state:"verified",model:"fal-ai/flux/schnell",requestId:owner,actualMicroUsd:3146,receiptHash:"a".repeat(64),artifactSha256:"b".repeat(64)};
 const dbFor=value=>({from(name){const q={select(){return q},eq(){return q},async maybeSingle(){return {data:name==="platform_configs"?{value}:{enabled:true,credits:100,cap_micro_usd:10000,daily_micro_usd:20000}}}};return q;}});
 assert.equal(await fluxPolicy(dbFor(null)),false);assert.equal(await fluxPolicy(dbFor({...proof,actualMicroUsd:10001})),false);assert.equal(await fluxPolicy(dbFor(proof)),true);
 if(original===undefined)delete process.env.CRELAVO_FLUX_ACCEPTANCE_REQUEST_ID;else process.env.CRELAVO_FLUX_ACCEPTANCE_REQUEST_ID=original;
 assert.match(fluxHash(owner,"fixture"),/^[a-f0-9]{64}$/);assert.notEqual(fluxHash(owner,"fixture"),fluxHash(owner,"different"));
 assert.equal(fluxAdmission({VERCEL_ENV:"preview",CRELAVO_FLUX_CUSTOMER_ENABLED:"1"}),false);
 const png=await sharp({create:{width:1024,height:1024,channels:3,background:"#836b42"}}).png().toBuffer();
 const artifact=await verifyFluxMedia(png);assert.match(artifact.sha,/^[a-f0-9]{64}$/);assert.equal((await sharp(artifact.bytes).metadata()).width,1024);
 await assert.rejects(()=>verifyFluxMedia(Buffer.from("invalid image bytes")));
 const tiny=await sharp({create:{width:32,height:32,channels:3,background:"#aaa"}}).png().toBuffer();await assert.rejects(()=>verifyFluxMedia(tiny));
 const lib=fs.readFileSync("src/lib/studio-agent/flux-customer.ts","utf8"),route=fs.readFileSync("src/app/api/studio/flux-customer/route.ts","utf8"),sql=fs.readFileSync("docs/sql/flux-customer-wallet.sql","utf8");
 assert(lib.indexOf('await call("claim")')<lib.indexOf('method:"POST"'));
 assert(lib.indexOf("await receipt(task,j.claimed_at,billing)")<lib.indexOf('await call("settle"'));
 assert(lib.indexOf("await verifyFluxMedia(await read")<lib.indexOf('await call("settle"'));
 assert(route.includes("confirmHold:z.literal(true)")&&route.includes(".eq(\"user_id\",c.owner)")&&sql.includes("values(true,false,100,10000,20000)")&&sql.includes("flux_private_artifact_missing"));
 console.log("PASS FLUX verified PNG dimensions, fixed quote, claim-before-submit, independent receipt and private delivery contract; no provider call");
})().catch(e=>{console.error(e);process.exitCode=1});

(async()=>{
 const {musicHash,musicBrief,parseMusicBrief,musicAdmission,musicRequestBase}=load("src/lib/studio-agent/music-customer.ts",{"server-only":{},"@/lib/supabase":{supabaseAdmin:()=>{throw Error("no live db")}},"ffmpeg-static":"/fixture/ffmpeg"});
 const owner="11111111-1111-4111-8111-111111111111",brief=musicBrief.parse({prompt:"Original instrumental pop with a gentle vocal",lyrics_prompt:"A new day begins in the morning light"}),raw=JSON.stringify(brief);
 assert.deepEqual(parseMusicBrief(raw),brief);assert.throws(()=>parseMusicBrief(JSON.stringify({...brief,extra:true})));assert.notEqual(musicHash(owner,raw),musicHash(owner,JSON.stringify({...brief,lyrics_prompt:"Different original lyrics"})));
 assert.equal(musicAdmission({VERCEL_ENV:"preview",CRELAVO_MUSIC_CUSTOMER_ENABLED:"1"}),false);
 assert.equal(musicRequestBase(owner),"https://queue.fal.run/fal-ai/minimax-music/requests/"+owner);
 const lib=fs.readFileSync("src/lib/studio-agent/music-customer.ts","utf8"),route=fs.readFileSync("src/app/api/studio/music-customer/route.ts","utf8"),sql=fs.readFileSync("docs/sql/music-customer-wallet.sql","utf8");
 assert(lib.indexOf('await call("claim")')<lib.indexOf('method:"POST"'));assert(lib.indexOf('await receipt(task,j.claimed_at,billing)')<lib.indexOf('await call("settle"'));assert(lib.indexOf("await verifyMusicMedia(await read")<lib.indexOf('await call("settle"'));assert(route.includes("confirmHold:z.literal(true)")&&sql.includes("values(true,false,350,50000,100000)")&&sql.includes("music_private_artifact_missing"));
 console.log("PASS bounded original music quote, exact MP3 route, one claim and receipt gate; no paid call");
})().catch(e=>{console.error(e);process.exitCode=1});

(()=>{const {spokenBrief,spokenHash,parseSpokenBound,spokenAdmission,spokenRequestBase}=load("src/lib/studio-agent/spoken-customer.ts",{"server-only":{},"@/lib/supabase":{supabaseAdmin:()=>{throw Error("no DB")}},"ffmpeg-static":"/fixture/ffmpeg","./magi-audio-reference":{normalizeMagiAudio:()=>{throw Error("no media")}}});const owner="11111111-1111-4111-8111-111111111111";const b=spokenBrief.parse({kind:"speech",text:"A short test",language:"en",voice:"Rachel"}),raw=JSON.stringify({brief:b});assert.deepEqual(parseSpokenBound(raw,"speech"),{brief:b});assert.throws(()=>spokenBrief.parse({kind:"voiceclone",text:"test speech",language:"en",audioId:owner,consent:false}));assert.throws(()=>parseSpokenBound(JSON.stringify({brief:{kind:"avatar",imageId:owner,audioId:owner,motion:"",consent:true}}),"avatar"));assert.notEqual(spokenHash(owner,raw,"speech"),spokenHash(owner,raw,"avatar"));assert.equal(spokenAdmission("speech",{VERCEL_ENV:"preview",CRELAVO_SPEECH_CUSTOMER_ENABLED:"1"}),false);assert.equal(spokenRequestBase("avatar",owner),"https://queue.fal.run/heygen/avatar-6/requests/"+owner);console.log("PASS bounded speech/authorized avatar quote, source consent, hash and environment gates; no provider calls")})();
