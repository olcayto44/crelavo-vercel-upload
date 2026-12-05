// Only existing settled isolated fixtures; no provider or wallet mutations.
const {load:loadTs}=require("./studio-agent-test-loader.cjs");
const {createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const load=file=>loadTs(file,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {signVerifiedStudioVideo}=load("src/lib/studio-agent/video-live-delivery.ts");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
async function main(){
 const e=isolatedCustomerVideoEnvironment();if(!e||process.env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0")throw Error("read_only_isolated_guard");
 const slots=await readIsolatedCustomerSlots(e.db);
 for(const s of slots){
  const {data,error}=await e.db.auth.admin.getUserById(s.user_id);
  if(error||!data.user?.email_confirmed_at||data.user.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||data.user.app_metadata?.fixture_slot!==s.slot)throw Error("fixture_identity");
  const a=await e.db.from("studio_video_live_artifacts").select("sha256,byte_length,object_path").eq("reservation_id",s.reservation_id).eq("user_id",s.user_id).single();
  if(a.error||!a.data)throw Error("fixture_artifact");
  const other=slots.find(x=>x.slot!==s.slot);
  await assert.rejects(()=>signVerifiedStudioVideo(e.db,other.user_id,s.reservation_id,"magi2-customer-v1","download",origin),/delivery_unverified/);
  const anonymous=await fetch(origin+"/storage/v1/object/public/studio-video-live-private/"+a.data.object_path,{redirect:"error",signal:AbortSignal.timeout(8000)});
  if(anonymous.ok)throw Error("private_bucket_public");
  await anonymous.body?.cancel();
  for(const mode of ["download","preview"]){
   const signed=await signVerifiedStudioVideo(e.db,s.user_id,s.reservation_id,"magi2-customer-v1",mode,origin);
   assert.equal(signed.expiresIn,60);assert.equal(signed.mode,mode);
   const r=await fetch(signed.url,{redirect:"error",signal:AbortSignal.timeout(15000)});
   if(!r.ok||r.headers.get("content-type")?.split(";")[0]!=="video/mp4")throw Error("signed_read");
   const b=Buffer.from(await r.arrayBuffer());
   if(b.length!==a.data.byte_length||createHash("sha256").update(b).digest("hex")!==a.data.sha256)throw Error("signed_hash");
  }
  console.log("ISOLATED_VIDEO_DELIVERY "+JSON.stringify({slot:s.slot,private:true,crossOwnerDenied:true,download:true,preview:true,sha256Verified:true,bytes:a.data.byte_length,paidRequests:0}));
 }
}
main().catch(()=>{console.error("ISOLATED_VIDEO_DELIVERY unconfirmed");process.exitCode=1});
