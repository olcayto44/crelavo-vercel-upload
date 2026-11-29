import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {InlineChatSchema,prepareInlineChat,callInlineChat} from "@/lib/assistant-work/inline-chat";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=45;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function POST(req:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true")return reply({ok:false,code:"not_live"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
 const db=supabaseAdmin(),auth=await db.auth.getUser(token);
 if(auth.error||!auth.data.user?.id||!(auth.data.user.email_confirmed_at||auth.data.user.confirmed_at)||auth.data.user.is_anonymous)return reply({ok:false,code:"sign_in"},401);
 const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid"},400);
 const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>30000){await reader.cancel();return reply({ok:false,code:"input_limit"},413)}chunks.push(r.value)}}finally{reader.releaseLock()}
 let parsed;try{parsed=InlineChatSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));prepareInlineChat(parsed)}catch{return reply({ok:false,code:"input_limit"},400)}
 const key=process.env.OPENAI_API_KEY?.trim();if(!key)return reply({ok:false,code:"unavailable"},503);
 // Durable claim before any paid provider call. No retries or alternate providers.
 const claim=await db.rpc("crelavo_claim_inline_chat",{p_user:auth.data.user.id,p_request:parsed.requestId});
 if(claim.error)return reply({ok:false,code:"unavailable"},503);
 if(claim.data!=="claimed")return reply({ok:false,code:claim.data==="daily_user_limit"||claim.data==="daily_system_limit"?"daily_limit":"duplicate"},429);
 const answer=await callInlineChat(parsed,key);
 return reply({ok:true,reply:answer.reply,proposal:answer.proposal,spend:false,productionStarted:false});
 }catch{return reply({ok:false,code:"unavailable",spend:false,productionStarted:false},503)}
}
