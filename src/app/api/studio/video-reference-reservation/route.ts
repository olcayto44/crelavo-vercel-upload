import {z} from "zod";
import {createHash} from "node:crypto";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {centralVideoQuote} from "@/lib/studio-agent/central-video-policy";
import {studioReferenceTransferPlan} from "@/lib/studio-agent/studio-video-reference-transfer";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
const quote=z.strictObject({modelId:z.literal("magi-2"),packId:z.enum(["controlled_1080p_video_test","premium_video"]),prompt:z.string().trim().min(1).max(1500),duration:z.number().int().min(4).max(30),aspect:z.enum(["16:9","9:16","1:1"])});
const base={id:uuid,quote,selections:z.array(z.strictObject({itemId:uuid,version:z.number().int().positive(),mediaId:uuid})).min(1).max(20)};
const input=z.discriminatedUnion("action",[z.strictObject({action:z.literal("quote"),...base}),z.strictObject({action:z.literal("reserve"),...base,referencePlanHash:hash,confirmHold:z.literal(true),confirmReferenceTransfer:z.literal(true)})]);
async function context(req:Request){
 if(process.env.VERCEL_ENV!=="preview"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_VIDEO_REFERENCE_TEST_ENABLED!=="1"||process.env.CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED!=="1"||process.env.CRELAVO_STUDIO_VIDEO_RESERVATION_TEST_ENABLED!=="1")return {error:noStoreJson({ok:false,code:"reference_pilot_disabled"},{status:403})};
 const token=bearerTokenFromRequest(req);if(!token)return {error:noStoreJson({ok:false,code:"sign_in"},{status:401})};
 const db=supabaseAdmin(),a=await db.auth.getUser(token),u=a.data.user;
 if(a.error||!u?.email_confirmed_at||u.id!==process.env.CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID)return {error:noStoreJson({ok:false,code:"verified_test_account_required"},{status:403})};
 return {db,owner:u.id};
}
export async function GET(req:Request){
 try{
 const ctx=await context(req);if(ctx.error)return ctx.error;
 const limit=rateLimit({key:"studio-ref-list:"+ctx.owner,limit:10,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const items=await ctx.db.from("studio_library_items").select("id,name,kind,latest_version").eq("user_id",ctx.owner).is("archived_at",null).in("kind",["character","object","environment","voice"]).order("updated_at",{ascending:false}).limit(30);
 if(items.error)throw Error("library_unavailable");
 const rows=items.data??[],ids=rows.map(i=>i.id);
 const links=ids.length?await ctx.db.from("studio_library_media_links").select("item_id,version,media_id").eq("user_id",ctx.owner).in("item_id",ids).limit(60):{data:[],error:null};
 if(links.error)throw Error("library_unavailable");
 const candidates=(links.data??[]).filter(l=>rows.some(i=>i.id===l.item_id&&i.latest_version===l.version)).slice(0,30);
 const entries=[];
 for(const l of candidates){
  const i=rows.find(x=>x.id===l.item_id)!;
  const r=await ctx.db.rpc("studio_video_resolve_reference",{p_user:ctx.owner,p_item:i.id,p_version:l.version,p_media:l.media_id});
  if(r.error)throw Error("library_unavailable");
  if(Array.isArray(r.data)&&r.data.length===1)entries.push({itemId:i.id,version:l.version,mediaId:l.media_id,name:String(i.name).slice(0,100),role:r.data[0].role,kind:r.data[0].kind});
 }
 return noStoreJson({ok:true,entries,dispatchEnabled:false});
 }catch{return noStoreJson({ok:false,code:"reference_library_unavailable"},{status:503})}
}
export async function POST(req:Request){
 try{
 if(req.headers.get("origin")!==new URL(req.url).origin)return noStoreJson({ok:false,code:"invalid_origin"},{status:403});
 const ctx=await context(req);if(ctx.error)return ctx.error;
 const limit=rateLimit({key:"studio-reference-quote:"+ctx.owner,limit:10,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const reader=req.body?.getReader();if(!reader)return noStoreJson({ok:false,code:"invalid_input"},{status:400});
 const chunks:Uint8Array[]=[];let size=0;try{for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>8192){await reader.cancel();return noStoreJson({ok:false,code:"invalid_input"},{status:413})}chunks.push(v.value)}}finally{reader.releaseLock()}
 const parsed=input.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return noStoreJson({ok:false,code:"invalid_input"},{status:400});
 const p=parsed.data;
 const wallet=await ctx.db.from("credit_balances").select("balance,reserved").eq("user_id",ctx.owner).maybeSingle();
 if(wallet.error||!wallet.data)throw Error("wallet_unavailable");
 const q=centralVideoQuote(p.quote,ctx.owner,Number(wallet.data.balance)-Number(wallet.data.reserved));
 const references=[];
 for(const s of p.selections){
  const r=await ctx.db.rpc("studio_video_resolve_reference",{p_user:ctx.owner,p_item:s.itemId,p_version:s.version,p_media:s.mediaId});
  if(r.error||!Array.isArray(r.data)||r.data.length!==1)throw Error("reference_rights_changed");
  const a=r.data[0];
  references.push({itemId:a.item_id,version:a.version,role:a.role,mediaId:a.media_id,sha256:a.sha256,kind:a.kind,mime:a.mime,bytes:a.bytes,durationMs:a.duration_ms});
 }
 const plan=studioReferenceTransferPlan({owner:ctx.owner,reservationId:p.id,quoteHash:q.planHash,prompt:p.quote.prompt,duration:p.quote.duration,aspect:p.quote.aspect,references});
 const requestHash=createHash("sha256").update(JSON.stringify({version:"studio-video-reference-request-v1",planHash:plan.planHash})).digest("hex");
 if(p.action==="quote")return noStoreJson({ok:true,...q,id:p.id,referencePlanHash:plan.planHash,referenceCount:references.length,referenceTransferReady:false});
 if(p.referencePlanHash!==plan.planHash)return noStoreJson({ok:false,code:"reference_quote_changed"},{status:409});
 if(process.env.CRELAVO_STUDIO_VIDEO_REFERENCE_TARIFF_VERIFIED!=="1"||process.env.CRELAVO_STUDIO_VIDEO_TARIFF_VERIFIED!=="1")return noStoreJson({ok:false,code:"reference_tariff_unapproved"},{status:409});
 const tariff=process.env.CRELAVO_STUDIO_VIDEO_TEST_TARIFF_VERSION;if(!tariff)throw Error("tariff_unapproved");
 const r=await ctx.db.rpc("studio_video_reserve_reference",{p_user:ctx.owner,p_id:p.id,p_quote:q.planHash,p_tariff:tariff,p_pack:q.packId,p_duration:p.quote.duration,p_aspect:p.quote.aspect,p_prompt:p.quote.prompt,p_plan:plan.planHash,p_request:requestHash,p_refs:plan.references});
 if(r.error)throw Error("reference_hold_unconfirmed");
 return noStoreJson({ok:true,...r.data,dispatchEnabled:false});
 }catch{return noStoreJson({ok:false,code:"reference_request_unconfirmed"},{status:409})}
}
