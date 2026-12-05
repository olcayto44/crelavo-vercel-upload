import "server-only";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {assertFfmpegAvailable} from "@/lib/ffmpeg-runtime";
import {verifyBusinessVideoQuality} from "@/lib/business-video-quality";

export const BUSINESS_PRIVATE_BUCKET="business-creative-private";
export const BUSINESS_PRIVATE_MAX_BYTES=50*1024*1024;
const TEST_URL="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// For a trusted test worker only, not an upload endpoint or provider dispatch.
// This records byte persistence evidence only, never verifies commercial settlement or delivery.
export async function persistBusinessVideoArtifact(input:{owner:string;jobId:string;providerTaskId:string;bytes:Buffer}){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!==TEST_URL||process.env.CRELAVO_BUSINESS_PRIVATE_STORAGE_TEST_ENABLED!=="1")throw Error("business_private_storage_disabled");
 if(!uuid.test(input.owner)||!uuid.test(input.jobId)||!(/^[A-Za-z0-9_-]{1,200}$/).test(input.providerTaskId)||!Buffer.isBuffer(input.bytes)||input.bytes.length>BUSINESS_PRIVATE_MAX_BYTES)throw Error("business_artifact_identity_invalid");
 const db=supabaseAdmin();
 const j=await db.from("business_creative_video_jobs").select("id,duration,aspect,state").eq("id",input.jobId).eq("user_id",input.owner).maybeSingle();
 if(j.error||!j.data||j.data.state!=="reconciliation_required")throw Error("business_artifact_job_unverified");
 const a=await db.from("business_creative_video_attempts").select("provider_task_id,state").eq("job_id",input.jobId).maybeSingle();
 if(a.error||!a.data||a.data.state!=="terminal_review"||a.data.provider_task_id!==input.providerTaskId)throw Error("business_artifact_task_unverified");
 const bucket=await db.storage.getBucket(BUSINESS_PRIVATE_BUCKET);
 const b=bucket.data;
 if(bucket.error||!b||b.public!==false||Number(b.file_size_limit)!==BUSINESS_PRIVATE_MAX_BYTES||!Array.isArray(b.allowed_mime_types)||b.allowed_mime_types.length!==1||b.allowed_mime_types[0]!=="video/mp4")throw Error("business_private_bucket_unverified");
 const aspect=j.data.aspect;if(aspect!=="16:9"&&aspect!=="9:16"&&aspect!=="1:1")throw Error("business_artifact_format_unverified");
 const proof=await verifyBusinessVideoQuality(input.bytes,assertFfmpegAvailable(),{owner:input.owner,jobId:input.jobId,duration:j.data.duration,aspect});
 const store=db.storage.from(BUSINESS_PRIVATE_BUCKET);
 // Never overwrite. Even on an ambiguous upload response, verify only the exact object.
 await store.upload(proof.object,new Uint8Array(input.bytes),{contentType:"video/mp4",upsert:false,cacheControl:"0"});
 const stored=await store.download(proof.object);
 if(stored.error||!stored.data||stored.data.size!==proof.byteLength||stored.data.size>BUSINESS_PRIVATE_MAX_BYTES||stored.data.type.split(";")[0].trim()!=="video/mp4")throw Error("business_private_readback_unverified");
 const actual=Buffer.from(await stored.data.arrayBuffer());
 if(createHash("sha256").update(actual).digest("hex")!==proof.sha256)throw Error("business_private_hash_mismatch");
 const manifest=await db.rpc("business_record_video_artifact",{p_user:input.owner,p_job:input.jobId,p_task:input.providerTaskId,p_sha:proof.sha256,p_bytes:proof.byteLength,p_width:proof.width,p_height:proof.height,p_video:proof.videoSeconds,p_audio:proof.audioSeconds});
 if(manifest.error||manifest.data!==proof.object)throw Error("business_private_manifest_unverified");
 return {...proof,artifactRecorded:true as const,bucket:BUSINESS_PRIVATE_BUCKET,providerTaskId:input.providerTaskId,privateStorageVerified:true as const,deliveryVerified:false as const,settlementVerified:false as const};
}
