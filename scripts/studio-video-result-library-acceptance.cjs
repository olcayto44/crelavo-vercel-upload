// Actual authenticated isolated result route; never start a paid job.
const assert=require("node:assert/strict"),{randomBytes,createHash}=require("node:crypto"),{createClient}=require("@supabase/supabase-js");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",e=process.env;
if(e.VERCEL_ENV==="production"||e.RAILWAY_ENVIRONMENT_NAME!=="staging"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE!=="1"||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||e.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="result-library-only"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.STUDIO_VIDEO_TEST_PUBLISHABLE_KEY)throw Error("GUARD");
e.NEXT_PUBLIC_SUPABASE_URL=origin;e.SUPABASE_SERVICE_ROLE_KEY=e.MODEL_MEDIA_TEST_SERVICE_KEY;e.CRELAVO_STUDIO_VIDEO_EDIT_STATUS_TEST_ENABLED="1";
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const route=load("src/app/api/studio/video-edit-results/route.ts"),{parseVerifiedResultSrt,checkedResultUrl}=load("src/lib/studio-video-result-library.ts"),db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),app="https://studio-fixture.invalid";
const checked=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data};
const req=(project,token,id)=>new Request(app+"/api/studio/video-edit-results?project="+encodeURIComponent(project)+(id?"&id="+encodeURIComponent(id):""),{headers:{Origin:app,...(token?{Authorization:"Bearer "+token}:{})}});
async function main(){
 const slots=checked(await db.from("studio_video_isolated_acceptance_slots").select("slot,user_id,dispatch_approved").order("slot"),"SLOTS");if(slots.length!==2||slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const policy=checked(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"POLICY");if(policy.enabled)throw Error("POLICY");
 const pilot=checked(await db.from("studio_video_semantic_highlight_pilot").select("project_id,user_id,state").eq("id","semantic-scribe-long-v1").single(),"PILOT");
 if(pilot.user_id!==slots[0].user_id||pilot.state!=="verified_technical")throw Error("PILOT");
 const project=pilot.project_id;e.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID=slots[0].user_id;
 assert.equal((await route.GET(req(project))).status,401);
 for(const s of slots){
  const user=checked(await db.auth.admin.getUserById(s.user_id),"IDENTITY").user;
  if(user?.email!=="magi2-customer-acceptance-"+s.slot+"@example.com"||!user.email_confirmed_at||user.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||user.app_metadata.fixture_slot!==s.slot)throw Error("IDENTITY");
  const password=randomBytes(36).toString("base64url");checked(await db.auth.admin.updateUserById(s.user_id,{password}),"PASSWORD");
  const client=createClient(origin,e.STUDIO_VIDEO_TEST_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  try{
   const auth=checked(await client.auth.signInWithPassword({email:user.email,password}),"LOGIN"),token=auth.session?.access_token;if(auth.user?.id!==s.user_id||!token)throw Error("LOGIN");
   if(s.slot===2){assert.equal((await route.GET(req(project,token))).status,403);assert.equal((await route.GET(req(project,token,"background"))).status,403);console.log("RESULT_LIBRARY_ACCEPTANCE "+JSON.stringify({slot:2,realLogin:true,crossOwnerDenied:true,paidRequests:0}));continue;}
   const res=await route.GET(req(project,token)),data=await res.json();assert.equal(res.status,200);assert.equal(data.projectId,project);assert.equal(data.dispatchEnabled,false);assert.equal(data.items.length,9);
   assert.equal((await route.GET(req(project,token,"fake-id"))).status,404);
   assert.equal((await route.GET(req("7e89fa4c-2017-4d03-a71a-3a00a6260002",token))).status,404);
   let total=0,subtitles=0,videos=0;
   for(const item of data.items){
    assert(!item.url);const response=await route.GET(req(project,token,item.id)),r=await response.json();assert.equal(response.status,200);assert.deepEqual(r.item,item);assert.equal(r.expiresIn,60);
    const url=checkedResultUrl(r.item,s.user_id,project,r.url),f=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(30000)});assert(f.ok&&f.body);const reader=f.body.getReader(),hash=createHash("sha256"),parts=[];let length=0;try{for(;;){const p=await reader.read();if(p.done)break;length+=p.value.length;assert(length<=item.bytes);hash.update(p.value);if(item.mime==="text/plain")parts.push(Buffer.from(p.value));}}finally{await reader.cancel().catch(()=>{})}
    assert.equal(length,item.bytes);assert.equal(hash.digest("hex"),item.sha256);total+=length;
    if(item.mime==="text/plain"){const cues=parseVerifiedResultSrt(Buffer.concat(parts).toString("utf8"),item.durationMs);assert.equal(cues.length,item.pairId?2:17);subtitles++}else videos++;
   }
   assert.equal(videos,6);assert.equal(subtitles,3);
   console.log("RESULT_LIBRARY_ACCEPTANCE "+JSON.stringify({slot:1,realLogin:true,items:9,videos,subtitles,verifiedBytes:total,private:true,sha256Verified:true,scopeDenied:true,paidRequests:0}));
  }finally{await client.auth.signOut({scope:"global"});await db.auth.admin.updateUserById(s.user_id,{password:randomBytes(36).toString("base64url")});}
 }
}
main().catch(e=>{console.error("RESULT_LIBRARY_ACCEPTANCE "+(/^[A-Z_]+$/.test(e.message)?e.message:e.code==="ERR_ASSERTION"?"ASSERTION_FAILED":"REVIEW_REQUIRED"));process.exitCode=1});
