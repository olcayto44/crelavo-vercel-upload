import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
import {quoteVerifiedVideoEdit} from "@/lib/studio-video-edit-quote";
import {prepareVideoEditRequestIdentity} from "@/lib/studio-video-edit-fal-transport";
export const runtime="nodejs",dynamic="force-dynamic";
const origin="https://www.crelavo.com",dbOrigin="https://yahegfagwxvixjnybkaw.supabase.co";
const uuid=z.string().uuid(),target=z.enum(["1080p","2k","4k"]),hash=z.string().regex(/^[a-f0-9]{64}$/);
const input=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("quote"),project:uuid,asset:uuid,target}),
 z.strictObject({action:z.literal("reserve"),project:uuid,asset:uuid,target,id:uuid,planHash:hash,credits:z.number().int().positive(),confirm:z.literal(true)}),
 z.strictObject({action:z.literal("cancel"),id:uuid,confirm:z.literal(true)})
]);
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
async function session(req:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==dbOrigin||new URL(req.url).origin!==origin)return null;
 const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 return auth.error||!user?.id||!user.email_confirmed_at?null:{db,user};
}
export async function GET(req:Request){
 try{
  const s=await session(req);if(!s)return reply({ok:false},401);
  const project=uuid.safeParse(new URL(req.url).searchParams.get("project"));if(!project.success)return reply({ok:false},400);
  const downloadId=new URL(req.url).searchParams.get("download");
  if(downloadId!==null){
   if(!uuid.safeParse(downloadId).success)return reply({ok:false,code:"invalid_reservation"},400);
   const limit=rateLimit({key:"upscale-download:"+s.user.id,limit:20,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
   const own=await s.db.from("studio_video_edit_reservations").select("id,state,estimated_micro_usd").eq("id",downloadId).eq("user_id",s.user.id).eq("project_id",project.data).eq("operation","upscale").maybeSingle();
   if(own.error)return reply({ok:false,code:"download_unavailable"},503);
   if(!own.data)return reply({ok:false,code:"reservation_not_found"},404);
   if(own.data.state!=="settled")return reply({ok:false,code:"output_not_ready"},409);
   const [artifact,attempt,receipt,bucket]=await Promise.all([
    s.db.from("studio_video_edit_artifacts").select("task_id,sha256,object_path,bytes,width,height,duration_ms,mime,proof_version").eq("reservation_id",downloadId).maybeSingle(),
    s.db.from("studio_video_edit_attempts").select("provider_task_id,state").eq("reservation_id",downloadId).maybeSingle(),
    s.db.from("studio_video_edit_cost_receipts").select("task_id,actual_micro_usd,outcome").eq("reservation_id",downloadId).maybeSingle(),
    s.db.storage.getBucket("studio-video-edit-results")
   ]);
   const a=artifact.data,t=attempt.data,c=receipt.data,path=s.user.id+"/"+project.data+"/"+downloadId+".mp4",bytes=Number(a?.bytes);
   if(artifact.error||attempt.error||receipt.error||bucket.error||bucket.data?.public!==false||!a||!t||!c||t.state!=="completed_review"||!uuid.safeParse(t.provider_task_id).success||a.task_id!==t.provider_task_id||c.task_id!==a.task_id||c.outcome!=="delivered"||!(Number(c.actual_micro_usd)>0&&Number(c.actual_micro_usd)<=Number(own.data.estimated_micro_usd))||a.object_path!==path||a.mime!=="video/mp4"||a.proof_version!==1||!hash.safeParse(a.sha256).success||!Number.isSafeInteger(bytes)||bytes<32||bytes>50000000)return reply({ok:false,code:"output_review_required"},409);
   const store=s.db.storage.from("studio-video-edit-results"),name=downloadId+".mp4";
   const objects=await store.list(s.user.id+"/"+project.data,{search:name,limit:10});
   const found=objects.data?.filter(o=>o.name===name);
   if(objects.error||found?.length!==1||Number(found[0].metadata?.size)!==bytes||found[0].metadata?.mimetype!=="video/mp4")return reply({ok:false,code:"output_unavailable"},409);
   const preview=new URL(req.url).searchParams.get("mode")==="preview";
   const signed=preview?await store.createSignedUrl(path,60):await store.createSignedUrl(path,60,{download:"crelavo-upscale.mp4"});
   if(signed.error||!signed.data?.signedUrl)return reply({ok:false,code:"download_unavailable"},503);
   const u=new URL(signed.data.signedUrl);
   if(u.origin!==dbOrigin||u.pathname!=="/storage/v1/object/sign/studio-video-edit-results/"+path||!u.searchParams.get("token")||u.username||u.password||u.hash)return reply({ok:false,code:"download_scope_invalid"},503);
   return reply({ok:true,id:downloadId,downloadUrl:u.href,sha256:a.sha256,bytes,mime:"video/mp4"});
  }
  const r=await s.db.from("studio_video_edit_reservations").select("id,target,state,credits,created_at").eq("user_id",s.user.id).eq("project_id",project.data).eq("operation","upscale").order("created_at",{ascending:false}).limit(20);
  if(r.error)return reply({ok:false,code:"history_unavailable"},503);
  const ids=(r.data??[]).map(x=>x.id),a=ids.length?await s.db.from("studio_video_edit_attempts").select("reservation_id,state").in("reservation_id",ids):{data:[],error:null};
  if(a.error)return reply({ok:false,code:"history_unavailable"},503);
  return reply({ok:true,entries:(r.data??[]).map(x=>({...x,attemptState:a.data?.find(y=>y.reservation_id===x.id)?.state??null,cancelEnabled:x.state==="reserved"&&!a.data?.some(y=>y.reservation_id===x.id)}))});
 }catch{return reply({ok:false,code:"history_unavailable"},503)}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==origin)return reply({ok:false,code:"invalid_origin"},403);
 try{
  const s=await session(req);if(!s)return reply({ok:false,code:"verified_session_required"},401);
  const {db,user}=s,l=rateLimit({key:"upscale-customer:"+user.id,limit:12,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false},400);
  const parts:Uint8Array[]=[];let n=0;try{for(;;){const x=await reader.read();if(x.done)break;n+=x.value.byteLength;if(n>4096){await reader.cancel();return reply({ok:false},413)}parts.push(x.value)}}finally{reader.releaseLock()}
  let raw:unknown;try{raw=JSON.parse(Buffer.concat(parts).toString("utf8"))}catch{return reply({ok:false},400)}
  const parsed=input.safeParse(raw);if(!parsed.success)return reply({ok:false,code:"invalid_request"},400);
  const p=parsed.data;
  if(p.action==="cancel"){
   const own=await db.from("studio_video_edit_reservations").select("id").eq("id",p.id).eq("user_id",user.id).eq("operation","upscale").maybeSingle();
   if(own.error||!own.data)return reply({ok:false,code:"reservation_not_found"},404);
   const r=await db.rpc("studio_video_edit_live_cancel",{p_user:user.id,p_id:p.id});
   return r.error?reply({ok:false,code:"cancel_unconfirmed_check_history"},409):reply({ok:true,...r.data});
  }
  // Confirm already-created orders before checking a fresh quote, tariff, source age or balance.
  // A retry is read-only and can never reserve again.
  if(p.action==="reserve"){
   const previous=await db.from("studio_video_edit_reservations").select("id,project_id,asset_id,target,quote_hash,credits,state").eq("id",p.id).eq("user_id",user.id).eq("operation","upscale").maybeSingle();
   if(previous.error)return reply({ok:false,code:"reservation_unconfirmed_check_history"},503);
   if(previous.data){const old=previous.data;if(old.project_id!==p.project||old.asset_id!==p.asset||old.target!==p.target||old.quote_hash!==p.planHash||old.credits!==p.credits)return reply({ok:false,code:"reservation_conflict"},409);
    return reply({ok:true,id:old.id,state:old.state,credits:old.credits,idempotent:true,productionStarted:false});}
  }
  // Gate remains off until the reviewed SQL, tariff, worker and isolated customer
  // acceptance are deployed together. Never turn a draft quote into a charge.
  if(process.env.CRELAVO_UPSCALE_CUSTOMER_ADMISSION_ENABLED!=="1")return reply({ok:false,code:"upscale_commercial_closed"},403);
  const [asset,proof,job,wallet,tariff]=await Promise.all([
   db.from("studio_assets").select("id,object_path,byte_size").eq("id",p.asset).eq("user_id",user.id).eq("project_id",p.project).eq("kind","video").eq("bucket_id","studio-private").eq("content_type","video/mp4").maybeSingle(),
   db.from("studio_video_edit_proofs").select("sha256,width,height,duration_ms,bytes,verified_at,proof_version,mime").eq("asset_id",p.asset).eq("user_id",user.id).eq("project_id",p.project).maybeSingle(),
   db.from("studio_upscale_source_jobs").select("state,object_path,bytes").eq("asset_id",p.asset).eq("user_id",user.id).eq("project_id",p.project).order("created_at",{ascending:false}).limit(1).maybeSingle(),
   db.from("credit_balances").select("balance,reserved").eq("user_id",user.id).maybeSingle(),
   db.from("studio_video_edit_tariffs").select("id,version,operation,model,target,micro_usd_per_second,credits_per_second,min_billable_seconds,max_seconds,enabled").eq("operation","upscale").eq("target",p.target).eq("enabled",true).maybeSingle()
  ]);
  if([asset,proof,job,wallet,tariff].some(r=>r.error||!r.data))return reply({ok:false,code:"verified_source_tariff_wallet_required"},409);
  const a=asset.data!,f=proof.data!,j=job.data!,w=wallet.data!,t=tariff.data!,age=Date.now()-Date.parse(f.verified_at);
  if(j.state!=="verified"||j.object_path!==a.object_path||Number(j.bytes)!==Number(a.byte_size)||Number(f.bytes)!==Number(a.byte_size)||Number(f.bytes)>50000000||f.duration_ms>5000||!Number.isFinite(age)||age<0||age>86400000||!a.object_path.startsWith(user.id+"/"+p.project+"/")||t.max_seconds>5||t.min_billable_seconds!==1)return reply({ok:false,code:"source_or_tariff_review"},409);
  if(!Number.isSafeInteger(w.balance)||!Number.isSafeInteger(w.reserved)||w.reserved<0||w.balance<w.reserved)return reply({ok:false,code:"wallet_review"},409);
  const q=quoteVerifiedVideoEdit({projectId:p.project,assetId:p.asset,operation:"upscale",target:p.target},{owner:user.id,projectId:p.project,assetId:p.asset,sha256:f.sha256,kind:"video",mime:f.mime,durationMs:f.duration_ms,width:f.width,height:f.height,bytes:Number(f.bytes),verification:"worker_verified",proofVersion:f.proof_version},user.id,w.balance-w.reserved,{version:t.version,operation:t.operation,model:t.model,target:t.target,microUsdPerSecond:t.micro_usd_per_second,creditsPerSecond:t.credits_per_second,minBillableSeconds:t.min_billable_seconds,maxSeconds:t.max_seconds,enabled:t.enabled});
  if(!q.quoteAvailable||q.estimatedCostMicroUSD>144000||q.billableSeconds>5)return reply({ok:false,code:"quote_unavailable"},409);
  if(p.action==="quote")return reply({ok:true,credits:q.packageCredits,planHash:q.planHash,target:p.target,creditCheck:q.creditCheck,productionStarted:false});
  if(p.planHash!==q.planHash||p.credits!==q.packageCredits)return reply({ok:false,code:"quote_changed"},409);
  if(!q.creditCheck.ok)return reply(q.creditCheck,402);
  const identity=prepareVideoEditRequestIdentity({reservationId:p.id,owner:user.id,projectId:p.project,sourceSha:f.sha256,quoteHash:q.planHash,target:p.target,operation:"upscale"},dbOrigin);
  const out=await db.rpc("studio_upscale_customer_enqueue",{p_user:user.id,p_id:p.id,p_project:p.project,p_asset:p.asset,p_sha:f.sha256,p_quote:q.planHash,p_tariff:t.id,p_version:t.version,p_target:p.target,p_credits:q.packageCredits,p_cost:q.estimatedCostMicroUSD,p_request:identity.requestHash});
  if(out.error)return reply({ok:false,code:"reservation_unconfirmed_check_history"},409);
  return reply({ok:true,...out.data,productionStarted:false});
 }catch{return reply({ok:false,code:"request_unconfirmed_check_history"},409)}
}
