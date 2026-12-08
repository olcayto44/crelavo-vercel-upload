import {createHash} from "node:crypto";
import type {supabaseAdmin} from "../supabase";
import {liveVideoBucket} from "./video-live-config";
// This function receives the owner only from a verified session or explicitly tagged isolated fixture.
// The reservation, artifact, attempt and cost proof must agree before issuing a short-lived bearer URL.
export async function signVerifiedStudioVideo(db:ReturnType<typeof supabaseAdmin>,owner:string,id:string,tariff:string,mode:"download"|"preview",origin:string){
 const bucket=liveVideoBucket,max=50*1024*1024;
 async function candidate(){
  const [r,a,c,k]=await Promise.all([
   db.from("studio_video_live_reservations").select("state").eq("id",id).eq("user_id",owner).eq("tariff_version",tariff).maybeSingle(),
   db.from("studio_video_live_artifacts").select("task_id,sha256,byte_length,object_path").eq("reservation_id",id).eq("user_id",owner).maybeSingle(),
   db.from("studio_video_live_cost_proofs").select("task_id,actual_micro_usd,provider_credits").eq("reservation_id",id).maybeSingle(),
   db.from("studio_video_live_attempts").select("task_id,state,reported_credits").eq("reservation_id",id).eq("user_id",owner).maybeSingle()
  ]);
  if(r.error||a.error||c.error||k.error||r.data?.state!=="settled"||!a.data||c.data?.task_id!==a.data.task_id||![56,64].includes(Number(c.data?.provider_credits))||Number(c.data?.actual_micro_usd)!==Number(c.data?.provider_credits)*5000||Number(k.data?.reported_credits)!==Number(c.data?.provider_credits)||k.data?.task_id!==a.data.task_id||k.data?.state!=="finished_review")throw Error("delivery_unverified");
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

 return {id,url:u.href,expiresIn:60 as const,mode,sha256:a.sha256,byteLength:a.byte_length};
}
