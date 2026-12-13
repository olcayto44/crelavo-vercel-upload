import {loadOwnedMagiAudio,magiAudioQuoteHash,magiAudioReferenceEnabled} from "@/lib/studio-agent/magi-audio-reference";
import {magi2RuntimeReady} from "@/lib/studio-agent/magi2-runtime-readiness";
import {customerVideoTariff,customerVideoUserAllowed,customerVideoReadEnabled,isolatedVideoReadEnabled,isolatedVideoReadUser} from "@/lib/studio-agent/customer-video-config";
import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {centralVideoQuote} from "@/lib/studio-agent/central-video-policy";
import {prepareStudioVideoAttempt} from "@/lib/studio-agent/studio-video-attempt";
import {liveVideoEnabled} from "@/lib/studio-agent/video-live-config";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const dynamic="force-dynamic";export const runtime="nodejs";
const input=z.discriminatedUnion("action",[z.strictObject({action:z.literal("reserve"),id:z.string().uuid(),quote:z.strictObject({modelId:z.literal("magi-2"),packId:z.literal("controlled_1080p_video_test"),duration:z.literal(4),aspect:z.enum(["16:9","9:16","1:1"]),prompt:z.string().trim().min(1).max(1500),audioReferenceId:z.string().uuid().optional(),confirmAudioTransfer:z.literal(true).optional()}),planHash:z.string().regex(/^[a-f0-9]{64}$/),confirmHold:z.literal(true)}),z.strictObject({action:z.literal("cancel"),id:z.string().uuid(),confirmCancel:z.literal(true)})]);
async function context(req:Request){
 const isolated=isolatedVideoReadEnabled();
 if(!liveVideoEnabled()&&!customerVideoReadEnabled()&&!isolated)return {error:noStoreJson({ok:false,code:"video_live_disabled"},{status:403})};
 const token=bearerTokenFromRequest(req);if(!token)return {error:noStoreJson({ok:false,code:"sign_in"},{status:401})};
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return {error:noStoreJson({ok:false,code:"verified_account_required"},{status:403})};
 const pilot=liveVideoEnabled()&&!(user.id!==process.env.CRELAVO_VIDEO_LIVE_CANARY_ID||!process.env.ADMIN_EMAIL?.trim()||user.email?.trim().toLowerCase()!==process.env.ADMIN_EMAIL.trim().toLowerCase());
 if(isolated&&!await isolatedVideoReadUser(db,user))return {error:noStoreJson({ok:false,code:"fixture_required"},{status:403})};
 if(!pilot&&!customerVideoReadEnabled()&&!isolated)return {error:noStoreJson({ok:false,code:"verified_account_required"},{status:403})};
 const tariff=pilot?process.env.CRELAVO_VIDEO_LIVE_TARIFF_VERSION!:customerVideoTariff;
 return {db,owner:user.id,pilot,tariff};
}
export async function GET(req:Request){try{const c=await context(req);if(c.error)return c.error;const r=await c.db.from("studio_video_live_reservations").select("id,pack_id,credits,duration,aspect,state,created_at").eq("user_id",c.owner).eq("tariff_version",c.tariff).order("created_at",{ascending:false}).limit(10);if(r.error)throw Error("list");
const ids=(r.data??[]).map(x=>x.id);const a=ids.length?await c.db.from("studio_video_live_attempts").select("reservation_id,state").eq("user_id",c.owner).in("reservation_id",ids):{data:[],error:null};if(a.error)throw Error("attempt");
return noStoreJson({ok:true,dispatchEnabled:false,liveMode:c.pilot?"owner":"customer",entries:(r.data??[]).map(x=>{const attempt=a.data?.find(y=>y.reservation_id===x.id);return {...x,attemptState:attempt?.state??null,cancelEnabled:x.state==="reserved"&&!attempt,downloadEnabled:x.state==="settled"}})});
}catch{return noStoreJson({ok:false,code:"video_list_unconfirmed"},{status:503})}}
export async function POST(req:Request){try{if(isolatedVideoReadEnabled())return noStoreJson({ok:false,code:"isolated_read_only"},{status:403});if(req.headers.get("origin")!==new URL(req.url).origin)return noStoreJson({ok:false,code:"invalid_origin"},{status:403});
const c=await context(req);if(c.error)return c.error;const l=rateLimit({key:"live-video:"+c.owner,limit:5,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
const rd=req.body?.getReader();if(!rd)return noStoreJson({ok:false},{status:400});const parts:Uint8Array[]=[];let n=0;try{for(;;){const x=await rd.read();if(x.done)break;n+=x.value.byteLength;if(n>8192){await rd.cancel();return noStoreJson({ok:false},{status:413})}parts.push(x.value)}}finally{rd.releaseLock()}
const p=input.parse(JSON.parse(Buffer.concat(parts).toString("utf8")));
if(p.action==="cancel"){const check=await c.db.from("studio_video_live_reservations").select("id").eq("id",p.id).eq("user_id",c.owner).eq("tariff_version",c.tariff).maybeSingle();if(check.error||!check.data)return noStoreJson({ok:false,code:"reservation_not_found"},{status:404});const r=await c.db.rpc("studio_video_live_cancel",{p_user:c.owner,p_id:p.id});if(r.error)throw Error("cancel");return noStoreJson({ok:true,...r.data,dispatchEnabled:false})}
if(!c.pilot){
 if(!customerVideoUserAllowed(c.owner)||!await magi2RuntimeReady(c.db))return noStoreJson({ok:false,code:"customer_dispatch_disabled"},{status:403});
 const gate=await c.db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).maybeSingle();
 if(gate.error||gate.data?.enabled!==true)return noStoreJson({ok:false,code:"customer_dispatch_disabled"},{status:403});
}
const {audioReferenceId,confirmAudioTransfer,...video}=p.quote;
if(Boolean(audioReferenceId)!==Boolean(confirmAudioTransfer))return noStoreJson({ok:false,code:"audio_reference_confirmation_required"},{status:400});
let ref:{id:string;sha256:string}|undefined;
if(audioReferenceId){if(c.pilot||!magiAudioReferenceEnabled()||!customerVideoUserAllowed(c.owner))return noStoreJson({ok:false,code:"audio_reference_disabled"},{status:409});try{const a=await loadOwnedMagiAudio(c.db,c.owner,audioReferenceId);ref={id:a.id,sha256:a.sha256}}catch{return noStoreJson({ok:false,code:"audio_reference_unavailable"},{status:409})}}
const q=centralVideoQuote(video,c.owner,0),quoteHash=ref?magiAudioQuoteHash(q.planHash,ref):q.planHash;if(quoteHash!==p.planHash||q.packageCredits!==600||q.providerCostMicroUSD!==280000)throw Error("quote");
const attempt=prepareStudioVideoAttempt({id:p.id,user_id:c.owner,quote_hash:quoteHash,pack_id:q.packId,credits:q.packageCredits,duration:p.quote.duration,aspect:p.quote.aspect,prompt:p.quote.prompt,estimated_micro_usd:320000,state:"reserved"},ref);
const common={p_user:c.owner,p_id:p.id,p_quote:quoteHash,p_pack:q.packId,p_aspect:p.quote.aspect,p_prompt:p.quote.prompt,p_request:attempt.requestHash};
const r=ref?await c.db.rpc("studio_video_live_audio_enqueue",{...common,p_ref:ref.id,p_sha:ref.sha256}):await c.db.rpc("studio_video_live_enqueue",{...common,p_tariff:c.tariff,p_duration:p.quote.duration});if(r.error){const code=r.error.message;if(["video_customer_daily_limit","video_customer_disabled","video_tariff_unapproved","video_existing_hold","video_single_pilot_limit"].includes(code))return noStoreJson({ok:false,code,productionStarted:false},{status:409});throw Error("enqueue");}
return noStoreJson({ok:true,...r.data,dispatchEnabled:false});
}catch{return noStoreJson({ok:false,code:"video_request_unconfirmed_check_history"},{status:409})}}
