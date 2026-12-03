import "server-only";
import {createHash,randomUUID} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {MODEL_MEDIA_BUCKET,modelAssetKey} from "@/lib/model-media-contract";
import {studioReferenceTransferPlan,studioReferenceTransferOrigin,studioReferenceTransferBucket,studioReferenceTransferTTL,studioReferenceObjectPath,buildStudioReferenceTransferPayload} from "./studio-video-reference-transfer";
// Trusted test worker only. No API route, paid generation or browser response.
// Caller must delete the temporary copies after provider ingestion/terminal review.
export async function stageStudioReferenceTransfer(raw:unknown){
 const p=studioReferenceTransferPlan(raw);
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!==studioReferenceTransferOrigin||process.env.CRELAVO_STUDIO_VIDEO_REFERENCE_TEST_ENABLED!=="1"||process.env.CRELAVO_STUDIO_VIDEO_REFERENCE_TRANSFER_APPROVED!=="1"||process.env.CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID!==p.owner||process.env.STUDIO_VIDEO_TEST_RESERVATION_ID!==p.reservationId||process.env.STUDIO_VIDEO_TEST_REFERENCE_PLAN_HASH!==p.planHash)throw Error("reference_transfer_disabled");
 const db=supabaseAdmin();
 const reservation=await db.from("studio_video_test_reservations").select("quote_hash,prompt,duration,aspect,state,estimated_micro_usd").eq("id",p.reservationId).eq("user_id",p.owner).maybeSingle();
 const r=reservation.data;
 if(reservation.error||!r||r.state!=="reserved"||r.quote_hash!==p.quoteHash||r.prompt!==p.prompt||r.duration!==p.duration||r.aspect!==p.aspect||r.estimated_micro_usd!==p.estimatedMicroUSD)throw Error("reference_reservation_unverified");
 const attempt=await db.from("studio_video_test_attempts").select("reservation_id").eq("reservation_id",p.reservationId).eq("user_id",p.owner).maybeSingle();
 if(attempt.error||attempt.data)throw Error("reference_attempt_already_claimed");
 const binding=await db.from("studio_video_reference_bindings").select("plan_hash,quote_hash,request_hash,refs,staged_until,cleanup_started_at,stage_token").eq("reservation_id",p.reservationId).eq("user_id",p.owner).maybeSingle();
 const requestHash=createHash("sha256").update(JSON.stringify({version:"studio-video-reference-request-v1",planHash:p.planHash})).digest("hex");
 if(binding.error||!binding.data||binding.data.plan_hash!==p.planHash||binding.data.quote_hash!==p.quoteHash||binding.data.request_hash!==requestHash||binding.data.staged_until||binding.data.cleanup_started_at||binding.data.stage_token)throw Error("reference_binding_unverified");
 const [original,temporary]=await Promise.all([db.storage.getBucket(MODEL_MEDIA_BUCKET),db.storage.getBucket(studioReferenceTransferBucket)]);
 if(original.error||original.data?.public!==false||temporary.error||temporary.data?.public!==false||Number(temporary.data.file_size_limit)!==50000000)throw Error("reference_bucket_unverified");
 const allowed=["image/jpeg","image/png","image/webp","video/mp4","video/quicktime","audio/mpeg","audio/wav"].sort();
 const types=temporary.data?.allowed_mime_types;
 if(!Array.isArray(types)||JSON.stringify([...types].sort())!==JSON.stringify(allowed))throw Error("reference_bucket_mime_policy_changed");
 const source=db.storage.from(MODEL_MEDIA_BUCKET),target=db.storage.from(studioReferenceTransferBucket),paths:string[]=[];
 async function rights(ref:typeof p.references[number]){
  const result=await db.rpc("studio_video_resolve_reference",{p_user:p.owner,p_item:ref.itemId,p_version:ref.version,p_media:ref.mediaId});
  const a=result.data?.[0];
  if(result.error||!Array.isArray(result.data)||result.data.length!==1||a.item_id!==ref.itemId||a.version!==ref.version||a.role!==ref.role||a.media_id!==ref.mediaId||a.kind!==ref.kind||a.mime!==ref.mime||a.bytes!==ref.bytes||a.sha256!==ref.sha256||a.duration_ms!==ref.durationMs||a.object_key!==modelAssetKey(p.owner,ref.mediaId))throw Error("reference_rights_changed");
  return a.object_key as string;
 }
 async function verify(store:typeof source,path:string,ref:typeof p.references[number]){
  const file=await store.download(path);
  if(file.error||!file.data||file.data.size!==ref.bytes||file.data.type.split(";")[0].trim()!==ref.mime)throw Error("reference_bytes_unverified");
  const bytes=Buffer.from(await file.data.arrayBuffer());if(createHash("sha256").update(bytes).digest("hex")!==ref.sha256)throw Error("reference_sha_unverified");return bytes;
 }
 const stageToken=randomUUID();
 const started=await db.rpc("studio_video_reference_begin_stage",{p_user:p.owner,p_id:p.reservationId,p_plan:p.planHash,p_token:stageToken});
 if(started.error||started.data!==true)throw Error("reference_stage_not_claimed");
 try{
  for(const ref of p.references){
   const bytes=await verify(source,await rights(ref),ref),path=studioReferenceObjectPath(p,ref);
   const upload=await target.upload(path,new Uint8Array(bytes),{contentType:ref.mime,cacheControl:"0",upsert:false});
   if(upload.error)throw Error("reference_copy_unconfirmed");
   paths.push(path);await verify(target,path,ref);await rights(ref);
  }
  const urls:string[]=[];
  const expiresAt=new Date(Date.now()+studioReferenceTransferTTL*1000);
  for(const [i,path] of paths.entries()){
   await rights(p.references[i]);
   const signed=await target.createSignedUrl(path,studioReferenceTransferTTL);
   if(signed.error||!signed.data?.signedUrl)throw Error("reference_signature_unconfirmed");
   urls.push(signed.data.signedUrl);
  }
  for(const ref of p.references)await rights(ref);
  const after=await db.from("studio_video_test_reservations").select("quote_hash,state").eq("id",p.reservationId).eq("user_id",p.owner).maybeSingle();
  if(after.error||after.data?.quote_hash!==p.quoteHash||after.data.state!=="reserved")throw Error("reference_reservation_changed");
  const payload=buildStudioReferenceTransferPayload(p,urls);
  const marked=await db.rpc("studio_video_reference_mark_staged",{p_user:p.owner,p_id:p.reservationId,p_plan:p.planHash,p_token:stageToken,p_until:expiresAt.toISOString()});
  if(marked.error||marked.data!==true)throw Error("reference_stage_unconfirmed");
  return {payload,urls,paths,requestHash,expiresAt:expiresAt.toISOString(),dispatchEnabled:false as const};
 }catch{
  // Ambiguous uploads or commit responses require review; never delete or retry while a claim may exist.
  throw Error("reference_stage_review_required");
 }
}

// Operator-only cleanup; never deletes original library objects, never submits.
export async function cleanupStudioReferenceTransfer(raw:unknown){
 const p=studioReferenceTransferPlan(raw);
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!==studioReferenceTransferOrigin||process.env.CRELAVO_STUDIO_VIDEO_REFERENCE_CLEANUP_APPROVED!=="1"||process.env.CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID!==p.owner||process.env.STUDIO_VIDEO_TEST_RESERVATION_ID!==p.reservationId||process.env.STUDIO_VIDEO_TEST_REFERENCE_PLAN_HASH!==p.planHash)throw Error("reference_cleanup_disabled");
 const db=supabaseAdmin();
 const bucket=await db.storage.getBucket(studioReferenceTransferBucket);
 if(bucket.error||bucket.data?.public!==false)throw Error("reference_bucket_unverified");
 const begin=await db.rpc("studio_video_reference_begin_cleanup",{p_user:p.owner,p_id:p.reservationId,p_plan:p.planHash});
 if(begin.error)throw Error("reference_cleanup_not_approved");
 if(begin.data===false)return {alreadyCleaned:true};
 if(begin.data!==true)throw Error("reference_cleanup_unconfirmed");
 const target=db.storage.from(studioReferenceTransferBucket),paths=p.references.map(r=>studioReferenceObjectPath(p,r));
 const removed=await target.remove(paths);
 if(removed.error)throw Error("reference_cleanup_unconfirmed");
 // A storage listing failure is not proof of deletion.
 for(const path of paths){
  const index=path.lastIndexOf("/"),name=path.slice(index+1);
  const listed=await target.list(path.slice(0,index),{limit:100,search:name});
  if(listed.error||!Array.isArray(listed.data)||listed.data.some(x=>x.name===name))throw Error("reference_cleanup_unconfirmed");
 }
 const finish=await db.rpc("studio_video_reference_finish_cleanup",{p_user:p.owner,p_id:p.reservationId,p_plan:p.planHash});
 if(finish.error||finish.data!==true)throw Error("reference_cleanup_record_unconfirmed");
 return {cleaned:true};
}
