import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {runwayScope,runwayAdmission,runwayPolicy,runwayCredits,runwayHash,runwayTransition,runwayReferenceHash,runwayReferenceEnabled,loadRunwayReference} from "@/lib/studio-agent/runway-customer";
export const runtime="nodejs";export const dynamic="force-dynamic";
const input=z.discriminatedUnion("action",[z.strictObject({action:z.literal("quote"),prompt:z.string().trim().min(1).max(1000),referenceId:z.string().uuid().optional(),confirmReferenceTransfer:z.literal(true).optional()}),z.strictObject({action:z.literal("reserve"),id:z.string().uuid(),prompt:z.string().trim().min(1).max(1000),planHash:z.string().regex(/^[a-f0-9]{64}$/),confirmHold:z.literal(true),referenceId:z.string().uuid().optional(),confirmReferenceTransfer:z.literal(true).optional()}),z.strictObject({action:z.literal("cancel"),id:z.string().uuid(),confirmCancel:z.literal(true)})]);
const reply=(data:unknown,status=200)=>noStoreJson(data,{status});
async function context(req:Request){
 if(!runwayScope())return null;const token=bearerTokenFromRequest(req);if(!token)return null;const db=supabaseAdmin(),a=await db.auth.getUser(token);if(a.error||!a.data.user?.email_confirmed_at)return null;return {db,owner:a.data.user.id};
}
export async function GET(req:Request){try{const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);const rows=await c.db.from("studio_runway_customer_jobs").select("id,state,credits,created_at").eq("user_id",c.owner).order("created_at",{ascending:false}).limit(10);if(rows.error)throw Error("history");return reply({ok:true,entries:(rows.data??[]).map(x=>({...x,cancelEnabled:x.state==="reserved",downloadEnabled:x.state==="settled"}))});}catch{return reply({ok:false,code:"history_unavailable"},503)}}
export async function POST(req:Request){try{
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"runway-customer:"+c.owner,limit:10,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);let size=0;const chunks:Uint8Array[]=[];try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>8192){await reader.cancel();return reply({ok:false,code:"invalid_input"},413)}chunks.push(x.value)}}finally{reader.releaseLock()}
 const parsed=input.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return reply({ok:false,code:"invalid_input"},400);const p=parsed.data;
 if(p.action==="cancel"){const j=await c.db.from("studio_runway_customer_jobs").select("plan_hash").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(j.error||!j.data)return reply({ok:false,code:"job_not_found"},404);return reply({ok:true,...await runwayTransition(c.db,c.owner,p.id,j.data.plan_hash,"cancel")})}
 if(Boolean(p.referenceId)!==Boolean(p.confirmReferenceTransfer))return reply({ok:false,code:"runway_reference_confirmation_required"},400);
 let reference:Awaited<ReturnType<typeof loadRunwayReference>>|undefined;
 if(p.referenceId){if(!runwayReferenceEnabled())return reply({ok:false,code:"runway_reference_disabled"},409);
  try{reference=await loadRunwayReference(c.db,c.owner,p.referenceId)}catch{return reply({ok:false,code:"runway_reference_unavailable"},409)}}
 const hash=reference?runwayReferenceHash(c.owner,p.prompt,reference):runwayHash(c.owner,p.prompt);
 if(p.action==="reserve"){if(p.planHash!==hash)return reply({ok:false,code:"quote_mismatch"},409);
  const prior=await c.db.from("studio_runway_customer_jobs").select("id,plan_hash,prompt,state,credits,reference_id,reference_sha256").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(prior.error)throw Error("prior");if(prior.data){if(prior.data.plan_hash!==hash||prior.data.prompt!==p.prompt||(prior.data.reference_id??null)!==(reference?.id??null)||(prior.data.reference_sha256??null)!==(reference?.sha256??null))return reply({ok:false,code:"request_conflict"},409);return reply({ok:true,state:prior.data.state,credits:prior.data.credits,idempotent:true})}
 }
 const enabled=runwayAdmission()&&await runwayPolicy(c.db);
 if(p.action==="reserve"){if(!enabled)return reply({ok:false,code:"runway_admission_disabled"},403);if(reference){const result=await c.db.rpc("studio_runway_reference_reserve",{p_user:c.owner,p_id:p.id,p_hash:hash,p_prompt:p.prompt,p_ref:reference.id,p_sha:reference.sha256});if(result.error||!result.data)throw Error(result.error?.message||"runway_reference_reserve_unconfirmed");return reply({ok:true,...result.data});}return reply({ok:true,...await runwayTransition(c.db,c.owner,p.id,hash,"reserve",{p_prompt:p.prompt})})}
 const w=await c.db.from("credit_balances").select("balance,reserved").eq("user_id",c.owner).maybeSingle();if(w.error||!w.data||!Number.isSafeInteger(w.data.balance)||!Number.isSafeInteger(w.data.reserved)||w.data.balance<w.data.reserved||w.data.reserved<0)throw Error("wallet");
 const available=w.data.balance-w.data.reserved;return reply({ok:true,canRequestProduction:enabled&&available>=runwayCredits,tariffActive:enabled,credits:runwayCredits,available,shortfall:Math.max(0,runwayCredits-available),planHash:hash,referenceId:reference?.id??null,referenceMode:reference?"first_frame":"text_only",productionStarted:false,spend:false});
 }catch(err){const known=["runway_insufficient_credits","runway_single_inflight","runway_daily_limit","runway_policy_disabled","runway_request_conflict","runway_cancel_denied"];const code=err instanceof Error&&known.includes(err.message)?err.message:"runway_request_unconfirmed";return reply({ok:false,code},409)}
}
