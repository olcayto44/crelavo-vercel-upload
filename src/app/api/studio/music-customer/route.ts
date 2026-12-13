import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {musicScope,musicAdmission,musicPolicy,musicCredits,musicHash,musicTransition,musicBrief,signMusicCustomerAudio} from "@/lib/studio-agent/music-customer";
export const runtime="nodejs";export const dynamic="force-dynamic";
const input=z.discriminatedUnion("action",[z.strictObject({action:z.literal("quote"),brief:musicBrief}),z.strictObject({action:z.literal("reserve"),id:z.string().uuid(),brief:musicBrief,planHash:z.string().regex(/^[a-f0-9]{64}$/),confirmHold:z.literal(true)}),z.strictObject({action:z.literal("cancel"),id:z.string().uuid(),confirmCancel:z.literal(true)})]);
const reply=(data:unknown,status=200)=>noStoreJson(data,{status});
async function context(req:Request){
 if(!musicScope())return null;const token=bearerTokenFromRequest(req);if(!token)return null;const db=supabaseAdmin(),a=await db.auth.getUser(token);if(a.error||!a.data.user?.email_confirmed_at)return null;return {db,owner:a.data.user.id};
}
export async function GET(req:Request){try{const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);const download=new URL(req.url).searchParams.get("download");if(download!==null){if(!z.string().uuid().safeParse(download).success)return reply({ok:false,code:"invalid_id"},400);const l=rateLimit({key:"music-download:"+c.owner,limit:12,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);const out=await signMusicCustomerAudio(c.db,c.owner,download,"download");return out?reply({ok:true,...out}):reply({ok:false,code:"output_not_ready"},404)}const rows=await c.db.from("studio_music_customer_jobs").select("id,state,credits,created_at").eq("user_id",c.owner).order("created_at",{ascending:false}).limit(10);if(rows.error)throw Error("history");return reply({ok:true,entries:(rows.data??[]).map(x=>({...x,cancelEnabled:x.state==="reserved",downloadEnabled:x.state==="settled"}))});}catch{return reply({ok:false,code:"history_unavailable"},503)}}
export async function POST(req:Request){try{
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"music-customer:"+c.owner,limit:10,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);let size=0;const chunks:Uint8Array[]=[];try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>8192){await reader.cancel();return reply({ok:false,code:"invalid_input"},413)}chunks.push(x.value)}}finally{reader.releaseLock()}
 const parsed=input.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return reply({ok:false,code:"invalid_input"},400);const p=parsed.data;
 if(p.action==="cancel"){const j=await c.db.from("studio_music_customer_jobs").select("plan_hash").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(j.error||!j.data)return reply({ok:false,code:"job_not_found"},404);return reply({ok:true,...await musicTransition(c.db,c.owner,p.id,j.data.plan_hash,"cancel")})}
 const brief=JSON.stringify(p.brief);if(brief.length>1800)return reply({ok:false,code:"brief_too_long"},400);const hash=musicHash(c.owner,brief);
 if(p.action==="reserve"){if(p.planHash!==hash)return reply({ok:false,code:"quote_mismatch"},409);
  const prior=await c.db.from("studio_music_customer_jobs").select("id,plan_hash,prompt,state,credits").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(prior.error)throw Error("prior");if(prior.data){if(prior.data.plan_hash!==hash||prior.data.prompt!==brief)return reply({ok:false,code:"request_conflict"},409);return reply({ok:true,state:prior.data.state,credits:prior.data.credits,idempotent:true})}
 }
 const enabled=musicAdmission()&&await musicPolicy(c.db);
 if(p.action==="reserve"){if(!enabled)return reply({ok:false,code:"music_admission_disabled"},403);return reply({ok:true,...await musicTransition(c.db,c.owner,p.id,hash,"reserve",{p_prompt:brief})})}
 const w=await c.db.from("credit_balances").select("balance,reserved").eq("user_id",c.owner).maybeSingle();if(w.error||!w.data||!Number.isSafeInteger(w.data.balance)||!Number.isSafeInteger(w.data.reserved)||w.data.balance<w.data.reserved||w.data.reserved<0)throw Error("wallet");
 const available=w.data.balance-w.data.reserved;return reply({ok:true,canRequestProduction:enabled&&available>=musicCredits,tariffActive:enabled,credits:musicCredits,available,shortfall:Math.max(0,musicCredits-available),planHash:hash,productionStarted:false,spend:false});
 }catch(err){const known=["music_insufficient_credits","music_single_inflight","music_daily_limit","music_policy_disabled","music_request_conflict","music_cancel_denied"];const code=err instanceof Error&&known.includes(err.message)?err.message:"music_request_unconfirmed";return reply({ok:false,code},409)}
}
