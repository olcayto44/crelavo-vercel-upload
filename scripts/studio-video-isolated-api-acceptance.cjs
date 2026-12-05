// Execute actual Studio route handlers with real isolated customer JWTs; no public endpoint or paid requests.
const assert=require("node:assert/strict"),{randomBytes,createHash}=require("node:crypto"),{createClient}=require("@supabase/supabase-js");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",e=process.env;
if(e.VERCEL_ENV==="production"||e.RAILWAY_ENVIRONMENT_NAME!=="staging"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE!=="1"||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||e.CRELAVO_VIDEO_ISOLATED_STUDIO_READ_TEST!=="1"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.STUDIO_VIDEO_TEST_PUBLISHABLE_KEY)throw Error("isolated_guard");
e.NEXT_PUBLIC_SUPABASE_URL=origin;e.SUPABASE_SERVICE_ROLE_KEY=e.MODEL_MEDIA_TEST_SERVICE_KEY;
const {load:loadTs}=require("./studio-agent-test-loader.cjs");
const load=file=>loadTs(file,{}, {esModuleInterop:true});
const history=load("src/app/api/studio/video-live-reservation/route.ts"),delivery=load("src/app/api/studio/video-live-download/route.ts"),quote=load("src/app/api/studio/video-quote/route.ts");
const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const app="https://studio-fixture.invalid";
function req(path,method,token,body,site=app){return new Request(app+path,{method,headers:{Origin:site,...(token?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})})}
async function main(){
 const rows=await db.from("studio_video_isolated_acceptance_slots").select("slot,reservation_id,user_id,dispatch_approved").order("slot");
 if(rows.error||rows.data?.length!==2||rows.data.some(x=>x.dispatch_approved||!x.user_id))throw Error("slots");
 const unauth=await history.GET(req("/api/studio/video-live-reservation","GET"));assert.equal(unauth.status,401);
 for(const s of rows.data){
  const u=await db.auth.admin.getUserById(s.user_id);
  if(u.error||u.data.user?.app_metadata.crelavo_fixture!=="magi2-two-customer-v1"||u.data.user.app_metadata.fixture_slot!==s.slot||u.data.user.email!=="magi2-customer-acceptance-"+s.slot+"@example.com")throw Error("identity");
  const password=randomBytes(36).toString("base64url"),update=await db.auth.admin.updateUserById(s.user_id,{password});
  if(update.error)throw Error("fixture_password");
  const client=createClient(origin,e.STUDIO_VIDEO_TEST_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  try{
   const login=await client.auth.signInWithPassword({email:u.data.user.email,password});
   if(login.error||login.data.user?.id!==s.user_id||!login.data.session?.access_token)throw Error("fixture_login");
   const token=login.data.session.access_token;
   const h=await history.GET(req("/api/studio/video-live-reservation","GET",token)),body=await h.json();
   assert.equal(h.status,200);assert.equal(body.liveMode,"customer");assert.equal(body.entries.length,1);assert.equal(body.entries[0].id,s.reservation_id);assert.equal(body.entries[0].downloadEnabled,true);
   const other=rows.data.find(x=>x.slot!==s.slot);
   const wrong=await delivery.POST(req("/api/studio/video-live-download?id="+other.reservation_id,"POST",token));assert.equal(wrong.status,409);
   const badOrigin=await delivery.POST(req("/api/studio/video-live-download?id="+s.reservation_id,"POST",token,null,"https://wrong.invalid"));assert.equal(badOrigin.status,403);
   const signed=await delivery.POST(req("/api/studio/video-live-download?id="+s.reservation_id+"&mode=preview","POST",token)),b=await signed.json();assert.equal(signed.status,200);assert.equal(b.expiresIn,60);
   const f=await fetch(b.url,{redirect:"error",signal:AbortSignal.timeout(15000)});assert(f.ok);
   const bytes=Buffer.from(await f.arrayBuffer()),a=await db.from("studio_video_live_artifacts").select("sha256,byte_length").eq("reservation_id",s.reservation_id).single();assert(!a.error);assert.equal(bytes.length,a.data.byte_length);assert.equal(createHash("sha256").update(bytes).digest("hex"),a.data.sha256);
   const plan=await quote.POST(req("/api/studio/video-quote","POST",token,{modelId:"magi-2",packId:"controlled_1080p_video_test",duration:4,aspect:"16:9",prompt:"Isolated quote-only check"})),p=await plan.json();assert.equal(plan.status,200);assert.equal(p.packageCredits,600);assert.equal(p.liveMode,null);assert.equal(p.dispatchEnabled,false);
   const blocked=await history.POST(req("/api/studio/video-live-reservation","POST",token,{action:"cancel",id:s.reservation_id,confirmCancel:true}));assert.equal(blocked.status,403);
   console.log("STUDIO_ROUTE_ACCEPTANCE "+JSON.stringify({slot:s.slot,realLogin:true,history:true,crossOwnerDenied:true,originDenied:true,signedPreview:true,quote:true,mutationsBlocked:true,paidRequests:0}));
  }finally{await client.auth.signOut({scope:"global"});await db.auth.admin.updateUserById(s.user_id,{password:randomBytes(36).toString("base64url")});}
 }
}
main().catch(()=>{console.error("STUDIO_ROUTE_ACCEPTANCE unconfirmed");process.exitCode=1});
