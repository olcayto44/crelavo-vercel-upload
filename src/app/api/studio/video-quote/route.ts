import {customerVideoTariff,customerVideoUserAllowed,customerVideoReadEnabled,isolatedVideoReadEnabled,isolatedVideoReadUser} from "@/lib/studio-agent/customer-video-config";
import {liveVideoEnabled} from "@/lib/studio-agent/video-live-config";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {centralVideoQuote,recommendCentralVideoQuote,videoRecommendationEvidence,videoRecommendationRequest} from "@/lib/studio-agent/central-video-policy";
import {rateLimit,rateLimitResponse} from "@/lib/security";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function POST(req:Request){
 const isolated=process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED==="1";
 const production=process.env.VERCEL_ENV==="production"&&process.env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true";
 const readTest=isolatedVideoReadEnabled();
 if(!isolated&&!production&&!readTest)return reply({ok:false,code:"video_quote_environment_disabled"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
  const db=supabaseAdmin(),{data,error}=await db.auth.getUser(token);
  if(error||!data.user?.id||!(data.user.email_confirmed_at||data.user.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  const owner=data.user.id;if(readTest&&!await isolatedVideoReadUser(db,data.user))return reply({ok:false,code:"fixture_required"},403);if(!readTest&&isolated&&process.env.CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID!==owner)return reply({ok:false,code:"video_quote_test_account_required"},403);
  const limit=rateLimit({key:"central-video-quote:"+owner,limit:20,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);
  const chunks:Uint8Array[]=[];let size=0;try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>8192){await reader.cancel();return reply({ok:false,code:"invalid_input"},413)}chunks.push(next.value)}}finally{reader.releaseLock()}
  let input:unknown;try{input=JSON.parse(Buffer.concat(chunks).toString("utf8"))}catch{return reply({ok:false,code:"invalid_input"},400)}
  const wallet=await db.from("credit_balances").select("balance,reserved").eq("user_id",owner).maybeSingle();
  if(wallet.error||!wallet.data)return reply({ok:false,code:"credit_read_failed"},503);
  try{const available=Number(wallet.data.balance)-Number(wallet.data.reserved);
   if(input&&typeof input==="object"&&Object.hasOwn(input,"action")){
    const request=videoRecommendationRequest.parse(input);
    const preflight=await db.from("studio_video_provider_preflight").select("state,completed_at,result").eq("suite","video-provider-readiness-v2").maybeSingle();
    const evidence=videoRecommendationEvidence(preflight.error?null:preflight.data,request.input.duration);
    const result=recommendCentralVideoQuote(request.input,owner,available,evidence);
    return reply({ok:true,...result,estimateOnly:true});
   }
   const quote=centralVideoQuote(input,owner,available);
   let liveMode:"owner"|"customer"|null=null;
   if(production&&liveVideoEnabled()&&owner===process.env.CRELAVO_VIDEO_LIVE_CANARY_ID&&!!process.env.ADMIN_EMAIL?.trim()&&data.user.email?.trim().toLowerCase()===process.env.ADMIN_EMAIL.trim().toLowerCase())liveMode="owner";
   else if(production&&customerVideoUserAllowed(owner)){
    const [gate,tariff]=await Promise.all([db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).maybeSingle(),db.from("studio_video_live_tariffs").select("enabled,credits,max_micro_usd,pack_id").eq("version",customerVideoTariff).maybeSingle()]);
    if(!gate.error&&!tariff.error&&gate.data?.enabled===true&&tariff.data?.enabled===true&&tariff.data.credits===600&&tariff.data.max_micro_usd===320000&&tariff.data.pack_id==="controlled_1080p_video_test")liveMode="customer";
   }
   return reply({ok:true,...quote,liveMode});}catch{return reply({ok:false,code:"invalid_video_plan"},400)}
 }catch{return reply({ok:false,code:"video_quote_unavailable"},503)}
}
