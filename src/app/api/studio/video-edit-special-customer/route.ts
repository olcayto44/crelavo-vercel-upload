import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {specialCustomerOperation,specialCustomerModels,specialCustomerQuote,specialCustomerIdentity,objectMaskRef} from "@/lib/studio-special-customer-contract";
import {z} from "zod";
export const runtime="nodejs",dynamic="force-dynamic";
const origin="https://www.crelavo.com",dbOrigin="https://yahegfagwxvixjnybkaw.supabase.co",uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const common={project:uuid,asset:uuid,operation:specialCustomerOperation,prompt:z.string().trim().min(1).max(500).nullable()};
const input=z.discriminatedUnion("action",[z.strictObject({action:z.literal("quote"),...common}),z.strictObject({action:z.literal("reserve"),...common,id:uuid,planHash:sha,credits:z.number().int().positive().max(500000),confirm:z.literal(true)}),z.strictObject({action:z.literal("cancel"),id:uuid,project:uuid,confirm:z.literal(true)})]);
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
async function session(req:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==dbOrigin||new URL(req.url).origin!==origin)return null;
 const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 return auth.error||!user?.id||!user.email_confirmed_at?null:{db,user};
}
const operations=specialCustomerOperation.options;
async function ownProject(db:ReturnType<typeof supabaseAdmin>,owner:string,project:string){
 const r=await db.from("studio_projects").select("id").eq("id",project).eq("user_id",owner).in("category",["video_tools","video_clipping"]).neq("status","archived").maybeSingle();return !r.error&&!!r.data;
}
export async function GET(req:Request){
 try{
  const s=await session(req);if(!s)return reply({ok:false},401);
  const p=uuid.safeParse(new URL(req.url).searchParams.get("project"));if(!p.success)return reply({ok:false},400);
  const l=rateLimit({key:"special-history:"+s.user.id,limit:30,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
  if(!await ownProject(s.db,s.user.id,p.data))return reply({ok:false},404);
  const r=await s.db.from("studio_video_edit_reservations").select("id,operation,state,credits,created_at").eq("user_id",s.user.id).eq("project_id",p.data).in("operation",operations).order("created_at",{ascending:false}).limit(20);
  if(r.error)return reply({ok:false},503);
  const ids=(r.data??[]).map(x=>x.id),a=ids.length?await s.db.from("studio_video_edit_attempts").select("reservation_id,state").in("reservation_id",ids):{data:[],error:null};
  if(a.error)return reply({ok:false},503);
  return reply({ok:true,projectId:p.data,entries:(r.data??[]).map(x=>({...x,attemptState:a.data?.find(y=>y.reservation_id===x.id)?.state??null,cancelEnabled:x.state==="reserved"&&!a.data?.some(y=>y.reservation_id===x.id)}))});
 }catch{return reply({ok:false},503)}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==origin)return reply({ok:false},403);
 try{
  const s=await session(req);if(!s)return reply({ok:false},401);
  const {db,user}=s,l=rateLimit({key:"special-customer:"+user.id,limit:12,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false},400);
  const parts:Uint8Array[]=[];let n=0;try{for(;;){const x=await reader.read();if(x.done)break;n+=x.value.byteLength;if(n>4096){await reader.cancel();return reply({ok:false},413)}parts.push(x.value)}}finally{reader.releaseLock()}
  let raw:unknown;try{raw=JSON.parse(Buffer.concat(parts).toString("utf8"))}catch{return reply({ok:false},400)}
  const parsed=input.safeParse(raw);if(!parsed.success)return reply({ok:false,code:"invalid_request"},400);
  const p=parsed.data;if(!await ownProject(db,user.id,p.project))return reply({ok:false},404);
  if(p.action==="cancel"){
   const own=await db.from("studio_video_edit_reservations").select("id").eq("id",p.id).eq("user_id",user.id).eq("project_id",p.project).in("operation",operations).maybeSingle();
   if(own.error||!own.data)return reply({ok:false},404);
   const r=await db.rpc("studio_special_customer_cancel",{p_user:user.id,p_id:p.id});
   return r.error?reply({ok:false,code:"cancel_unconfirmed_check_history"},409):reply({ok:true,...r.data});
  }
  if((p.operation==="object")!==(p.prompt!==null)||p.operation==="object"&&!objectMaskRef.safeParse(p.prompt).success)return reply({ok:false,code:"invalid_prompt"},400);
  if(p.action==="reserve"){
   const old=await db.from("studio_video_edit_reservations").select("id,project_id,asset_id,operation,quote_hash,credits,state").eq("id",p.id).eq("user_id",user.id).maybeSingle();
   if(old.error)return reply({ok:false},503);
   if(old.data){
    const r=old.data,order=await db.from("studio_special_edit_orders").select("object_prompt").eq("reservation_id",r.id).maybeSingle();
    if(order.error||!order.data||r.project_id!==p.project||r.asset_id!==p.asset||r.operation!==p.operation||r.quote_hash!==p.planHash||r.credits!==p.credits||order.data.object_prompt!==p.prompt)return reply({ok:false,code:"reservation_conflict"},409);
    return reply({ok:true,id:r.id,state:r.state,credits:r.credits,idempotent:true,productionStarted:false});
   }
  }
  if(process.env.CRELAVO_SPECIAL_CUSTOMER_ADMISSION_ENABLED!=="1")return reply({ok:false,code:"special_commercial_closed"},403);
  const [asset,proof,job,wallet,tariff]=await Promise.all([
   db.from("studio_assets").select("id,object_path,byte_size").eq("id",p.asset).eq("user_id",user.id).eq("project_id",p.project).eq("kind","video").eq("bucket_id","studio-private").eq("content_type","video/mp4").maybeSingle(),
   db.from("studio_video_edit_proofs").select("*").eq("asset_id",p.asset).eq("user_id",user.id).eq("project_id",p.project).maybeSingle(),
   db.from("studio_upscale_source_jobs").select("state,object_path,bytes").eq("asset_id",p.asset).eq("user_id",user.id).eq("project_id",p.project).order("created_at",{ascending:false}).limit(1).maybeSingle(),
   db.from("credit_balances").select("balance,reserved").eq("user_id",user.id).maybeSingle(),
   db.from("studio_video_edit_tariffs").select("id,version,operation,model,enabled,max_seconds").eq("operation",p.operation).eq("model",specialCustomerModels[p.operation]).eq("enabled",true).maybeSingle()
  ]);
  if([asset,proof,job,wallet,tariff].some(r=>r.error||!r.data))return reply({ok:false,code:"verified_source_tariff_wallet_required"},409);
  const a=asset.data!,f=proof.data!,j=job.data!,w=wallet.data!,t=tariff.data!;
  if(j.state!=="verified"||j.object_path!==a.object_path||Number(j.bytes)!==Number(a.byte_size)||Number(f.bytes)!==Number(a.byte_size)||!a.object_path.startsWith(user.id+"/"+p.project+"/")||!Number.isSafeInteger(w.balance)||!Number.isSafeInteger(w.reserved)||w.reserved<0||w.balance<w.reserved)return reply({ok:false,code:"source_wallet_review"},409);
  if(p.operation==="object"){
   const [,maskId,maskSha]=p.prompt!.split(":");
   if(maskId===p.asset)return reply({ok:false,code:"mask_source_conflict"},400);
   const [ma,mp,mj]=await Promise.all([
    db.from("studio_assets").select("id,object_path,byte_size").eq("id",maskId).eq("user_id",user.id).eq("project_id",p.project).eq("kind","video").eq("bucket_id","studio-private").eq("content_type","video/mp4").maybeSingle(),
    db.from("studio_video_edit_proofs").select("sha256,width,height,duration_ms,bytes,verified_at").eq("asset_id",maskId).eq("user_id",user.id).eq("project_id",p.project).maybeSingle(),
    db.from("studio_upscale_source_jobs").select("state,object_path,bytes").eq("asset_id",maskId).eq("user_id",user.id).eq("project_id",p.project).order("created_at",{ascending:false}).limit(1).maybeSingle()
   ]);
   const m=ma.data,b=mp.data,k=mj.data,age=Date.now()-Date.parse(b?.verified_at??"");
   if(ma.error||mp.error||mj.error||!m||!b||!k||k.state!=="verified"||k.object_path!==m.object_path||!m.object_path.startsWith(user.id+"/"+p.project+"/")||Number(m.byte_size)!==Number(k.bytes)||Number(b.bytes)!==Number(m.byte_size)||b.sha256!==maskSha||b.width!==f.width||b.height!==f.height||Math.abs(b.duration_ms-f.duration_ms)>100||!Number.isFinite(age)||age<0||age>86400000)return reply({ok:false,code:"verified_mask_required"},409);
  }
  const terms=await db.from("studio_special_edit_terms").select("*").eq("tariff_id",t.id).eq("approved",true).maybeSingle();
  if(terms.error||!terms.data)return reply({ok:false,code:"special_terms_closed"},409);
  const q=specialCustomerQuote({owner:user.id,project:p.project,asset:p.asset,operation:p.operation,prompt:p.prompt},{...f,bytes:Number(f.bytes)},t,terms.data,w.balance-w.reserved);
  if(p.action==="quote")return reply({ok:true,credits:q.credits,planHash:q.planHash,operation:q.operation,creditCheck:q.creditCheck,productionStarted:false});
  if(q.planHash!==p.planHash||q.credits!==p.credits)return reply({ok:false,code:"quote_changed"},409);
  if(!q.creditCheck.ok)return reply({...q.creditCheck,ok:false,code:"insufficient_credits"},402);
  const identity=specialCustomerIdentity({id:p.id,owner:user.id,project:p.project,sourceSha:q.sourceSha,quoteHash:q.planHash,operation:p.operation,prompt:p.prompt});
  const r=await db.rpc("studio_special_customer_enqueue",{p_user:user.id,p_id:p.id,p_project:p.project,p_asset:p.asset,p_sha:q.sourceSha,p_quote:q.planHash,p_tariff:q.tariffId,p_version:q.tariffVersion,p_operation:p.operation,p_prompt:p.prompt,p_credits:q.credits,p_cost:q.cost,p_request:identity.requestHash});
  if(r.error)return reply({ok:false,code:"reservation_unconfirmed_check_history"},409);
  return reply({ok:true,...r.data,productionStarted:false});
 }catch{return reply({ok:false,code:"request_unconfirmed_check_history"},409)}
}
