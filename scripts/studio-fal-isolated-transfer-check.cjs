// Only a known, noncustomer MAGI-2 test clip. Short-lived provider CDN copy; no inference.
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {signVerifiedStudioVideo}=load("src/lib/studio-agent/video-live-delivery.ts");
const {createHash}=require("node:crypto");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",env=process.env;
const sha=b=>createHash("sha256").update(b).digest("hex");
const check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data};
const allowed=["fal.media","v3.fal.media","v3b.fal.media","storage.googleapis.com"];
function url(raw,upload=false){const u=new URL(raw);if(u.protocol!=="https:"||u.port||u.username||u.password||u.hash||!allowed.includes(u.hostname)||(!upload&&(!u.pathname.startsWith("/files/")&&!(u.hostname==="storage.googleapis.com"&&u.pathname.startsWith("/falserverless/")))))throw Error(upload?"UPLOAD_HOST_REVIEW":"FILE_HOST_REVIEW");return u;}
async function bounded(r,max){if(!r.ok||!r.body)throw Error("TRANSFER_HTTP_"+r.status);const rd=r.body.getReader(),parts=[];let n=0;try{for(;;){const p=await rd.read();if(p.done)break;n+=p.value.length;if(n>max)throw Error("SIZE_LIMIT");parts.push(p.value)}}finally{await rd.cancel().catch(()=>{});}return Buffer.concat(parts);}
async function main(){
 const e=isolatedCustomerVideoEnvironment();if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="transfer-check-only"||!env.FAL_KEY)throw Error("GUARD");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);if(slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const s=slots[0],owner=s.user_id,u=check(await db.auth.admin.getUserById(owner),"IDENTITY").user;if(u?.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1||!u.email_confirmed_at)throw Error("IDENTITY");
 const a=check(await db.from("studio_video_live_artifacts").select("sha256,byte_length").eq("reservation_id",s.reservation_id).eq("user_id",owner).single(),"ARTIFACT");
 const r=check(await db.from("studio_video_edit_reservations").select("state").eq("id","7e89fa4c-2017-4d03-a71a-3a00a6260011").eq("user_id",owner).single(),"PRIOR");if(r.state!=="refunded")throw Error("PRIOR");
 const signed=await signVerifiedStudioVideo(db,owner,s.reservation_id,"magi2-customer-v1","download",origin);
 const bytes=await bounded(await fetch(signed.url,{redirect:"error",signal:AbortSignal.timeout(20000)}),2000000);
 if(bytes.length!==1859199||Number(a.byte_length)!==bytes.length||sha(bytes)!==a.sha256)throw Error("SOURCE_HASH");
 console.log("FAL_TRANSFER "+JSON.stringify({phase:"source_verified",bytes:bytes.length}));
 const lifecycle=JSON.stringify({expiration_duration_seconds:3600});
 const response=await fetch("https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+env.FAL_KEY,"Content-Type":"application/json","X-Fal-Object-Lifecycle":lifecycle},body:JSON.stringify({file_name:"crelavo-test-source.mp4",content_type:"video/mp4"})});
 const init=JSON.parse((await bounded(response,65536)).toString("utf8"));
 const put=url(init.upload_url,true),file=url(init.file_url);
 console.log("FAL_TRANSFER "+JSON.stringify({phase:"upload_initialized",host:put.hostname,fileHost:file.hostname}));
 const uploaded=await fetch(put,{method:"PUT",redirect:"error",signal:AbortSignal.timeout(60000),headers:{"Content-Type":"video/mp4"},body:bytes});
 if(!uploaded.ok)throw Error("UPLOAD_HTTP_"+uploaded.status);await uploaded.body?.cancel();
 const get=await fetch(file,{redirect:"error",signal:AbortSignal.timeout(20000)});
 const mime=get.headers.get("content-type")?.split(";")[0],copied=await bounded(get,2000000);
 if(sha(copied)!==a.sha256||copied.length!==bytes.length||mime!=="video/mp4")throw Error("CDN_READBACK");
 console.log("FAL_TRANSFER "+JSON.stringify({phase:"verified",bytes:copied.length,sha256Verified:true,expirationRequestedSeconds:3600,syntheticOnly:true,paidInferenceRequests:0}));
}
main().catch(e=>{console.error("FAL_TRANSFER "+(/^[A-Z_]+(?:_HTTP_[0-9]{3})?$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1});
