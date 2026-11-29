import {z} from "zod";
import {libraryAuth} from "@/lib/studio-agent/library-environment";
import {rateLimit} from "@/lib/security";
import {minimumPublishedCreditMicroUSD} from "@/lib/studio-agent/stage-commercial-policy";
export const dynamic="force-dynamic";export const runtime="nodejs";
const id=z.string().uuid();
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 try{
  const a=await libraryAuth(req);if(!a)return out({ok:false},403);
  const u=new URL(req.url),collection=id.safeParse(u.searchParams.get("collection")),raw=u.searchParams.get("id");
  if(!collection.success)return out({ok:false},400);
  if(raw!==null){
   const key=id.safeParse(raw);if(!key.success)return out({ok:false},400);
   const r=await a.db.from("studio_storyboards").select("id,collection_id,plan_hash,draft,total_seconds,estimated_micro_usd,budget_micro_usd").eq("user_id",a.user).eq("collection_id",collection.data).eq("id",key.data).maybeSingle();
   if(r.error||!r.data)return out({ok:false},404);
   const s=await a.db.from("studio_storyboard_scenes").select("scene_id,title,ordinal,duration_seconds,depends_on,state").eq("user_id",a.user).eq("storyboard_id",key.data).order("ordinal");
   if(s.error)return out({ok:false},503);
   return out({ok:true,record:r.data,scenes:s.data,dispatchEnabled:false});
  }
  const r=await a.db.from("studio_storyboards").select("id,title,plan_hash,total_seconds,estimated_micro_usd,created_at").eq("user_id",a.user).eq("collection_id",collection.data).order("created_at",{ascending:false}).limit(100);
  if(r.error)throw Error("storyboard_list");
  return out({ok:true,records:r.data??[]});
 }catch{return out({ok:false,code:"storyboard_unavailable"},503)}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return out({ok:false},403);
 try{
  const a=await libraryAuth(req);if(!a)return out({ok:false},403);
  if(!rateLimit({key:"storyboard-delete:"+a.user,limit:10,windowMs:60000}).allowed)return out({ok:false},429);
  const rd=req.body?.getReader();if(!rd)return out({ok:false},400);
  let n=0;const parts:Uint8Array[]=[];try{for(;;){const r=await rd.read();if(r.done)break;n+=r.value.length;if(n>4096){await rd.cancel();return out({ok:false},413)}parts.push(r.value)}}finally{rd.releaseLock()}
  const x=z.discriminatedUnion("action",[z.strictObject({action:z.literal("delete_draft"),id,collection:id}),z.strictObject({action:z.literal("queue_check"),id,collection:id,expectedHash:z.string().regex(/^[a-f0-9]{64}$/)})]).safeParse(JSON.parse(Buffer.concat(parts).toString("utf8")));
  if(!x.success)return out({ok:false},400);
  if(x.data.action==="queue_check"){
   if(a.scope!=="isolated")return out({ok:false},403);
   const f=await a.db.from("studio_storyboards").select("id,plan_hash").eq("id",x.data.id).eq("user_id",a.user).eq("collection_id",x.data.collection).maybeSingle();
   if(f.error||!f.data||f.data.plan_hash!==x.data.expectedHash)return out({ok:false,code:"plan_changed"},409);
   const unit=minimumPublishedCreditMicroUSD();
   const r=await a.db.rpc("studio_storyboard_queue_check",{p_user:a.user,p_storyboard:x.data.id,p_hash:f.data.plan_hash,p_unit:unit});
   if(r.error||r.data?.dispatchEnabled!==false||r.data?.tariffApproved!==false)return out({ok:false,code:"queue_check_unavailable"},409);
   return out({ok:true,queue:r.data});
  }
  const r=await a.db.from("studio_storyboards").delete().eq("user_id",a.user).eq("collection_id",x.data.collection).eq("id",x.data.id).select("id").maybeSingle();
  if(r.error||!r.data)return out({ok:false},404);
  return out({ok:true});
 }catch{return out({ok:false},503)}
}
