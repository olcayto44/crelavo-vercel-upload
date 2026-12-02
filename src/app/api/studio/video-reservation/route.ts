import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {centralVideoQuote} from "@/lib/studio-agent/central-video-policy";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const quote=z.strictObject({modelId:z.literal("magi-2"),packId:z.enum(["controlled_1080p_video_test","premium_video"]),prompt:z.string().trim().min(1).max(1500),duration:z.number().int().min(4).max(30),aspect:z.enum(["16:9","9:16","1:1"])});
const input=z.discriminatedUnion("action",[z.strictObject({action:z.literal("reserve"),id:z.string().uuid(),quote,planHash:z.string().regex(/^[a-f0-9]{64}$/),confirmHold:z.literal(true)}),z.strictObject({action:z.literal("cancel"),id:z.string().uuid(),confirmCancel:z.literal(true)})]);
function enabled(){return process.env.VERCEL_ENV==="preview"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED==="1"&&process.env.CRELAVO_STUDIO_VIDEO_RESERVATION_TEST_ENABLED==="1"}
async function context(req:Request){
 if(!enabled())return {error:noStoreJson({ok:false,code:"video_reservation_pilot_disabled"},{status:403})};
 const token=bearerTokenFromRequest(req);if(!token)return {error:noStoreJson({ok:false,code:"sign_in"},{status:401})};
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return {error:noStoreJson({ok:false,code:"verified_session_required"},{status:401})};
 if(user.id!==process.env.CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID)return {error:noStoreJson({ok:false,code:"test_account_required"},{status:403})};
 return {db,owner:user.id};
}
export async function GET(req:Request){
 try{
 const ctx=await context(req);if(ctx.error)return ctx.error;
 const r=await ctx.db.from("studio_video_test_reservations").select("id,pack_id,credits,duration,aspect,state,created_at").eq("user_id",ctx.owner).order("created_at",{ascending:false}).limit(10);
 if(r.error)throw Error("storage");
 const rows=r.data??[],ids=rows.map(x=>x.id);
 const a=ids.length?await ctx.db.from("studio_video_test_attempts").select("reservation_id,state").eq("user_id",ctx.owner).in("reservation_id",ids):{data:[],error:null};
 if(a.error)throw Error("attempt_storage");
 const b=ids.length?await ctx.db.from("studio_video_reference_bindings").select("reservation_id,stage_started_at,stage_finished_at,staged_until,cleaned_at").eq("user_id",ctx.owner).in("reservation_id",ids):{data:[],error:null};
 if(b.error)throw Error("reference_storage");
 return noStoreJson({ok:true,entries:rows.map(row=>{const attempt=a.data?.find(x=>x.reservation_id===row.id);const ref=b.data?.find(x=>x.reservation_id===row.id);const staging=!!ref?.stage_started_at&&!ref?.stage_finished_at;return {...row,referenceBound:!!ref,referenceStage:staging?"review":ref?.cleaned_at?"cleaned":ref?.staged_until?"staged":ref?"bound":null,attemptState:attempt?.state??null,cancelEnabled:row.state==="reserved"&&!attempt&&!staging,downloadEnabled:row.state==="settled"&&process.env.CRELAVO_STUDIO_VIDEO_DOWNLOAD_TEST_ENABLED==="1"&&process.env.STUDIO_VIDEO_TEST_DOWNLOAD_APPROVED_ID===row.id}}),dispatchEnabled:false});
 }catch{return noStoreJson({ok:false,code:"video_reservation_unavailable"},{status:503})}
}
export async function POST(req:Request){
 try{
 if(req.headers.get("origin")!==new URL(req.url).origin)return noStoreJson({ok:false,code:"invalid_origin"},{status:403});
 const ctx=await context(req);if(ctx.error)return ctx.error;
 const limit=rateLimit({key:"studio-video-hold:"+ctx.owner,limit:5,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const reader=req.body?.getReader();if(!reader)return noStoreJson({ok:false,code:"invalid_input"},{status:400});
 const chunks:Uint8Array[]=[];let size=0;try{for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>8192){await reader.cancel();return noStoreJson({ok:false,code:"invalid_input"},{status:413})}chunks.push(v.value)}}finally{reader.releaseLock()}
 const parsed=input.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return noStoreJson({ok:false,code:"invalid_input"},{status:400});
 const p=parsed.data;
 if(p.action==="cancel"){const r=await ctx.db.rpc("studio_video_test_cancel",{p_user:ctx.owner,p_id:p.id});if(r.error)throw Error("cancel");return noStoreJson({ok:true,...r.data,dispatchEnabled:false})}
 if(process.env.CRELAVO_STUDIO_VIDEO_TARIFF_VERIFIED!=="1")return noStoreJson({ok:false,code:"video_tariff_unapproved"},{status:409});
 const version=process.env.CRELAVO_STUDIO_VIDEO_TEST_TARIFF_VERSION;if(!version)return noStoreJson({ok:false,code:"video_tariff_unapproved"},{status:409});
 const q=centralVideoQuote(p.quote,ctx.owner,0);
 if(q.planHash!==p.planHash||q.providerCostMicroUSD===null)return noStoreJson({ok:false,code:"video_quote_changed"},{status:409});
 const r=await ctx.db.rpc("studio_video_test_reserve",{p_user:ctx.owner,p_id:p.id,p_hash:q.planHash,p_tariff:version,p_pack:q.packId,p_duration:p.quote.duration,p_aspect:p.quote.aspect,p_prompt:p.quote.prompt});
 if(r.error){const code=["video_tariff_unapproved","video_existing_hold","video_reservation_conflict","video_wallet_reconcile_required","video_wallet_period_expired","video_wallet_missing"].includes(r.error.message)?r.error.message:"video_reservation_unconfirmed";return noStoreJson({ok:false,code},{status:409})}
 return noStoreJson({ok:true,...r.data,dispatchEnabled:false});
 }catch{return noStoreJson({ok:false,code:"video_reservation_unconfirmed"},{status:409})}
}
