// Real isolated JWTs and actual route handlers, not a browser test. No provider calls.
const assert=require("node:assert/strict"),{randomBytes,createHash}=require("node:crypto"),{createClient}=require("@supabase/supabase-js");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",e=process.env;
if(e.VERCEL_ENV==="production"||e.RAILWAY_ENVIRONMENT_NAME!=="staging"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE!=="1"||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||e.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="delivery-only"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.STUDIO_VIDEO_TEST_PUBLISHABLE_KEY)throw Error("GUARD");
e.NEXT_PUBLIC_SUPABASE_URL=origin;e.SUPABASE_SERVICE_ROLE_KEY=e.MODEL_MEDIA_TEST_SERVICE_KEY;e.CRELAVO_STUDIO_VIDEO_EDIT_STATUS_TEST_ENABLED="1";e.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_TEST_ENABLED="1";e.CRELAVO_STUDIO_VIDEO_EDIT_RESERVE_TEST_ENABLED="0";
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const status=load("src/app/api/studio/video-edit-status/route.ts"),sources=load("src/app/api/studio/video-edit-sources/route.ts"),quote=load("src/app/api/studio/video-edit-quote/route.ts");
const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),app="https://studio-fixture.invalid";
const ids=["7e89fa4c-2017-4d03-a71a-3a00a6260032","7e89fa4c-2017-4d03-a71a-3a00a6260041","7e89fa4c-2017-4d03-a71a-3a00a6260051"],rejected=["7e89fa4c-2017-4d03-a71a-3a00a6260011","7e89fa4c-2017-4d03-a71a-3a00a6260021"];
const checked=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data;};
function req(path,token,body){return new Request(app+path,{method:body?"POST":"GET",headers:{Origin:app,...(token?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});}
const uri=id=>"/api/studio/video-edit-status?id="+id;
async function main(){
 const slots=checked(await db.from("studio_video_isolated_acceptance_slots").select("slot,user_id,dispatch_approved").order("slot"),"SLOTS");if(slots.length!==2||slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const gate=checked(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"POLICY");if(gate.enabled)throw Error("POLICY");
 const rows=checked(await db.from("studio_video_edit_reservations").select("id,user_id,project_id,state,operation,target"),"ROWS");
 if(rows.length!==5||rows.some(r=>r.user_id!==slots[0].user_id||(!ids.includes(r.id)&&!rejected.includes(r.id))||r.state!==(ids.includes(r.id)?"settled":"refunded")))throw Error("SCOPE");
 const tar=checked(await db.from("studio_video_edit_tariffs").select("enabled"),"TARIFFS");if(tar.some(t=>t.enabled))throw Error("TARIFFS");
 const project=rows[0].project_id;
 assert.equal((await status.GET(req(uri(ids[0])))).status,401);
 for(const s of slots){
  const u=checked(await db.auth.admin.getUserById(s.user_id),"IDENTITY").user;
  if(u?.email!=="magi2-customer-acceptance-"+s.slot+"@example.com"||!u.email_confirmed_at||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==s.slot)throw Error("IDENTITY");
  const password=randomBytes(36).toString("base64url");checked(await db.auth.admin.updateUserById(s.user_id,{password}),"PASSWORD");
  const client=createClient(origin,e.STUDIO_VIDEO_TEST_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  try{
   const auth=checked(await client.auth.signInWithPassword({email:u.email,password}),"LOGIN"),token=auth.session?.access_token;if(auth.user?.id!==s.user_id||!token)throw Error("LOGIN");
   e.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID=slots[0].user_id;
   if(s.slot===2){
    assert.equal((await status.GET(req(uri(ids[0]),token))).status,403);
    // Test the owner filter independently of canary gating, only in this isolated process.
    e.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID=s.user_id;
    for(const id of ids)assert.equal((await status.GET(req(uri(id),token))).status,404);
    assert.equal((await sources.GET(req("/api/studio/video-edit-sources?project="+project,token))).status,404);
    console.log("EDIT_ROUTE_ACCEPTANCE "+JSON.stringify({slot:2,realLogin:true,canaryDenied:true,crossOwnerDenied:true,paidRequests:0}));continue;
   }
   const list=await sources.GET(req("/api/studio/video-edit-sources?project="+project,token)),data=await list.json();
   assert.equal(list.status,200);assert.equal(data.projectId,project);assert.equal(data.jobs.length,5);
   const original=data.sources.find(x=>x.verified&&x.width===1920&&x.height===1080);assert(original);
   for(const [operation,target,reason] of [["upscale","1080p","upscale_requires_higher_resolution"],["enhance","1080p","enhance_provider_validation_required"]]){
    const input={projectId:project,assetId:original.id,operation,target},resp=await quote.POST(req("/api/studio/video-edit-quote",token,input)),body=await resp.json();
    assert.equal(resp.status,200);assert.equal(body.quoteAvailable,false);assert.equal(body.reason,reason);
    const blocked=await quote.POST(req("/api/studio/video-edit-quote",token,{input,approval:{requestId:ids[0],planHash:body.planHash,approved:true}}));assert.equal(blocked.status,503);
   }
   for(const id of rejected){const resp=await status.GET(req(uri(id),token)),body=await resp.json();assert.equal(resp.status,200);assert.equal(body.reservation.state,"refunded");assert.equal(body.delivery,null);}
   for(let i=0;i<ids.length;i++){
    const id=ids[i],resp=await status.GET(req(uri(id),token)),body=await resp.json();assert.equal(resp.status,200);assert.equal(body.reservation.state,"settled");assert.equal(body.dispatchEnabled,false);
    const d=body.delivery;assert.equal(d.mime,"video/mp4");assert.equal(d.expiresIn,300);assert.equal(d.width,[1920,2560,3840][i]);assert.equal(d.height,[1080,1440,2160][i]);assert(d.bytes<=50000000&&d.bytes>0);
    const link=new URL(d.url);assert.equal(link.origin,origin);assert.equal(link.pathname,"/storage/v1/object/sign/studio-video-edit-results/"+s.user_id+"/"+project+"/"+id+".mp4");assert(link.searchParams.get("token"));
    const f=await fetch(link,{redirect:"error",signal:AbortSignal.timeout(20000)});assert(f.ok&&f.body);const reader=f.body.getReader(),hash=createHash("sha256");let bytes=0;try{for(;;){const p=await reader.read();if(p.done)break;bytes+=p.value.length;assert(bytes<=d.bytes);hash.update(p.value)}}finally{await reader.cancel().catch(()=>{});}
    assert.equal(bytes,d.bytes);assert.equal(hash.digest("hex"),d.sha256);
    console.log("EDIT_ROUTE_DELIVERY "+JSON.stringify({target:body.reservation.target,width:d.width,height:d.height,bytes,sha256Verified:true,realLogin:true,private:true,paidRequests:0}));
   }
   console.log("EDIT_ROUTE_ACCEPTANCE "+JSON.stringify({slot:1,history:true,rejectedNoDelivery:true,geometryGate:true,enhanceGate:true,reservationDisabled:true,paidRequests:0}));
  }finally{await client.auth.signOut({scope:"global"});await db.auth.admin.updateUserById(s.user_id,{password:randomBytes(36).toString("base64url")});}
 }
}
main().catch(e=>{console.error("EDIT_ROUTE_ACCEPTANCE "+(/^[A-Z_]+$/.test(e.message)?e.message:e.code==="ERR_ASSERTION"?"ASSERTION_FAILED":"REVIEW_REQUIRED"));process.exitCode=1});
