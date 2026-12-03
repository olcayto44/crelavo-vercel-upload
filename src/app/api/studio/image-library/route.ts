import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse,rejectSuspiciousText} from "@/lib/security";
import {validateProductionSafety} from "@/lib/content-safety";
import {stageTariff,stageEnvironment} from "@/lib/studio-agent/stage-environment";
import {inspectStabilityBalance} from "@/lib/studio-image-masked-transport";
import {MaskedReferenceDraft,buildPreparedMaskDraftQuote} from "@/lib/studio-image-prepared-mask-quote";
import {prepareExactMaskedStabilityForm} from "@/lib/studio-image-full-resolution-stability";
import {verifiedEditorLibraryImage} from "@/lib/studio-image-library-contract";
import {prepareFullResolutionReference} from "@/lib/studio-image-reference-delivery-review";
import {ImageMaskSelection,rasterizeImageMask} from "@/lib/studio-image-mask-raster";
import {createHash,randomUUID} from "node:crypto";
import {z} from "zod";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow","X-Content-Type-Options":"nosniff"};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
const MaskRequest=z.strictObject({item:z.string().uuid(),media:z.string().uuid(),version:z.number().int().positive().max(999999999),strokes:ImageMaskSelection,save:z.strictObject({confirmed:z.literal(true),sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),maskSha256:z.string().regex(/^[a-f0-9]{64}$/)}).optional()});
const MaskQuoteRequest=z.strictObject({item:z.string().uuid(),media:z.string().uuid(),version:z.number().int().positive().max(999999999),preparationId:z.string().uuid(),draft:MaskedReferenceDraft,hold:z.strictObject({confirmed:z.literal(true),quoteHash:z.string().regex(/^[a-f0-9]{64}$/),credits:z.number().int().positive(),maximumProviderMicroUSD:z.number().int().positive()}).optional()});
async function serve(req:Request,maskRequest?:z.infer<typeof MaskRequest>,quoteRequest?:z.infer<typeof MaskQuoteRequest>){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_IMAGE_LIBRARY_TEST_ENABLED!=="1")return reply({ok:false,code:"image_library_disabled"},503);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 const url=new URL(req.url),selected=maskRequest?.item??quoteRequest?.item??url.searchParams.get("item"),media=maskRequest?.media??quoteRequest?.media??url.searchParams.get("media"),version=maskRequest?String(maskRequest.version):quoteRequest?String(quoteRequest.version):url.searchParams.get("version");
 const proofOnly=!!maskRequest||url.searchParams.get("proof")==="1";
 const download=selected!==null||media!==null||version!==null||proofOnly;
 if(download&&(!z.string().uuid().safeParse(selected).success||!z.string().uuid().safeParse(media).success||!version||!/^\d{1,9}$/.test(version)||Number(version)<1))return reply({ok:false,code:"invalid_selection"},400);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.id||!(user.email_confirmed_at||user.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  if(user.id!==process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID)return reply({ok:false,code:"test_account_required"},403);
  const rate=rateLimit({key:"image-editor-library:"+user.id,limit:download?12:24,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
  const owner=user.id;
  if(url.searchParams.get("providerPreflight")==="1"){
   if(req.method!=="GET"||process.env.CRELAVO_STUDIO_IMAGE_MASK_HELD_JOB_TEST_ENABLED!=="1"||process.env.CRELAVO_STUDIO_STABILITY_READ_PREFLIGHT_ENABLED!=="1")return reply({ok:false,code:"provider_preflight_disabled"},503);
   const environment=stageEnvironment();
   if(!environment||environment.scope!=="isolated"||environment.canary!==owner)return reply({ok:false,code:"isolated_provider_context_required"},403);
   const r=rateLimit({key:"masked-stability-balance:"+owner,limit:3,windowMs:60000});if(!r.allowed)return rateLimitResponse(r.resetAt);
   const result=await inspectStabilityBalance(environment.editKey);
   const current=await db.auth.getUser(token);
   if(current.error||current.data.user?.id!==owner)return reply({ok:false,code:"session_changed"},401);
   return reply({ok:true,providerPreflight:result,dispatchEnabled:false,charged:false});
  }
  async function resolve(){
   let query=db.from("studio_library_items").select("id,user_id,kind,name,latest_version,archived_at").eq("user_id",owner).is("archived_at",null).in("kind",["character","environment","object","style"]).order("updated_at",{ascending:false}).limit(40);
   if(download)query=query.eq("id",selected!);
   const items=await query;if(items.error)throw Error("library_read");
   const ids=(items.data||[]).map(i=>i.id);if(!ids.length)return [];
   let lq=db.from("studio_library_media_links").select("item_id,user_id,version,media_id").eq("user_id",owner).in("item_id",ids).order("ordinal",{ascending:true}).limit(800);
   if(download)lq=lq.eq("media_id",media!).eq("version",Number(version));
   const links=await lq;if(links.error)throw Error("link_read");
   const itemMap=new Map((items.data||[]).map(i=>[i.id,i])),current=(links.data||[]).filter(l=>itemMap.get(l.item_id)?.latest_version===l.version);
   const mids=[...new Set(current.map(l=>l.media_id))];if(!mids.length)return [];
   const assets=await db.from("model_media_assets").select("id,user_id,kind,mime,bytes,object_key,state,sha256,duration_ms").eq("user_id",owner).in("id",mids).eq("kind","image").eq("state","verified");
   const permissions=await db.from("studio_library_permissions").select("media_id,user_id,status,identity_kind,face_allowed,reviewed_at,reviewer,review_note").eq("user_id",owner).in("media_id",mids).eq("status","verified");
   if(assets.error||permissions.error)throw Error("asset_read");
   const am=new Map((assets.data||[]).map(a=>[a.id,a])),pm=new Map((permissions.data||[]).map(p=>[p.media_id,p]));
   return current.flatMap(l=>{try{return [verifiedEditorLibraryImage(owner,itemMap.get(l.item_id),l,am.get(l.media_id),pm.get(l.media_id))];}catch{return [];}});
  }
  const rows=await resolve();
  if(!download)return reply({ok:true,items:rows.slice(0,60).map(({objectKey,sha256,...r})=>r),providerTransfer:false});
  if(rows.length!==1)return reply({ok:false,code:"library_reference_unavailable"},404);
  const row=rows[0];
  const heldJobId=url.searchParams.get("heldJobId"),heldJobsList=url.searchParams.get("heldJobs")==="1";
  if(heldJobId!==null||heldJobsList){
   if(req.method!=="GET"||process.env.CRELAVO_STUDIO_IMAGE_MASK_HELD_JOB_TEST_ENABLED!=="1")return reply({ok:false,code:"masked_held_job_disabled"},503);
   if(heldJobId!==null&&!z.string().uuid().safeParse(heldJobId).success)return reply({ok:false,code:"invalid_job"},400);
   const prep=await db.from("studio_image_reference_preparations").select("id").eq("user_id",owner).eq("item_id",row.itemId).eq("reference_version",row.version).eq("media_id",row.mediaId).eq("source_sha256",row.sha256).eq("state","prepared").limit(4);
   if(prep.error)return reply({ok:false,code:"held_jobs_unavailable"},503);
   const ids=(prep.data||[]).map(p=>p.id);
   if(!ids.length)return heldJobId!==null?reply({ok:false,code:"held_job_unavailable"},404):reply({ok:true,jobs:[],dispatchEnabled:false});
   const query=db.from("studio_masked_image_jobs").select("id,category,operation,preparation_id,state,credits,created_at").eq("user_id",owner).in("preparation_id",ids);
   if(heldJobId!==null){
    const job=await query.eq("id",heldJobId).maybeSingle();
    if(job.error||!job.data)return reply({ok:false,code:"held_job_unavailable"},404);
    const status=await db.rpc("studio_masked_image_review_status",{p_user:owner,p_job:heldJobId});
    if(status.error)return reply({ok:false,code:"review_unavailable"},503);
    const session=await db.auth.getUser(token),current=await resolve();
    if(session.error||session.data.user?.id!==owner||current.length!==1||JSON.stringify(current[0])!==JSON.stringify(row))return reply({ok:false,code:"library_permission_changed"},409);
    return reply({ok:true,review:status.data});
   }
   const jobs=await query.order("created_at",{ascending:false}).limit(10),session=await db.auth.getUser(token),current=await resolve();
   if(jobs.error||session.error||session.data.user?.id!==owner||current.length!==1||JSON.stringify(current[0])!==JSON.stringify(row))return reply({ok:false,code:"held_jobs_unavailable"},503);
   return reply({ok:true,jobs:jobs.data||[],dispatchEnabled:false});
  }
  const savedList=url.searchParams.get("saved")==="1",preparationId=quoteRequest?.preparationId??url.searchParams.get("preparationId");
  if(savedList||preparationId!==null){
   if(maskRequest||process.env.CRELAVO_STUDIO_IMAGE_MASK_STORAGE_TEST_ENABLED!=="1")return reply({ok:false,code:"mask_storage_disabled"},503);
   if(preparationId!==null&&!z.string().uuid().safeParse(preparationId).success)return reply({ok:false,code:"invalid_preparation"},400);
   const query=db.from("studio_image_reference_preparations").select("id,state,width,height,selected_pixels,source_bytes,mask_bytes,source_sha256,prepared_sha256,mask_sha256,source_path,mask_path,strokes,created_at").eq("user_id",owner).eq("item_id",row.itemId).eq("reference_version",row.version).eq("media_id",row.mediaId).eq("source_sha256",row.sha256);
   if(preparationId===null){
    const list=await query.order("created_at",{ascending:false}).limit(4);
    if(list.error)return reply({ok:false,code:"preparations_unavailable"},503);
    const current=await resolve(),session=await db.auth.getUser(token);
    if(session.error||session.data.user?.id!==owner||current.length!==1||JSON.stringify(current[0])!==JSON.stringify(row))return reply({ok:false,code:"library_permission_changed"},409);
    return reply({ok:true,preparations:(list.data||[]).map(p=>({id:p.id,state:p.state,width:p.width,height:p.height,selectedPixels:p.selected_pixels,createdAt:p.created_at})),dispatchEnabled:false});
   }
   const found=await query.eq("id",preparationId).eq("state","prepared").maybeSingle(),p=found.data;
   if(found.error||!p)return reply({ok:false,code:"preparation_unavailable"},404);
   if(p.source_path!==owner+"/"+p.id+"/source.png"||p.mask_path!==owner+"/"+p.id+"/mask.png")return reply({ok:false,code:"preparation_integrity"},409);
   const store="studio-image-reference-prepared",bucketCheck=await db.storage.getBucket(store);
   if(bucketCheck.error||bucketCheck.data?.public!==false)return reply({ok:false,code:"private_preparation_bucket_required"},503);
   const verifiedFiles:Buffer[]=[];
   for(const [path,size,hash] of [[p.source_path,p.source_bytes,p.prepared_sha256],[p.mask_path,p.mask_bytes,p.mask_sha256]] as const){
    if(!Number.isSafeInteger(size)||size<16||size>12582912)return reply({ok:false,code:"preparation_integrity"},409);
    const read=await db.storage.from(store).download(path);
    if(read.error||!read.data||read.data.size!==size)return reply({ok:false,code:"preparation_integrity"},409);
    const bytes=Buffer.from(await read.data.arrayBuffer());if(createHash("sha256").update(bytes).digest("hex")!==hash)return reply({ok:false,code:"preparation_integrity"},409);verifiedFiles.push(bytes);
   }
   const strokes=ImageMaskSelection.safeParse(p.strokes);
   if(!strokes.success)return reply({ok:false,code:"saved_strokes_unavailable"},409);
   const raster=await rasterizeImageMask(p.width,p.height,strokes.data);
   if(raster.selectedPixels!==p.selected_pixels||createHash("sha256").update(raster.png).digest("hex")!==p.mask_sha256)return reply({ok:false,code:"preparation_raster_changed"},409);
   const current=await resolve(),session=await db.auth.getUser(token);
   if(session.error||session.data.user?.id!==owner||current.length!==1||JSON.stringify(current[0])!==JSON.stringify(row))return reply({ok:false,code:"library_permission_changed"},409);
   if(quoteRequest){
    if(process.env.CRELAVO_STUDIO_IMAGE_LIBRARY_QUOTE_TEST_ENABLED!=="1")return reply({ok:false,code:"library_quote_disabled"},503);
    if(!validateProductionSafety([quoteRequest.draft.brief]).ok||!rejectSuspiciousText([quoteRequest.draft.brief]).ok)return reply({ok:false,code:"invalid_brief"},400);
    const tariff=stageTariff();if(!tariff)return reply({ok:false,code:"draft_tariff_required"},503);
    const quote=buildPreparedMaskDraftQuote({owner,preparationId:p.id,itemId:row.itemId,version:row.version,mediaId:row.mediaId,sourceSha256:p.source_sha256,preparedSha256:p.prepared_sha256,maskSha256:p.mask_sha256,width:p.width,height:p.height,selectedPixels:p.selected_pixels},quoteRequest.draft,tariff);
    const form=await prepareExactMaskedStabilityForm({operation:quoteRequest.draft.operation,prompt:quoteRequest.draft.brief,sourceSha256:p.prepared_sha256,maskSha256:p.mask_sha256,width:p.width,height:p.height},verifiedFiles[0],verifiedFiles[1]);
    if(form.model!==quote.model)return reply({ok:false,code:"masked_model_mismatch"},409);
    if(quoteRequest.hold){
     if(process.env.CRELAVO_STUDIO_IMAGE_MASK_HELD_JOB_TEST_ENABLED!=="1")return reply({ok:false,code:"masked_held_job_disabled"},503);
     const h=quoteRequest.hold;
     if(h.quoteHash!==quote.quoteHash||h.credits!==quote.credits||h.maximumProviderMicroUSD!==quote.maximumProviderMicroUSD||quote.maximumProviderMicroUSD<form.publishedEstimateMicroUSD)return reply({ok:false,code:"masked_quote_changed_or_underbudget"},409);
     const record={id:randomUUID(),user_id:owner,preparation_id:p.id,category:quote.category,operation:quote.operation,brief:quoteRequest.draft.brief,quote_hash:quote.quoteHash,source_sha256:p.source_sha256,prepared_sha256:p.prepared_sha256,mask_sha256:p.mask_sha256,tariff_version:quote.tariffVersion,credits:quote.credits,maximum_provider_micro_usd:quote.maximumProviderMicroUSD};
     const lookup=()=>db.from("studio_masked_image_jobs").select("id,preparation_id,quote_hash,state,credits,maximum_provider_micro_usd").eq("user_id",owner).eq("quote_hash",quote.quoteHash).maybeSingle();
     const old=await lookup();if(old.error)return reply({ok:false,code:"held_job_unavailable"},503);
     let job=old.data;
     if(!job){
      const inserted=await db.from("studio_masked_image_jobs").insert(record).select("id,preparation_id,quote_hash,state,credits,maximum_provider_micro_usd").single();
      if(inserted.error){const retry=await lookup();if(retry.error||!retry.data)return reply({ok:false,code:"held_job_unconfirmed"},409);job=retry.data;}else job=inserted.data;
     }
     if(!job||job.preparation_id!==p.id||job.quote_hash!==quote.quoteHash||job.state!=="held_review"||job.credits!==quote.credits||job.maximum_provider_micro_usd!==quote.maximumProviderMicroUSD)return reply({ok:false,code:"held_job_conflict"},409);
     return reply({ok:true,job:{id:job.id,state:job.state,quoteHash:job.quote_hash},dispatchEnabled:false,creditsReserved:false,charged:false,actualCostVerified:false});
    }
    return reply({ok:true,quote:{...quote,offlineMultipartPrepared:true,publishedEstimateMicroUSD:form.publishedEstimateMicroUSD,holdAvailable:process.env.CRELAVO_STUDIO_IMAGE_MASK_HELD_JOB_TEST_ENABLED==="1"&&quote.maximumProviderMicroUSD>=form.publishedEstimateMicroUSD,actualCostVerified:false}});
   }
   return reply({ok:true,preparation:{id:p.id,width:p.width,height:p.height,sourceSha256:p.source_sha256,preparedSha256:p.prepared_sha256,maskSha256:p.mask_sha256,selectedPixels:p.selected_pixels,totalPixels:p.width*p.height,strokes:strokes.data},dispatchEnabled:false});
  }
  const bucket=await db.storage.getBucket("model-original-quarantine");
  if(bucket.error||bucket.data?.public!==false)return reply({ok:false,code:"private_bucket_required"},503);
  const blob=await db.storage.from("model-original-quarantine").download(row.objectKey);
  if(blob.error||!blob.data||blob.data.size!==row.bytes)return reply({ok:false,code:"library_bytes_unverified"},409);
  const bytes=Buffer.from(await blob.data.arrayBuffer());
  if(createHash("sha256").update(bytes).digest("hex")!==row.sha256)return reply({ok:false,code:"library_hash_mismatch"},409);
  let preparedBytes:Buffer|undefined,maskBytes:Buffer|undefined;
  let proof:null|{width:number;height:number;hasAlpha:boolean;preparedBytes:number;sourceSha256:string}=null;
  if(proofOnly){try{const p=await prepareFullResolutionReference(bytes,row.sha256);preparedBytes=p.bytes;proof={width:p.proof.width,height:p.proof.height,hasAlpha:p.proof.hasAlpha,preparedBytes:p.bytes.length,sourceSha256:p.proof.sourceSha256};}catch{return reply({ok:false,code:"full_resolution_preparation_unavailable"},409);}}
  let maskProof:null|{width:number;height:number;selectedPixels:number;totalPixels:number;maskSha256:string}=null;
  if(maskRequest&&proof){try{const mask=await rasterizeImageMask(proof.width,proof.height,maskRequest.strokes);maskBytes=mask.png;maskProof={width:proof.width,height:proof.height,selectedPixels:mask.selectedPixels,totalPixels:mask.totalPixels,maskSha256:createHash("sha256").update(mask.png).digest("hex")};}catch{return reply({ok:false,code:"invalid_mask_selection"},400);}}
  const fresh=await resolve(),latest=await db.auth.getUser(token);
  if(latest.error||latest.data.user?.id!==owner||fresh.length!==1||JSON.stringify(fresh[0])!==JSON.stringify(row))return reply({ok:false,code:"library_permission_changed"},409);
  if(maskRequest?.save){
   if(process.env.CRELAVO_STUDIO_IMAGE_MASK_STORAGE_TEST_ENABLED!=="1")return reply({ok:false,code:"mask_storage_disabled"},503);
   if(!proof||!maskProof||!preparedBytes||!maskBytes||maskRequest.save.sourceSha256!==row.sha256||maskRequest.save.maskSha256!==maskProof.maskSha256)return reply({ok:false,code:"mask_proof_changed"},409);
   const store="studio-image-reference-prepared",bucketCheck=await db.storage.getBucket(store);
   if(bucketCheck.error||bucketCheck.data?.public!==false)return reply({ok:false,code:"private_preparation_bucket_required"},503);
   const id=randomUUID(),sourceHash=createHash("sha256").update(preparedBytes).digest("hex"),sourcePath=owner+"/"+id+"/source.png",maskPath=owner+"/"+id+"/mask.png";
   async function existingPreparation(){
    const existing=await db.from("studio_image_reference_preparations").select("id,state,width,height,source_bytes,mask_bytes,source_path,mask_path").eq("user_id",owner).eq("item_id",row.itemId).eq("reference_version",row.version).eq("media_id",row.mediaId).eq("source_sha256",row.sha256).eq("prepared_sha256",sourceHash).eq("mask_sha256",maskProof!.maskSha256).maybeSingle();
    if(existing.error)throw Error("preparation_lookup_unconfirmed");
    const old=existing.data;if(!old)return null;
    if(old.state!=="prepared")return reply({ok:false,code:"existing_preparation_review_required",preparationId:old.id},409);
    if(old.source_path!==owner+"/"+old.id+"/source.png"||old.mask_path!==owner+"/"+old.id+"/mask.png"||old.width!==proof!.width||old.height!==proof!.height)return reply({ok:false,code:"preparation_integrity"},409);
    for(const [path,size,hash] of [[old.source_path,old.source_bytes,sourceHash],[old.mask_path,old.mask_bytes,maskProof!.maskSha256]] as const){
     const read=await db.storage.from(store).download(path);
     if(read.error||!read.data||read.data.size!==size||createHash("sha256").update(Buffer.from(await read.data.arrayBuffer())).digest("hex")!==hash)return reply({ok:false,code:"preparation_integrity"},409);
    }
    const current=await resolve(),session=await db.auth.getUser(token);
    if(session.error||session.data.user?.id!==owner||current.length!==1||JSON.stringify(current[0])!==JSON.stringify(row))return reply({ok:false,code:"library_permission_changed"},409);
    return reply({ok:true,preparation:{id:old.id,state:"prepared",width:old.width,height:old.height},idempotent:true,dispatchEnabled:false,providerCompatible:false});
   }
   const previous=await existingPreparation();if(previous)return previous;
   const reserved=await db.from("studio_image_reference_preparations").insert({id,user_id:owner,item_id:row.itemId,reference_version:row.version,media_id:row.mediaId,source_sha256:row.sha256,prepared_sha256:sourceHash,mask_sha256:maskProof.maskSha256,width:proof.width,height:proof.height,has_alpha:proof.hasAlpha,selected_pixels:maskProof.selectedPixels,source_bytes:preparedBytes.length,mask_bytes:maskBytes.length,strokes:maskRequest.strokes}).select("id").single();
   if(reserved.error||reserved.data?.id!==id){const repeated=await existingPreparation();if(repeated)return repeated;return reply({ok:false,code:"preparation_quota_or_permission_denied"},409);}
   try{
    for(const [path,data] of [[sourcePath,preparedBytes],[maskPath,maskBytes]] as const){
     const saved=await db.storage.from(store).upload(path,data,{contentType:"image/png",upsert:false,cacheControl:"0"});
     if(saved.error)throw Error("upload_unconfirmed");
     const check=await db.storage.from(store).download(path);
     if(check.error||!check.data||check.data.size!==data.length||createHash("sha256").update(Buffer.from(await check.data.arrayBuffer())).digest("hex")!==createHash("sha256").update(data).digest("hex"))throw Error("readback_unconfirmed");
    }
    const again=await resolve(),session=await db.auth.getUser(token);
    if(session.error||session.data.user?.id!==owner||again.length!==1||JSON.stringify(again[0])!==JSON.stringify(row))throw Error("permission_changed");
    const finished=await db.rpc("studio_image_reference_preparation_finish",{p_user:owner,p_id:id,p_source_hash:sourceHash,p_mask_hash:maskProof.maskSha256});
    if(finished.error||finished.data!==true)throw Error("finish_unconfirmed");
    return reply({ok:true,preparation:{id,state:"prepared",width:proof.width,height:proof.height},dispatchEnabled:false,providerCompatible:false});
   }catch{
    // Ambiguous writes remain quota-accounted; never delete an object after an uncertain finalize.
    await db.from("studio_image_reference_preparations").update({state:"review_required"}).eq("id",id).eq("user_id",owner).eq("state","uploading");
    return reply({ok:false,code:"preparation_review_required",preparationId:id},409);
   }
  }
  if(proofOnly)return reply({ok:true,proof,...(maskProof?{maskProof}:{}),providerCompatible:false,dispatchEnabled:false});
  if(url.searchParams.get("delivery")==="1"){
   if(req.method!=="GET")return reply({ok:false,code:"invalid_delivery_method"},400);
   const signed=await db.storage.from("model-original-quarantine").createSignedUrl(row.objectKey,60);
   if(signed.error||!signed.data?.signedUrl)return reply({ok:false,code:"private_delivery_unavailable"},503);
   const link=new URL(signed.data.signedUrl);
   if(link.origin!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||link.pathname!=="/storage/v1/object/sign/model-original-quarantine/"+row.objectKey||!link.searchParams.get("token"))return reply({ok:false,code:"private_delivery_scope"},503);
   const current=await resolve(),session=await db.auth.getUser(token);
   if(session.error||session.data.user?.id!==owner||current.length!==1||JSON.stringify(current[0])!==JSON.stringify(row))return reply({ok:false,code:"library_permission_changed"},409);
   return reply({ok:true,delivery:{url:link.href,mediaId:row.mediaId,bytes:row.bytes,mime:row.mime,sha256:row.sha256,expiresIn:60},dispatchEnabled:false});
  }
  if(bytes.length>4000000)return reply({ok:false,code:"signed_delivery_required"},413);
  return new Response(bytes,{headers:{...headers,"Content-Type":row.mime,"Content-Length":String(bytes.length),"Content-Disposition":"attachment; filename=library-image."+({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[row.mime])}});
 }catch{return reply({ok:false,code:"library_unavailable"},503);}
}

export async function GET(req:Request){return serve(req);}
export async function POST(req:Request){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_IMAGE_LIBRARY_TEST_ENABLED!=="1")return reply({ok:false,code:"image_library_disabled"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 if(!bearerTokenFromRequest(req))return reply({ok:false,code:"sign_in"},401);
 const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_mask"},400);
 let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>65536)return reply({ok:false,code:"mask_body_limit"},413);chunks.push(part.value);}const body=JSON.parse(Buffer.concat(chunks).toString("utf8")),quote=MaskQuoteRequest.safeParse(body);if(quote.success)return await serve(req,undefined,quote.data);const parsed=MaskRequest.safeParse(body);if(!parsed.success)return reply({ok:false,code:"invalid_mask"},400);return await serve(req,parsed.data);}catch{return reply({ok:false,code:"invalid_mask"},400);}finally{await reader.cancel().catch(()=>{});}
}
