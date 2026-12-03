import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse,rejectSuspiciousText} from "@/lib/security";
import {validateProductionSafety} from "@/lib/content-safety";
import {stageTariff} from "@/lib/studio-agent/stage-environment";
import {prepareLibraryImageStage,publicLibraryImageQuote} from "@/lib/studio-image-library-stage-plan";
import {z} from "zod";
export const runtime="nodejs";export const dynamic="force-dynamic";
const id=z.string().uuid(),schema=z.strictObject({draft:z.strictObject({jobId:id,category:z.enum(["image","brand_kit","visual_clone","virtual_model_studio"]),title:z.string().trim().min(1).max(160),brief:z.string().trim().min(3).max(1000),aspect:z.enum(["1:1","16:9","4:3","3:2","2:3","3:4","9:16","21:9"]),count:z.number().int().min(1).max(4),autoResume:z.literal(false)}),reference:z.strictObject({itemId:id,version:z.number().int().positive(),mediaId:id}),operation:z.enum(["character_reference","product_reference","remove_background","replace_background","replace_object","upscale"]).default("character_reference"),search:z.string().trim().min(1).max(160).optional(),prepareQueue:z.literal(true).optional(),approval:z.strictObject({confirmed:z.literal(true),quoteHash:z.string().regex(/^[a-f0-9]{64}$/),credits:z.number().int().positive(),maximumProviderMicroUSD:z.number().int().positive()}).optional()});
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_IMAGE_LIBRARY_QUOTE_TEST_ENABLED!=="1")return reply({ok:false,code:"library_quote_disabled"},503);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),u=auth.data.user;
 if(auth.error||!u?.id||!(u.email_confirmed_at||u.confirmed_at)||u.id!==process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID)return reply({ok:false,code:"test_account_required"},403);
 const rate=rateLimit({key:"library-image-approval-list:"+u.id,limit:30,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const rows=await db.from("studio_image_reference_approvals").select("job_id,category,operation,state,approved_credits,maximum_provider_micro_usd,created_at").eq("user_id",u.id).order("created_at",{ascending:false}).limit(30);
 if(rows.error)return reply({ok:false,code:"approval_unavailable"},503);
 const jobId=new URL(req.url).searchParams.get("jobId");
 if(jobId!==null){
  if(!id.safeParse(jobId).success)return reply({ok:false,code:"invalid_job"},400);
  const held=await db.from("studio_image_reference_approvals").select("quote_hash").eq("job_id",jobId).eq("user_id",u.id).maybeSingle();
  if(held.error||!held.data)return reply({ok:false,code:"approval_unavailable"},404);
  const review=await db.rpc("studio_image_reference_release_check",{p_user:u.id,p_job:jobId,p_quote:held.data.quote_hash});
  if(review.error)return reply({ok:false,code:"release_review_unavailable"},503);
  return reply({ok:true,review:review.data,dispatchEnabled:false,charged:false});
 }
 return reply({ok:true,approvals:rows.data||[],dispatchEnabled:false,charged:false});
 }catch{return reply({ok:false,code:"approval_unavailable"},503);}
}
export async function POST(req:Request){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_IMAGE_LIBRARY_QUOTE_TEST_ENABLED!=="1")return reply({ok:false,code:"library_quote_disabled"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),u=auth.data.user;
  if(auth.error||!u?.id||!(u.email_confirmed_at||u.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  if(u.id!==process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID)return reply({ok:false,code:"test_account_required"},403);
  const rate=rateLimit({key:"library-image-quote:"+u.id,limit:6,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);
  const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>8192)return reply({ok:false,code:"invalid_input"},413);chunks.push(part.value);}}finally{await reader.cancel().catch(()=>{});}
  let parsed;try{parsed=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));}catch{return reply({ok:false,code:"invalid_input"},400);}
  if(!parsed.success)return reply({ok:false,code:"invalid_input"},400);
  const v=parsed.data,tariff=stageTariff();
  if(!tariff)return reply({ok:false,code:"draft_tariff_required"},503);
  if(!validateProductionSafety([v.draft.title,v.draft.brief]).ok||!rejectSuspiciousText([v.draft.title,v.draft.brief]).ok)return reply({ok:false,code:"invalid_brief"},400);
  const owner=u.id;
  const plan=await prepareLibraryImageStage({owner,draft:v.draft,reference:v.reference,operation:v.operation,search:v.search,provider:v.operation==="character_reference"?"minimax":"stability"},tariff,async(uid,ref)=>{
   const item=await db.from("studio_library_items").select("*").eq("id",ref.itemId).eq("user_id",uid).single();
   const link=await db.from("studio_library_media_links").select("*").eq("item_id",ref.itemId).eq("user_id",uid).eq("version",ref.version).eq("media_id",ref.mediaId).single();
   const asset=await db.from("model_media_assets").select("*").eq("id",ref.mediaId).eq("user_id",uid).single();
   const permission=await db.from("studio_library_permissions").select("*").eq("media_id",ref.mediaId).eq("user_id",uid).single();
   if(item.error||link.error||asset.error||permission.error)throw Error("reference_unavailable");
   return {item:item.data,link:link.data,asset:asset.data,permission:permission.data};
  },async(uid,key)=>{
   if(uid!==owner||!key.startsWith(uid+"/"))throw Error("reference_scope");
   const bucket=await db.storage.getBucket("model-original-quarantine");if(bucket.error||bucket.data?.public!==false)throw Error("private_bucket_required");
   const result=await db.storage.from("model-original-quarantine").download(key);
   if(result.error||!result.data||result.data.size>25000000)throw Error("reference_unavailable");
   return Buffer.from(await result.data.arrayBuffer());
  });
  const latest=await db.auth.getUser(token);if(latest.error||latest.data.user?.id!==owner)return reply({ok:false,code:"session_changed"},401);
  if(v.prepareQueue&&!v.approval)return reply({ok:false,code:"approval_required"},400);
  if(!v.approval)return reply({ok:true,quote:publicLibraryImageQuote(plan),draftTariffOnly:true});
  if(v.approval.quoteHash!==plan.quoteHash||v.approval.credits!==plan.credits||v.approval.maximumProviderMicroUSD!==plan.maximumProviderMicroUSD)return reply({ok:false,code:"quote_changed"},409);
  // Approval intent only, deliberately separate from executable stages and the wallet.
  const row={job_id:plan.binding.jobId,user_id:owner,category:plan.binding.category,operation:plan.binding.operation,search_prompt:v.search??null,item_id:plan.binding.itemId,reference_version:plan.binding.version,media_id:plan.binding.mediaId,quote_hash:plan.quoteHash,stage_plan_hash:plan.binding.stagePlanHash,source_sha256:plan.binding.sourceSha256,prepared_sha256:plan.binding.preparedSha256,draft:v.draft,approved_credits:plan.credits,maximum_provider_micro_usd:plan.maximumProviderMicroUSD};
  const existing=()=>db.from("studio_image_reference_approvals").select("job_id,quote_hash,state,approved_credits,maximum_provider_micro_usd").eq("job_id",row.job_id).eq("user_id",owner).maybeSingle();
  const first=await existing();if(first.error)return reply({ok:false,code:"approval_unavailable"},503);
  let receipt=first.data;
  if(!receipt){const saved=await db.from("studio_image_reference_approvals").insert(row).select("job_id,quote_hash,state,approved_credits,maximum_provider_micro_usd").single();
   if(saved.error?.code==="23505"){const again=await existing();if(again.error)return reply({ok:false,code:"approval_unavailable"},503);receipt=again.data;}else if(saved.error)return reply({ok:false,code:"approval_unconfirmed"},503);else receipt=saved.data;}
  if(!receipt||receipt.quote_hash!==row.quote_hash||receipt.approved_credits!==row.approved_credits||receipt.maximum_provider_micro_usd!==row.maximum_provider_micro_usd)return reply({ok:false,code:"approval_conflict"},409);
  if(v.prepareQueue){
   const prepared=await db.rpc("studio_image_reference_prepare_queue",{p_user:owner,p_job:receipt.job_id,p_quote:plan.quoteHash,p_stage_hash:plan.binding.stagePlanHash,p_tariff:plan.stagePlan.tariffVersion,p_steps:plan.stagePlan.steps});
   if(prepared.error)return reply({ok:false,code:"queue_preparation_unconfirmed"},503);
   if(prepared.data?.state!=="prepared_held")return reply({ok:false,code:prepared.data?.state||"queue_preparation_denied"},409);
   return reply({ok:true,queue:prepared.data,jobId:receipt.job_id,dispatchEnabled:false,creditsReserved:false,charged:false});
  }
  return reply({ok:true,approval:{jobId:receipt.job_id,state:receipt.state,quoteHash:receipt.quote_hash},dispatchEnabled:false,creditsReserved:false,charged:false},201);
 }catch{return reply({ok:false,code:"reference_quote_unavailable"},409);}
}
