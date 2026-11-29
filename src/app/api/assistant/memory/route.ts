import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit} from "@/lib/security";
import {HOME_BRIEF_MODES} from "@/lib/home-brief";
import {modelOptionIds} from "@/lib/model-options";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const scopes=new Set<string>(["magi-2",...modelOptionIds,...HOME_BRIEF_MODES.map(m=>"home-"+m.id)]);
const schema=z.strictObject({scope:z.string().refine(s=>scopes.has(s)),action:z.enum(["load","save","delete"]),messages:z.array(z.strictObject({role:z.enum(["user","assistant"]),content:z.string().min(1).max(4000)})).max(20).optional()});
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function POST(req:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true")return reply({ok:false,code:"not_live"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.id||!(user.email_confirmed_at||user.confirmed_at)||user.is_anonymous)return reply({ok:false,code:"sign_in"},401);
  if(!rateLimit({key:"inline-memory:"+user.id,limit:20,windowMs:60000}).allowed)return reply({ok:false,code:"rate_limit"},429);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false},400);let bytes=0;const chunks:Uint8Array[]=[];
  try{for(;;){const r=await reader.read();if(r.done)break;bytes+=r.value.length;if(bytes>58000){await reader.cancel();return reply({ok:false,code:"size"},413)}chunks.push(r.value)}}finally{reader.releaseLock()}
  const parsed=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return reply({ok:false,code:"invalid"},400);
  const {action,scope,messages}=parsed.data;
  if(action==="load"){const r=await db.from("crelavo_inline_chat_memory").select("messages,updated_at").eq("user_id",user.id).eq("scope",scope).maybeSingle();if(r.error)throw Error("read");return reply({ok:true,messages:r.data?.messages??[],updatedAt:r.data?.updated_at??null})}
  if(action==="delete"){const r=await db.from("crelavo_inline_chat_memory").delete().eq("user_id",user.id).eq("scope",scope);if(r.error)throw Error("delete");return reply({ok:true})}
  if(!messages?.length||Buffer.byteLength(JSON.stringify(messages),"utf8")>55000)return reply({ok:false,code:"invalid"},400);
  const r=await db.from("crelavo_inline_chat_memory").upsert({user_id:user.id,scope,messages,updated_at:new Date().toISOString()},{onConflict:"user_id,scope"});if(r.error)throw Error("write");return reply({ok:true});
 }catch{return reply({ok:false,code:"unavailable"},503)}
}
