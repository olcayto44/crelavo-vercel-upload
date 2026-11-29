import {createHash} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {MAX_VIDEO_BYTES} from "../verified-mp4.ts";
export const CENTRAL_VIDEO_BUCKET="central-video-private";
const pathPattern=/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9]{1,2}\/[0-9a-f]{64}\.mp4$/;
function pathCheck(path:string){if(!pathPattern.test(path))throw Error("private_artifact_path_invalid");}
export async function centralVideoPrivateStore(db:SupabaseClient,maximumBytes=MAX_VIDEO_BYTES){
 if(!Number.isSafeInteger(maximumBytes)||maximumBytes<32||maximumBytes>MAX_VIDEO_BYTES)throw Error("private_bucket_limit_invalid");
 let result=await db.storage.getBucket(CENTRAL_VIDEO_BUCKET);
 if(result.error){
  // Only the explicit, isolated canary environment may call this helper.
  const created=await db.storage.createBucket(CENTRAL_VIDEO_BUCKET,{public:false,fileSizeLimit:maximumBytes,allowedMimeTypes:["video/mp4"]});
  if(created.error&&!/already exists/i.test(created.error.message))throw Error("private_bucket_create_failed");
  result=await db.storage.getBucket(CENTRAL_VIDEO_BUCKET);
 }
 if(result.error||!result.data||result.data.public!==false||!Number.isFinite(Number(result.data.file_size_limit))||Number(result.data.file_size_limit)<=0||Number(result.data.file_size_limit)>MAX_VIDEO_BYTES||!Array.isArray(result.data.allowed_mime_types)||result.data.allowed_mime_types.length!==1||result.data.allowed_mime_types[0]!=="video/mp4")throw Error("private_bucket_policy_invalid");
 const limit=Math.min(maximumBytes,Number(result.data.file_size_limit));
 const bucket=db.storage.from(CENTRAL_VIDEO_BUCKET);
 const read=async(path:string)=>{pathCheck(path);const r=await bucket.download(path);if(r.error||!r.data||r.data.size<32||r.data.size>limit)throw Error("private_artifact_unavailable");return Buffer.from(await r.data.arrayBuffer());};
 return {read,put:async(path:string,bytes:Buffer)=>{pathCheck(path);if(bytes.length<32||bytes.length>limit)throw Error("artifact_size");const r=await bucket.upload(path,new Uint8Array(bytes),{upsert:false,contentType:"video/mp4",cacheControl:"0"});if(r.error){const existing=await read(path);if(createHash("sha256").update(existing).digest("hex")!==createHash("sha256").update(bytes).digest("hex"))throw Error("private_artifact_conflict");}},sign:async(path:string,download=false)=>{pathCheck(path);const r=await bucket.createSignedUrl(path,60,download?{download:"crelavo-video.mp4"}:{});if(r.error||!r.data?.signedUrl)throw Error("private_link_unavailable");return r.data.signedUrl;}};
}
