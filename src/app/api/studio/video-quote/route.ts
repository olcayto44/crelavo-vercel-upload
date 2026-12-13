import {loadOwnedMagiAudio,magiAudioQuoteHash,magiAudioReferenceEnabled} from "@/lib/studio-agent/magi-audio-reference";
import {magi2RuntimeReady} from "@/lib/studio-agent/magi2-runtime-readiness";
import {customerVideoUserAllowed} from "@/lib/studio-agent/customer-video-config";
import {centralVideoQuote} from "@/lib/studio-agent/central-video-policy";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
// Restore only the read-only quote boundary. No reservation, payment, provider call,
// or dispatch can occur in this route, even if legacy activation flags are present.
const input=z.strictObject({modelId:z.literal("magi-2"),packId:z.literal("controlled_1080p_video_test"),duration:z.literal(4),aspect:z.enum(["16:9","9:16","1:1"]),prompt:z.string().trim().min(1).max(1500),audioReferenceId:z.string().uuid().optional(),confirmAudioTransfer:z.literal(true).optional()});
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
  const db=supabaseAdmin(),{data,error}=await db.auth.getUser(token);
  if(error||!data.user?.id||!data.user.email_confirmed_at)return reply({ok:false,code:"verified_session_required"},401);
  const owner=data.user.id,limit=rateLimit({key:"studio-quote:"+owner,limit:20,windowMs:60000});
  if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);
  const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>8192){await reader.cancel();return reply({ok:false,code:"invalid_input"},413)}chunks.push(next.value)}}finally{reader.releaseLock()}
  let parsed:unknown;try{parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"))}catch{return reply({ok:false,code:"invalid_input"},400)}
  const validated=input.safeParse(parsed);if(!validated.success)return reply({ok:false,code:"invalid_video_plan"},400);
  const [wallet,tariff]=await Promise.all([
   db.from("credit_balances").select("balance,reserved").eq("user_id",owner).maybeSingle(),
   db.from("studio_video_live_tariffs").select("version,enabled,credits,max_micro_usd,pack_id").eq("version","magi2-customer-v1").maybeSingle()
  ]);
  if(wallet.error||!wallet.data)return reply({ok:false,code:"credit_read_failed"},503);
  if(tariff.error||!tariff.data?.enabled||tariff.data.pack_id!==validated.data.packId||tariff.data.credits!==600||tariff.data.max_micro_usd!==320000)return reply({ok:false,code:"tariff_unavailable"},503);
  const balance=Number(wallet.data.balance),reserved=Number(wallet.data.reserved);
  if(wallet.data.balance==null||wallet.data.reserved==null||!Number.isSafeInteger(balance)||!Number.isSafeInteger(reserved)||balance<reserved||reserved<0)return reply({ok:false,code:"credit_read_failed"},503);
  const {audioReferenceId,confirmAudioTransfer,...video}=validated.data;
  if(Boolean(audioReferenceId)!==Boolean(confirmAudioTransfer))return reply({ok:false,code:"audio_reference_confirmation_required"},400);
  let ref:{id:string;sha256:string}|undefined;
  if(audioReferenceId){if(!magiAudioReferenceEnabled()||!customerVideoUserAllowed(owner))return reply({ok:false,code:"audio_reference_disabled"},409);try{const a=await loadOwnedMagiAudio(db,owner,audioReferenceId);ref={id:a.id,sha256:a.sha256}}catch{return reply({ok:false,code:"audio_reference_unavailable"},409)}}
  const quote=centralVideoQuote(video,owner,balance-reserved,{});
  if(quote.packageCredits!==tariff.data.credits||quote.providerCostMicroUSD!==280000||quote.providerCostMicroUSD>tariff.data.max_micro_usd)return reply({ok:false,code:"tariff_changed"},409);
  let canRequestProduction=false;
  if(customerVideoUserAllowed(owner)){const gate=await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).maybeSingle();canRequestProduction=!gate.error&&gate.data?.enabled===true&&await magi2RuntimeReady(db);}
  return reply({ok:true,canRequestProduction,modelId:quote.modelId,packId:quote.packId,packageCredits:quote.packageCredits,planHash:ref?magiAudioQuoteHash(quote.planHash,ref):quote.planHash,audioReferenceId:ref?.id??null,creditCheck:quote.creditCheck,duration:4,aspect:validated.data.aspect,nativeResolution:"1080p",tariffVersion:tariff.data.version,estimateOnly:true,dispatchEnabled:false,executionReady:false,productionStarted:false,spend:false});
 }catch{return reply({ok:false,code:"video_quote_unavailable"},503)}
}
