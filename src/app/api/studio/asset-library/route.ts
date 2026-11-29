import {z} from "zod";
import {bearerTokenFromRequest} from "@/lib/supabase";
import {rateLimit} from "@/lib/security";
import {poyoCanaryEnvironment} from "@/lib/studio-agent/poyo-magi-canary-service";
export const runtime="nodejs";export const dynamic="force-dynamic";
const id=z.string().uuid(),kind=z.enum(["character","voice","environment","object","style","motion","sound"]);
const str=z.string().trim().max(1500);
const draft=z.strictObject({description:str,tags:z.array(z.string().trim().min(1).max(40)).max(20),attributes:z.record(z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),str).refine(x=>Object.keys(x).length<=15)});
const schema=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("save"),id:id.nullable(),expectedVersion:z.number().int().min(0).max(100),kind,name:z.string().trim().min(1).max(120),snapshot:draft}),
 z.strictObject({action:z.literal("favorite"),id,favorite:z.boolean()}),
 z.strictObject({action:z.literal("archive"),id}),
 z.strictObject({action:z.literal("history"),id})
]);
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store","X-Robots-Tag":"noindex,nofollow"}});
async function auth(req:Request){
 const env=poyoCanaryEnvironment(),token=bearerTokenFromRequest(req);
 if(!env||!token)return null;
 const a=await env.e.db.auth.getUser(token),u=a.data.user;
 if(a.error||!u||u.id!==env.owner||u.is_anonymous||!(u.email_confirmed_at||u.confirmed_at))return null;
 return {db:env.e.db,user:u.id};
}
export async function GET(req:Request){
 try{
  const a=await auth(req);if(!a)return out({ok:false},403);
  const r=await a.db.from("studio_library_items").select("id,kind,name,latest_version,favorite,updated_at").eq("user_id",a.user).is("archived_at",null).order("updated_at",{ascending:false}).limit(500);
  if(r.error)throw Error("library_list");return out({ok:true,items:r.data??[]});
 }catch{return out({ok:false,code:"library_unavailable"},503)}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return out({ok:false},403);
 try{
  const a=await auth(req);if(!a)return out({ok:false},403);
  if(!rateLimit({key:"studio-library:"+a.user,limit:40,windowMs:60000}).allowed)return out({ok:false,code:"rate_limit"},429);
  const rd=req.body?.getReader();if(!rd)return out({ok:false},400);
  const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const x=await rd.read();if(x.done)break;size+=x.value.length;if(size>32000){await rd.cancel();return out({ok:false,code:"input_limit"},413)}chunks.push(x.value)}}finally{rd.releaseLock()}
  const v=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!v.success)return out({ok:false,code:"invalid_request"},400);
  const x=v.data;
  if(x.action==="save"){
   const r=await a.db.rpc("studio_library_save",{p_user:a.user,p_item:x.id,p_expected_version:x.expectedVersion,p_kind:x.kind,p_name:x.name,p_snapshot:x.snapshot,p_media:[]});
   if(r.error)return out({ok:false,code:r.error.message==="library_version_conflict"?"version_conflict":"save_rejected"},409);
   return out({ok:true,item:r.data});
  }
  if(x.action==="history"){
   const item=await a.db.from("studio_library_items").select("id").eq("id",x.id).eq("user_id",a.user).is("archived_at",null).maybeSingle();
   if(item.error||!item.data)return out({ok:false},404);
   const r=await a.db.from("studio_library_versions").select("version,snapshot,created_at").eq("item_id",x.id).eq("user_id",a.user).order("version",{ascending:false}).limit(100);
   if(r.error)throw Error("history");return out({ok:true,versions:r.data});
  }
  const r=await a.db.from("studio_library_items").update(x.action==="archive"?{archived_at:new Date().toISOString(),updated_at:new Date().toISOString()}:{favorite:x.favorite}).eq("id",x.id).eq("user_id",a.user).is("archived_at",null).select("id").maybeSingle();
  if(r.error||!r.data)return out({ok:false},404);
  return out({ok:true});
 }catch{return out({ok:false,code:"library_unavailable"},503)}
}
