// Isolated worker-only immutable transfer and verified result staging. No charge or provider request here.
import {upscaleProductionWorkerScope} from "../src/lib/studio-video-edit-worker-config.ts";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
const isolated="https://bwzxdxqgrgbsvndinmrv.supabase.co",production="https://yahegfagwxvixjnybkaw.supabase.co";
const guard=()=>{const e=process.env;if(e.SUPABASE_URL===isolated&&e.STUDIO_VIDEO_EDIT_ISOLATED_MEDIA==="1"&&e.VERCEL_ENV!=="production")return isolated;
 if(upscaleProductionWorkerScope(e)&&e.CRELAVO_UPSCALE_WORKER_RELEASE==="1"&&e.CRELAVO_UPSCALE_MEDIA_ENABLED==="1")return production;
 throw Error("EDIT_MEDIA_DISABLED");};

const checked=(r,label)=>{if(r.error||!r.data)throw Error(label);return r.data;};
async function privateBucket(db,bucket){const b=checked(await db.storage.getBucket(bucket),"PRIVATE_BUCKET_REQUIRED");if(b.public!==false)throw Error("PRIVATE_BUCKET_REQUIRED");}
async function reservation(db,owner,id){
 return checked(await db.from("studio_video_edit_reservations").select("id,user_id,project_id,asset_id,source_sha256,operation,target,state").eq("id",id).eq("user_id",owner).eq("state","reserved").single(),"RESERVATION_REQUIRED");
}
async function immutableUpload(db,bucket,path,bytes,sha,opts){
 await privateBucket(db,bucket);
 const result=await db.storage.from(bucket).upload(path,bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"});
 // An interrupted upload may already have committed. Never overwrite; accept only identical readback.
 const blob=checked(await db.storage.from(bucket).download(path),result.error?"IMMUTABLE_UPLOAD_FAILED":"READBACK_REQUIRED");
 if(blob.size!==bytes.length)throw Error("READBACK_SIZE_MISMATCH");
 const proof=await verifyVideoEditSource(Buffer.from(await blob.arrayBuffer()),opts);
 if(proof.sha256!==sha)throw Error("READBACK_HASH_MISMATCH");
 return proof;
}
export async function stageVideoEditSource(db,owner,id,opts={}){
 const origin=guard();const r=await reservation(db,owner,id);
 if(origin===production?r.operation!=="upscale":!["enhance","upscale"].includes(r.operation))throw Error("OPERATION_NOT_RELEASED");
 const row=checked(await db.from("studio_assets").select("object_path,byte_size,content_type").eq("id",r.asset_id).eq("user_id",owner).eq("project_id",r.project_id).eq("bucket_id","studio-private").eq("kind","video").single(),"SOURCE_REQUIRED");
 if(row.content_type!=="video/mp4"||!row.object_path.startsWith(owner+"/"+r.project_id+"/")||Number(row.byte_size)>50000000)throw Error("SOURCE_SCOPE");
 await privateBucket(db,"studio-private");
 const blob=checked(await db.storage.from("studio-private").download(row.object_path),"SOURCE_DOWNLOAD");
 if(blob.size!==Number(row.byte_size))throw Error("SOURCE_SIZE_MISMATCH");
 const bytes=Buffer.from(await blob.arrayBuffer()),proof=await verifyVideoEditSource(bytes,opts);
 if(proof.sha256!==r.source_sha256)throw Error("SOURCE_HASH_CHANGED");
 const path=owner+"/"+r.project_id+"/"+id+"/"+proof.sha256+".mp4",bucket="studio-video-edit-transfer";
 await immutableUpload(db,bucket,path,bytes,proof.sha256,opts);
 const signed=checked(await db.storage.from(bucket).createSignedUrl(path,1800),"TRANSFER_SIGNING_FAILED");
 const u=new URL(signed.signedUrl);
 if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+path)throw Error("SIGNED_TRANSFER_SCOPE");
 return {sourceUrl:signed.signedUrl,sourceSha:proof.sha256};
}
export async function stageVideoEditResult(db,owner,id,taskId,bytes,opts={}){
 const origin=guard();const r=await reservation(db,owner,id);
 if(origin===production?r.operation!=="upscale":!["enhance","upscale"].includes(r.operation))throw Error("OPERATION_NOT_RELEASED");
 checked(await db.from("studio_video_edit_attempts").select("reservation_id").eq("reservation_id",id).eq("provider_task_id",taskId).eq("state","completed_review").single(),"ORIGINAL_TASK_REQUIRED");
 const source=checked(await db.from("studio_video_edit_proofs").select("width,height,duration_ms").eq("asset_id",r.asset_id).eq("user_id",owner).eq("project_id",r.project_id).eq("sha256",r.source_sha256).single(),"SOURCE_PROOF_REQUIRED");
 const transferPath=owner+"/"+r.project_id+"/"+id+"/"+r.source_sha256+".mp4";
 await privateBucket(db,"studio-video-edit-transfer");
 const original=checked(await db.storage.from("studio-video-edit-transfer").download(transferPath),"IMMUTABLE_SOURCE_REQUIRED");
 if(original.size<32||original.size>50000000)throw Error("SOURCE_SIZE_LIMIT");
 const originalProof=await verifyVideoEditSource(Buffer.from(await original.arrayBuffer()),{...opts,includeMediaDetails:true});
 if(originalProof.sha256!==r.source_sha256)throw Error("SOURCE_HASH_CHANGED");
 const proof=await verifyVideoEditSource(bytes,{...opts,expectedFps:30,requireAudio:originalProof.hasAudio}),edge={"1080p":1080,"2k":1440,"4k":2160}[r.target];
 if(!edge||Math.abs(Math.min(proof.width,proof.height)-edge)>2||Math.abs(proof.width/proof.height-source.width/source.height)>.05||Math.abs(proof.duration_ms-source.duration_ms)>500)throw Error("OUTPUT_QUALITY_REVIEW");
 const path=owner+"/"+r.project_id+"/"+id+".mp4";
 await immutableUpload(db,"studio-video-edit-results",path,bytes,proof.sha256,opts);
 const row={reservation_id:id,task_id:taskId,object_path:path,...proof};
 const inserted=await db.from("studio_video_edit_artifacts").insert(row).select("reservation_id").single();
 if(inserted.error){
  const existing=checked(await db.from("studio_video_edit_artifacts").select("reservation_id,task_id,object_path,sha256,bytes,width,height,duration_ms,mime,proof_version").eq("reservation_id",id).single(),"ARTIFACT_PROOF_WRITE");
  if(Object.entries(row).some(([key,value])=>String(existing[key])!==String(value)))throw Error("ARTIFACT_PROOF_CONFLICT");
 }
 return {sha256:proof.sha256,bytes:proof.bytes,width:proof.width,height:proof.height,durationMs:proof.duration_ms};
}

// Only the original provider task result may be passed here by the isolated worker.
// Documented Fal CDN hosts; no arbitrary hosts, redirects, provider key forwarding or oversized bodies.
export async function downloadFalVideoEditResult(url,send=fetch){
 guard();
 const u=new URL(url);
 if(u.protocol!=="https:"||!["fal.media","v3.fal.media","v3b.fal.media"].includes(u.hostname)||u.port||u.username||u.password||u.hash||!u.pathname.startsWith("/files/"))throw Error("PROVIDER_OUTPUT_ORIGIN_REVIEW");
 const response=await send(u,{method:"GET",redirect:"error",signal:AbortSignal.timeout(60000),cache:"no-store"});
 if(!response.ok||!response.body||response.headers.get("content-type")?.split(";")[0].trim()!=="video/mp4")throw Error("PROVIDER_OUTPUT_UNAVAILABLE");
 const max=50000000,declared=response.headers.get("content-length");
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)<32||Number(declared)>max))throw Error("PROVIDER_OUTPUT_SIZE_LIMIT");
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>max)throw Error("PROVIDER_OUTPUT_SIZE_LIMIT");chunks.push(Buffer.from(part.value));}}
 finally{await reader.cancel().catch(()=>{});}
 if(size<32||(declared!==null&&Number(declared)!==size))throw Error("PROVIDER_OUTPUT_SIZE_MISMATCH");
 return Buffer.concat(chunks,size);
}
