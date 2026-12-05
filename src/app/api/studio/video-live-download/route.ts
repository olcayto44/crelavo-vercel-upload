import {customerVideoTariff,customerVideoUserAllowed,customerVideoReadEnabled} from "@/lib/studio-agent/customer-video-config";
import {liveVideoEnabled,liveVideoOrigin,liveVideoBucket} from "@/lib/studio-agent/video-live-config";
import {z} from "zod";
import {createHash} from "node:crypto";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
const origin=liveVideoOrigin,bucket=liveVideoBucket,max=50*1024*1024;
export async function POST(req:Request){
 try{
 if(req.headers.get("origin")!==new URL(req.url).origin||(!liveVideoEnabled()&&!customerVideoReadEnabled()))return noStoreJson({ok:false,code:"download_disabled"},{status:403});
 const token=bearerTokenFromRequest(req);if(!token)return noStoreJson({ok:false,code:"sign_in"},{status:401});
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),owner=auth.data.user?.id;
 if(auth.error||!owner||!auth.data.user?.email_confirmed_at)return noStoreJson({ok:false,code:"verified_account_required"},{status:403});
 const pilot=liveVideoEnabled()&&owner===process.env.CRELAVO_VIDEO_LIVE_CANARY_ID&&!!process.env.ADMIN_EMAIL?.trim()&&auth.data.user.email?.trim().toLowerCase()===process.env.ADMIN_EMAIL.trim().toLowerCase();
 if(!pilot&&!customerVideoReadEnabled())return noStoreJson({ok:false,code:"download_disabled"},{status:403});
 const tariff=pilot?process.env.CRELAVO_VIDEO_LIVE_TARIFF_VERSION!:customerVideoTariff;
 const limit=rateLimit({key:"studio-video-download:"+owner,limit:3,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const params=new URL(req.url).searchParams;
 const id=z.string().uuid().parse(params.get("id"));
 const mode=z.enum(["download","preview"]).parse(params.get("mode")??"download");
 
 async function candidate(){
  const [r,a,c,k]=await Promise.all([
   db.from("studio_video_live_reservations").select("state").eq("id",id).eq("user_id",owner!).eq("tariff_version",tariff).maybeSingle(),
   db.from("studio_video_live_artifacts").select("task_id,sha256,byte_length,object_path").eq("reservation_id",id).eq("user_id",owner!).maybeSingle(),
   db.from("studio_video_live_cost_proofs").select("task_id").eq("reservation_id",id).maybeSingle(),
   db.from("studio_video_live_attempts").select("task_id,state").eq("reservation_id",id).eq("user_id",owner!).maybeSingle()
  ]);
  if(r.error||a.error||c.error||k.error||r.data?.state!=="settled"||!a.data||c.data?.task_id!==a.data.task_id||k.data?.task_id!==a.data.task_id||k.data?.state!=="finished_review")throw Error("delivery_unverified");
  const x=a.data;
  if(!/^[a-f0-9]{64}$/.test(x.sha256)||x.object_path!==owner+"/"+id+"/"+x.sha256+".mp4"||!Number.isSafeInteger(x.byte_length)||x.byte_length<32||x.byte_length>max)throw Error("artifact_unverified");
  return x;
 }
 const a=await candidate(),b=await db.storage.getBucket(bucket);
 if(b.error||b.data?.public!==false||Number(b.data.file_size_limit)!==max||b.data.allowed_mime_types?.length!==1||b.data.allowed_mime_types[0]!=="video/mp4")throw Error("bucket_unverified");
 const store=db.storage.from(bucket),blob=await store.download(a.object_path);
 if(blob.error||!blob.data||blob.data.size!==a.byte_length||blob.data.type.split(";")[0].trim()!=="video/mp4"||createHash("sha256").update(Buffer.from(await blob.data.arrayBuffer())).digest("hex")!==a.sha256)throw Error("readback_unverified");
 if(JSON.stringify(await candidate())!==JSON.stringify(a))throw Error("delivery_changed");
 const signed=await store.createSignedUrl(a.object_path,60,{download:mode==="download"});
 if(signed.error||!signed.data?.signedUrl)throw Error("url_unverified");
 const u=new URL(signed.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+a.object_path||!u.searchParams.get("token"))throw Error("url_unverified");
 return noStoreJson({ok:true,id,url:u.href,expiresIn:60,mode});
 }catch{return noStoreJson({ok:false,code:"delivery_unverified"},{status:409})}
}
