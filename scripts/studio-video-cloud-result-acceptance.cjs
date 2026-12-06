// Isolated actual RLS + authenticated storage and cloud timeline functions. No paid production.
const assert=require("node:assert/strict"),{randomBytes,createHash,randomUUID}=require("node:crypto"),{createClient}=require("@supabase/supabase-js");
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
if(e.VERCEL_ENV==="production"||e.RAILWAY_ENVIRONMENT_NAME!=="staging"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE!=="1"||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||e.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="cloud-result-only"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.STUDIO_VIDEO_TEST_PUBLISHABLE_KEY)throw Error("GUARD");
e.NEXT_PUBLIC_SUPABASE_URL=origin;e.SUPABASE_SERVICE_ROLE_KEY=e.MODEL_MEDIA_TEST_SERVICE_KEY;e.CRELAVO_STUDIO_VIDEO_EDIT_STATUS_TEST_ENABLED="1";
const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),{load:loadTs}=require("./studio-agent-test-loader.cjs"),load=(f,m={})=>loadTs(f,m,{esModuleInterop:true});
const sha=b=>createHash("sha256").update(b).digest("hex"),checked=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data;};
async function main(){
 const slots=checked(await db.from("studio_video_isolated_acceptance_slots").select("slot,user_id,dispatch_approved").order("slot"),"SLOTS");if(slots.length!==2||slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const policy=checked(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"POLICY");if(policy.enabled)throw Error("POLICY");
 const tariffs=checked(await db.from("studio_video_edit_tariffs").select("enabled"),"TARIFFS");if(tariffs.some(t=>t.enabled))throw Error("TARIFFS");
 const pilot=checked(await db.from("studio_video_semantic_highlight_pilot").select("*").eq("id","semantic-scribe-long-v1").single(),"PILOT");
 const owner=slots[0].user_id,project=pilot.project_id;if(pilot.user_id!==owner||pilot.state!=="verified_technical"||pilot.output_proof?.clips?.length!==2)throw Error("PILOT_SCOPE");
 const clients=[];
 const newProject=randomUUID();let created=false;
 try{
  for(const s of slots){
   const user=checked(await db.auth.admin.getUserById(s.user_id),"IDENTITY").user;
   if(user?.email!=="magi2-customer-acceptance-"+s.slot+"@example.com"||!user.email_confirmed_at||user.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||user.app_metadata.fixture_slot!==s.slot)throw Error("IDENTITY");
   const password=randomBytes(36).toString("base64url");checked(await db.auth.admin.updateUserById(s.user_id,{password}),"PASSWORD");
   const c=createClient(origin,e.STUDIO_VIDEO_TEST_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   clients.push({c,id:s.user_id});
   const login=checked(await c.auth.signInWithPassword({email:user.email,password}),"LOGIN");assert.equal(login.user.id,s.user_id);
  }
  const client=clients[0].c,other=clients[1].c;
  const {saveCloudTimeline,loadCloudTimeline}=load("src/lib/studio-cloud-timeline.ts",{"@/lib/supabase":{supabaseBrowser:()=>client}});
  const {parseVerifiedResultSrt}=load("src/lib/studio-video-result-library.ts");
  const clips=[],cues=[];let offset=0;
  for(const [i,c] of pilot.output_proof.clips.entries()){
   for(const p of [c.video,c.captions])if(p.private!==true||p.sha256Verified!==true||!p.objectPath.startsWith(owner+"/"+project+"/semantic-acceptance/"))throw Error("PROOF_SCOPE");
   const video=checked(await client.storage.from("studio-private").download(c.video.objectPath),"OWNER_VIDEO"),srt=checked(await client.storage.from("studio-private").download(c.captions.objectPath),"OWNER_SRT");
   assert.equal(sha(Buffer.from(await video.arrayBuffer())),c.video.sha256);assert.equal(sha(Buffer.from(await srt.arrayBuffer())),c.captions.sha256);
   const denied=await other.storage.from("studio-private").download(c.video.objectPath);assert(denied.error||!denied.data);
   const d=c.durationMs/1000;
   clips.push({id:randomUUID(),name:"verified-"+i+".mp4",file:new File([video],"verified-"+i+".mp4",{type:"video/mp4"}),duration:d,start:0,end:d});
   for(const cue of parseVerifiedResultSrt(await srt.text(),c.durationMs))cues.push({...cue,start:cue.start+offset,end:cue.end+offset});
   offset+=d;
  }
  const scope={owner,projectId:newProject,category:"video_clipping"},settings={ratio:"9:16",resolution:720,fps:20,quality:"standard",includeAudio:true,captionCues:cues,titleOverlay:"",musicVolume:.3,fadeBetweenClips:false,framing:"contain",backgroundMusic:null};
  // Isolate a fresh project; never overwrite the verified source project.
  const ins=await client.from("studio_projects").insert({id:newProject,user_id:owner,category:"video_clipping",title:"Isolated verified result cloud acceptance",settings:{fixture:"group2-cloud-result-acceptance-v1"}}).select("id").single();checked(ins,"CREATE_PROJECT");created=true;
  const saved=await saveCloudTimeline(clips,settings,scope);assert.equal(saved.version,1);assert.equal(saved.projectId,newProject);
  const restored=await loadCloudTimeline(scope);assert.equal(restored.version,1);assert.equal(restored.ratio,"9:16");assert.deepEqual(restored.captionCues,cues);assert.equal(restored.clips.length,2);
  for(let i=0;i<2;i++)assert.equal(sha(Buffer.from(await restored.clips[i].file.arrayBuffer())),pilot.output_proof.clips[i].video.sha256);
  const forbidden=await other.from("studio_timeline_versions").select("id").eq("project_id",newProject);assert(forbidden.error||forbidden.data?.length===0);
  const a=checked(await db.from("studio_assets").select("object_path").eq("project_id",newProject).eq("user_id",owner),"ASSETS");assert.equal(a.length,2);
  for(const row of a){assert(row.object_path.startsWith(owner+"/"+newProject+"/"));const r=await other.storage.from("studio-private").download(row.object_path);assert(r.error||!r.data);}
  console.log("CLOUD_RESULT_ACCEPTANCE "+JSON.stringify({realLogin:true,cloudSaved:true,cloudRestored:true,version:saved.version,clips:2,cues:cues.length,sha256Verified:true,crossOwnerDenied:true,paidRequests:0}));
 }finally{
  if(created){
   const a=checked(await db.from("studio_assets").select("object_path").eq("project_id",newProject).eq("user_id",owner),"CLEANUP_LIST");
   if(a.some(r=>!r.object_path.startsWith(owner+"/"+newProject+"/")))throw Error("CLEANUP_SCOPE");
   if(a.length){const r=await db.storage.from("studio-private").remove(a.map(r=>r.object_path));if(r.error)throw Error("CLEANUP_STORAGE");}
   for(const table of ["studio_timeline_versions","studio_assets","studio_projects"]){const column=table==="studio_projects"?"id":"project_id";const r=await db.from(table).delete().eq(column,newProject).eq("user_id",owner);if(r.error)throw Error("CLEANUP_ROWS");}
   console.log("CLOUD_RESULT_CLEANUP "+JSON.stringify({fixtureOnly:true,deleted:true}));
  }
  for(const {c,id} of clients){await c.auth.signOut({scope:"global"});await db.auth.admin.updateUserById(id,{password:randomBytes(36).toString("base64url")});}
 }
}
main().catch(e=>{console.error("CLOUD_RESULT_ACCEPTANCE "+(/^[A-Z_]+$/.test(e.message)?e.message:e.code==="ERR_ASSERTION"?"ASSERTION_FAILED":"REVIEW_REQUIRED"));process.exitCode=1});
