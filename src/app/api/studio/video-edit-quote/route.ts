import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {quoteVerifiedVideoEdit,videoEditRequestSchema} from "@/lib/studio-video-edit-quote";
import {z} from "zod";
import {VIDEO_EDIT_MODELS} from "@/lib/studio-video-edit-provider-plan";
import {rateLimit,rateLimitResponse} from "@/lib/security";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function POST(req:Request){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_TEST_ENABLED!=="1")return reply({ok:false,code:"video_edit_quote_disabled"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
  const db=supabaseAdmin(),{data,error}=await db.auth.getUser(token);
  if(error||!data.user?.id||!(data.user.email_confirmed_at||data.user.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  const owner=data.user.id;
  if(process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID!==owner)return reply({ok:false,code:"test_account_required"},403);
  const limit=rateLimit({key:"studio-video-edit-quote:"+owner,limit:12,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);
  const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>8192){await reader.cancel();return reply({ok:false,code:"invalid_input"},413)}chunks.push(next.value)}}finally{reader.releaseLock()}
  let input;let approval:{requestId:string;planHash:string;approved:true}|undefined;
  try{const raw=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(raw&&typeof raw==="object"&&Object.hasOwn(raw,"approval")){const parsed=z.strictObject({input:videoEditRequestSchema,approval:z.strictObject({requestId:z.string().uuid(),planHash:z.string().regex(/^[a-f0-9]{64}$/),approved:z.literal(true)})}).parse(raw);input=parsed.input;approval=parsed.approval;}else input=videoEditRequestSchema.parse(raw);}catch{return reply({ok:false,code:"invalid_input"},400)}
  const project=await db.from("studio_projects").select("id").eq("id",input.projectId).eq("user_id",owner).in("category",["video_tools","video_clipping"]).maybeSingle();
  if(project.error||!project.data)return reply({ok:false,code:"project_not_found"},404);
  const asset=await db.from("studio_assets").select("id,kind,bucket_id,object_path,content_type,byte_size").eq("id",input.assetId).eq("project_id",input.projectId).eq("user_id",owner).eq("kind","video").eq("bucket_id","studio-private").maybeSingle();
  if(asset.error||!asset.data||asset.data.content_type!=="video/mp4"||!String(asset.data.object_path).startsWith(owner+"/"+input.projectId+"/"))return reply({ok:false,code:"source_not_found"},404);
  const proof=await db.from("studio_video_edit_proofs").select("asset_id,project_id,user_id,sha256,duration_ms,width,height,bytes,mime,proof_version").eq("asset_id",input.assetId).eq("project_id",input.projectId).eq("user_id",owner).maybeSingle();
  if(proof.error||!proof.data||Number(asset.data.byte_size)!==Number(proof.data.bytes))return reply({ok:false,code:"source_verification_required"},409);
  const p=proof.data;
  const selectedTarget=input.operation==="enhance"||input.operation==="upscale"?input.target||"1080p":null;
  const query=db.from("studio_video_edit_tariffs").select("id,version,operation,model,target,micro_usd_per_second,credits_per_second,min_billable_seconds,max_seconds,enabled").eq("operation",input.operation).eq("model",VIDEO_EDIT_MODELS[input.operation]).eq("enabled",true);
  const tariff=await (selectedTarget?query.eq("target",selectedTarget):query.is("target",null)).maybeSingle();
  if(tariff.error)return reply({ok:false,code:"tariff_read_failed"},503);
  const t=tariff.data;
  const wallet=await db.from("credit_balances").select("balance,reserved").eq("user_id",owner).maybeSingle();
  if(wallet.error||!wallet.data)return reply({ok:false,code:"credit_read_failed"},503);
  const available=Number(wallet.data.balance)-Number(wallet.data.reserved);
  const quote=quoteVerifiedVideoEdit(input,{owner:p.user_id,projectId:p.project_id,assetId:p.asset_id,sha256:p.sha256,kind:"video",mime:p.mime,durationMs:p.duration_ms,width:p.width,height:p.height,bytes:Number(p.bytes),verification:"worker_verified",proofVersion:p.proof_version},owner,available,t?{version:t.version,operation:t.operation,model:t.model,target:t.target,microUsdPerSecond:t.micro_usd_per_second,creditsPerSecond:t.credits_per_second,minBillableSeconds:t.min_billable_seconds,maxSeconds:t.max_seconds,enabled:t.enabled}:null);
  if(!approval)return reply({ok:true,...quote});
  if(process.env.CRELAVO_STUDIO_VIDEO_EDIT_RESERVE_TEST_ENABLED!=="1")return reply({ok:false,code:"reservation_disabled"},503);
  if(!quote.quoteAvailable||!t||approval.planHash!==quote.planHash)return reply({ok:false,code:"quote_changed"},409);
  // SQL rechecks the tariff, source and wallet under lock. Never dispatch from approval.
  const result=await db.rpc("studio_video_edit_test_reserve",{p_user:owner,p_id:approval.requestId,p_project:input.projectId,p_asset:input.assetId,p_sha:p.sha256,p_hash:quote.planHash,p_tariff:t.id,p_version:t.version,p_operation:input.operation,p_target:selectedTarget,p_credits:quote.packageCredits,p_cost:quote.estimatedCostMicroUSD});
  if(result.error)return reply({ok:false,code:"reservation_review_required"},409);
  return reply({ok:result.data?.state!=="insufficient",reservation:result.data,dispatchEnabled:false},result.data?.state==="insufficient"?402:200);
 }catch{return reply({ok:false,code:"video_edit_quote_unavailable"},503)}
}
