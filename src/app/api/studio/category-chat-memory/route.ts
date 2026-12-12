import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse,noStoreJson} from "@/lib/security";
import {getCategory} from "@/lib/crelavo/categoryCatalog";
import {isRetiredCategory} from "@/lib/category-public-routes";
export const runtime="nodejs";export const dynamic="force-dynamic";
const category=z.string().regex(/^[a-z][a-z0-9_]{0,63}$/).refine(id=>id!=="website"&&!isRetiredCategory(id)&&!!getCategory(id));
const msg=z.strictObject({role:z.enum(["user","assistant"]),content:z.string().min(1).max(6000)});
const schema=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("list"),category}),
 z.strictObject({action:z.literal("load"),category,id:z.string().uuid()}),
 z.strictObject({action:z.literal("save"),category,id:z.string().uuid(),version:z.number().int().min(0).max(2147483646),title:z.string().trim().min(1).max(120),messages:z.array(msg).min(1).max(24)})
]);
const reply=(body:unknown,status=200)=>noStoreJson(body,{status});
export async function POST(req:Request){
 try{
  if(process.env.VERCEL_ENV!=="production"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true")return reply({ok:false,code:"memory_disabled"},403);
  if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
  const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
  const db=supabaseAdmin(),auth=await db.auth.getUser(token);if(auth.error||!auth.data.user?.email_confirmed_at)return reply({ok:false,code:"verified_account_required"},403);
  const user=auth.data.user.id,limit=rateLimit({key:"studio-category-memory:"+user,limit:60,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);
  const chunks:Uint8Array[]=[];let bytes=0;try{for(;;){const x=await reader.read();if(x.done)break;bytes+=x.value.length;if(bytes>100000){await reader.cancel();return reply({ok:false,code:"too_large"},413)}chunks.push(x.value)}}finally{reader.releaseLock()}
  let raw:unknown;try{raw=JSON.parse(Buffer.concat(chunks).toString("utf8"))}catch{return reply({ok:false,code:"invalid_input"},400)}
  const parsed=schema.safeParse(raw);if(!parsed.success)return reply({ok:false,code:"invalid_input"},400);const p=parsed.data;
  const table=()=>db.from("studio_category_chat_threads");
  if(p.action==="list"){const rows=await table().select("id,title,version,updated_at").eq("user_id",user).eq("category",p.category).order("updated_at",{ascending:false}).limit(50);if(rows.error)throw Error("list");return reply({ok:true,threads:rows.data??[]})}
  if(p.action==="load"){const row=await table().select("id,title,version,messages").eq("user_id",user).eq("category",p.category).eq("id",p.id).maybeSingle();if(row.error)throw Error("load");if(!row.data)return reply({ok:false,code:"thread_not_found"},404);return reply({ok:true,thread:row.data})}
  // The browser transcript is untrusted planning text only. It grants no execution, billing or artifact rights.
  const fields={title:p.title,messages:p.messages,version:p.version+1,updated_at:new Date().toISOString()};
  const result=p.version===0?await table().insert({...fields,id:p.id,user_id:user,category:p.category}).select("version").maybeSingle():await table().update(fields).eq("user_id",user).eq("category",p.category).eq("id",p.id).eq("version",p.version).select("version").maybeSingle();
  if(result.error?.code==="23505"||!result.error&&!result.data)return reply({ok:false,code:"thread_version_conflict"},409);
  if(result.error||!result.data)throw Error("save");return reply({ok:true,version:result.data.version});
 }catch{return reply({ok:false,code:"memory_unavailable"},503)}
}
