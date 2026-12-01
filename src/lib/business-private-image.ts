import "server-only";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {verifyBusinessImageArtifact,businessImageDimensions,BUSINESS_IMAGE_MAX_BYTES,type BusinessImageAspect} from "@/lib/business-image-artifact";
export const BUSINESS_IMAGE_PRIVATE_BUCKET="business-creative-images-private";
const TEST_URL="https://bwzxdxqgrgbsvndinmrv.supabase.co";
// Trusted worker only. Provider receipt and approved request must have been verified before entry.
export async function persistBusinessImageArtifact(input:{owner:string;jobId:string;providerRequestId:string;providerSha256:string;bytes:Buffer}){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!==TEST_URL||process.env.CRELAVO_BUSINESS_PRIVATE_STORAGE_TEST_ENABLED!=="1")throw Error("business_private_storage_disabled");
 if(!/^[A-Za-z0-9_-]{8,160}$/.test(input.providerRequestId))throw Error("image_receipt_invalid");
 const db=supabaseAdmin();
 const j=await db.from("business_creative_image_jobs").select("id,state").eq("id",input.jobId).eq("user_id",input.owner).maybeSingle();
 if(j.error||!j.data||j.data.state!=="reconciliation_required")throw Error("image_artifact_job_unverified");
 const a=await db.from("business_creative_image_attempts").select("aspect,state,provider_request_id").eq("job_id",input.jobId).maybeSingle();
 if(a.error||!a.data||a.data.state!=="artifact_review"||a.data.provider_request_id!==input.providerRequestId||!Object.hasOwn(businessImageDimensions,a.data.aspect))throw Error("image_artifact_receipt_unverified");
 const proof=await verifyBusinessImageArtifact(input.bytes,{owner:input.owner,jobId:input.jobId,aspect:a.data.aspect as BusinessImageAspect,providerSha256:input.providerSha256});
 const bucket=await db.storage.getBucket(BUSINESS_IMAGE_PRIVATE_BUCKET),b=bucket.data;
 if(bucket.error||!b||b.public!==false||Number(b.file_size_limit)!==BUSINESS_IMAGE_MAX_BYTES||!Array.isArray(b.allowed_mime_types)||b.allowed_mime_types.length!==1||b.allowed_mime_types[0]!=="image/png")throw Error("image_private_bucket_unverified");
 const store=db.storage.from(BUSINESS_IMAGE_PRIVATE_BUCKET);
 await store.upload(proof.object,new Uint8Array(input.bytes),{contentType:"image/png",upsert:false,cacheControl:"0"});
 const result=await store.download(proof.object);
 if(result.error||!result.data||result.data.size!==proof.byteLength||result.data.size>BUSINESS_IMAGE_MAX_BYTES||result.data.type.split(";")[0].trim()!=="image/png")throw Error("image_private_readback_unverified");
 if(createHash("sha256").update(Buffer.from(await result.data.arrayBuffer())).digest("hex")!==proof.sha256)throw Error("image_private_hash_mismatch");
 const manifest=await db.rpc("business_record_image_artifact",{p_user:input.owner,p_job:input.jobId,p_receipt:input.providerRequestId,p_sha:proof.sha256,p_bytes:proof.byteLength,p_width:proof.width,p_height:proof.height});
 if(manifest.error||manifest.data!==proof.object)throw Error("image_private_manifest_unverified");
 return {...proof,artifactRecorded:true as const,privateStorageVerified:true as const,bucket:BUSINESS_IMAGE_PRIVATE_BUCKET,settlementVerified:false as const,deliveryVerified:false as const};
}
