import {z} from "zod";
import {randomUUID,createHash} from "node:crypto";
import {libraryAuth} from "@/lib/studio-agent/library-environment";
import {libraryMime,verifyLibraryMedia,type LibraryMime} from "@/lib/studio-agent/library-media-verification";
import {magiStudioQuote,magiRatios} from "@/lib/studio-agent/poyo-magi-full-contract";
import {rateLimit} from "@/lib/security";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
const id=z.string().uuid(),mime=z.enum(["image/jpeg","image/png","image/webp","video/mp4","video/quicktime","audio/mpeg","audio/wav"]),bucket="model-original-quarantine";
const schema=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("upload_begin"),mime,bytes:z.number().int().min(32).max(50000000),identity:z.enum(["self","authorized_person","original_or_licensed"]),face:z.boolean(),voice:z.boolean(),declare:z.literal(true)}),
 z.strictObject({action:z.literal("upload_verify"),id}),
 z.strictObject({action:z.literal("attach"),id,version:z.number().int().min(1).max(99),media:z.array(id).max(20)}),
 z.strictObject({action:z.literal("revoke"),id}),
 z.strictObject({action:z.literal("collection_create"),name:z.string().trim().min(1).max(120),description:z.string().max(1500),projectId:id.nullable(),testJob:z.boolean().default(false),items:z.array(z.strictObject({id,version:z.number().int().positive()})).min(1).max(20)}),
 z.strictObject({action:z.literal("collection_remove"),id}),
 z.strictObject({action:z.literal("template_create"),template:z.enum(["product_ad","short_film","influencer"]),projectId:id.nullable(),testJob:z.boolean().default(false)}),
 z.strictObject({action:z.literal("plan"),id,model:z.literal("magi-2"),prompt:z.string().trim().min(1).max(15000),duration:z.number().int().min(4).max(30),aspect:z.enum(magiRatios),generateAudio:z.boolean(),seed:z.number().int().min(0).max(2147483647).optional()})
]);
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 try{const a=await libraryAuth(req);if(!a)return out({ok:false},403);
 const [m,p,c,l,i,j]=await Promise.all([
 a.db.from("model_media_assets").select("id,kind,mime,bytes,state,duration_ms").eq("user_id",a.user).eq("model_id","library-asset").limit(100),
 a.db.from("studio_library_permissions").select("media_id,status,identity_kind,face_allowed,voice_allowed").eq("user_id",a.user),
 a.db.from("studio_library_collections").select("id,name,description,project_id,test_job_id").eq("user_id",a.user).order("created_at",{ascending:false}).limit(200),
 a.db.from("studio_library_collection_items").select("collection_id,item_id,version,ordinal").eq("user_id",a.user).order("ordinal").limit(4000),
 a.db.from("studio_library_media_links").select("item_id,version,media_id,ordinal").eq("user_id",a.user).order("ordinal").limit(5000),
 a.db.from("studio_agent_projects").select("id,title").eq("user_id",a.user).order("updated_at",{ascending:false}).limit(100)
 ]);
 if([m,p,c,l,i,j].some(x=>x.error))throw Error("library_read");
 return out({ok:true,media:m.data,permissions:p.data,collections:c.data,collectionItems:l.data,links:i.data,projects:j.data,testJobAvailable:!!a.job});
 }catch{return out({ok:false,code:"library_unavailable"},503)}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return out({ok:false},403);
 try{const a=await libraryAuth(req);if(!a)return out({ok:false},403);
 if(!rateLimit({key:"library-extended:"+a.user,limit:30,windowMs:60000}).allowed)return out({ok:false,code:"rate_limit"},429);
 const reader=req.body?.getReader();if(!reader)return out({ok:false},400);
 let n=0;const chunks:Uint8Array[]=[];try{for(;;){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>64000){await reader.cancel();return out({ok:false},413)}chunks.push(r.value)}}finally{reader.releaseLock()}
 const parsed=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return out({ok:false,code:"invalid_request"},400);
 const x=parsed.data;
 if(x.action==="upload_begin"){
  const rule=libraryMime[x.mime];if(x.bytes>rule.limit)return out({ok:false,code:"media_size"},400);
  const b=await a.db.storage.getBucket(bucket);if(b.error||!b.data||b.data.public||Number(b.data.file_size_limit)<x.bytes)return out({ok:false,code:"private_storage_unavailable"},503);
  const asset=randomUUID(),path=a.user+"/"+asset+"/original";
  const r=await a.db.rpc("studio_library_upload_begin",{p_user:a.user,p_id:asset,p_kind:rule.kind,p_mime:x.mime,p_bytes:x.bytes,p_identity:x.identity,p_face:x.face,p_voice:x.voice});if(r.error)return out({ok:false,code:"upload_registration_rejected"},409);
  const signed=await a.db.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});if(signed.error||!signed.data?.token)throw Error("upload_sign");
  return out({ok:true,id:asset,path,token:signed.data.token,bucket});
 }
 if(x.action==="upload_verify"){
  const r=await a.db.from("model_media_assets").select("id,kind,mime,bytes,state,object_key").eq("id",x.id).eq("user_id",a.user).eq("model_id","library-asset").single();
  if(r.error||!r.data)return out({ok:false},404);const row=r.data;
  if(row.state==="verified")return out({ok:true,state:"verified"});
  const rule=libraryMime[row.mime as LibraryMime];if(row.state!=="quarantined"||!rule||row.object_key!==a.user+"/"+x.id+"/original"||Number(row.bytes)>rule.limit)throw Error("upload_scope");
  const signed=await a.db.storage.from(bucket).createSignedUrl(row.object_key,120);
  if(signed.error||!signed.data?.signedUrl)throw Error("storage_sign");
  const url=new URL(signed.data.signedUrl),expected=a.scope==="isolated"?"https://bwzxdxqgrgbsvndinmrv.supabase.co":"https://yahegfagwxvixjnybkaw.supabase.co";
  if(url.origin!==expected||url.username||url.password||url.hash||!url.pathname.startsWith("/storage/v1/object/sign/"+bucket+"/"))throw Error("storage_origin");
  const response=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error("storage_read");
  const rd=response.body?.getReader();if(!rd)throw Error("storage_body");
  let size=0;const parts:Buffer[]=[];try{for(;;){const v=await rd.read();if(v.done)break;size+=v.value.byteLength;if(size>Number(row.bytes)||size>rule.limit)throw Error("media_size");parts.push(Buffer.from(v.value))}}finally{await rd.cancel().catch(()=>{})}
  if(size!==Number(row.bytes))throw Error("media_size");
  const proof=await verifyLibraryMedia(Buffer.concat(parts),row.mime as LibraryMime);
  const done=await a.db.from("model_media_assets").update({state:"verified",...proof}).eq("id",x.id).eq("user_id",a.user).eq("state","quarantined").eq("model_id","library-asset").select("id").maybeSingle();
  if(done.error||!done.data)throw Error("media_verification_race");
  return out({ok:true,state:"verified",permission:"pending"});
 }
 if(x.action==="attach"){const r=await a.db.rpc("studio_library_media_attach",{p_user:a.user,p_item:x.id,p_expected:x.version,p_media:x.media});if(r.error)return out({ok:false,code:"attachment_rejected"},409);return out({ok:true,version:r.data});}
 if(x.action==="revoke"){const r=await a.db.from("studio_library_permissions").update({status:"revoked",reviewed_at:new Date().toISOString(),reviewer:"owner",review_note:"Owner withdrew permission"}).eq("media_id",x.id).eq("user_id",a.user).in("status",["pending","verified"]).select("media_id").maybeSingle();if(r.error||!r.data)return out({ok:false},404);return out({ok:true});}
 if(x.action==="collection_create"){const r=await a.db.rpc("studio_library_collection_create",{p_user:a.user,p_name:x.name,p_description:x.description,p_project:x.projectId,p_test_job:x.testJob?a.job:null,p_items:x.items});if(r.error)return out({ok:false,code:"collection_rejected"},409);return out({ok:true,id:r.data});}
 if(x.action==="template_create"){const r=await a.db.rpc("studio_library_template_create",{p_user:a.user,p_template:x.template,p_project:x.projectId,p_test_job:x.testJob?a.job:null});if(r.error)return out({ok:false,code:"collection_rejected"},409);return out({ok:true,id:r.data});}
 if(x.action==="collection_remove"){const r=await a.db.from("studio_library_collections").delete().eq("id",x.id).eq("user_id",a.user).select("id").maybeSingle();if(r.error||!r.data)return out({ok:false},404);return out({ok:true});}
 const c=await a.db.from("studio_library_collections").select("id").eq("id",x.id).eq("user_id",a.user).maybeSingle();
 if(c.error||!c.data)return out({ok:false},404);
 const l=await a.db.from("studio_library_collection_items").select("item_id,version").eq("collection_id",x.id).eq("user_id",a.user).order("ordinal");
 if(l.error||!l.data?.length)throw Error("collection_empty");
 const mediaIds=new Set<string>(),lines=[x.prompt];
 for(const link of l.data){
  const [i,v,m]=await Promise.all([a.db.from("studio_library_items").select("id,kind,name").eq("id",link.item_id).eq("user_id",a.user).is("archived_at",null).single(),a.db.from("studio_library_versions").select("snapshot").eq("item_id",link.item_id).eq("user_id",a.user).eq("version",link.version).single(),a.db.from("studio_library_media_links").select("media_id").eq("item_id",link.item_id).eq("user_id",a.user).eq("version",link.version).order("ordinal")]);
  if(i.error||v.error||m.error||!i.data||!v.data)throw Error("collection_item_unavailable");
  const snapshot=v.data.snapshot;lines.push(i.data.kind+": "+i.data.name+" (V"+link.version+"). "+String(snapshot.description??"")+". "+Object.entries(snapshot.attributes??{}).map(([k,val])=>k+": "+String(val)).join("; "));
  for(const row of m.data??[])mediaIds.add(row.media_id);
 }
 const images:string[]=[],videos:string[]=[],audio:string[]=[];let vd=0,ad=0;
 for(const mid of mediaIds){
  const [m,p]=await Promise.all([a.db.from("model_media_assets").select("id,kind,state,duration_ms").eq("id",mid).eq("user_id",a.user).eq("model_id","library-asset").single(),a.db.from("studio_library_permissions").select("status,identity_kind,face_allowed,voice_allowed").eq("media_id",mid).eq("user_id",a.user).single()]);
  if(m.error||p.error||m.data?.state!=="verified"||p.data?.status!=="verified")return out({ok:false,code:"permission_review_required"},409);
  if(p.data.identity_kind!=="original_or_licensed"&&(m.data.kind==="audio"?!p.data.voice_allowed:!p.data.face_allowed))return out({ok:false,code:"permission_scope"},409);
  if(m.data.kind==="image")images.push(mid);else if(m.data.kind==="video"){videos.push(mid);vd+=Number(m.data.duration_ms)}else if(m.data.kind==="audio"){audio.push(mid);ad+=Number(m.data.duration_ms)}else throw Error("media_kind");
 }
 if(vd>30000||ad>30000||!x.generateAudio&&audio.length)return out({ok:false,code:"reference_duration_or_audio"},400);
 const base={prompt:lines.join("\n\n"),duration:x.duration,aspect:x.aspect,generateAudio:x.generateAudio,...(x.seed===undefined?{}:{seed:x.seed})};
 const quote=magiStudioQuote(mediaIds.size?{...base,mode:"references",images,videos,audio}:{...base,mode:"text"});
 const hash=createHash("sha256").update(JSON.stringify({owner:a.user,collection:x.id,versions:l.data,draft:quote.draft})).digest("hex");
 return out({ok:true,plan:{...quote,hash,collectionId:x.id,model:x.model,referenceCounts:{images:images.length,videos:videos.length,audio:audio.length},dispatchEnabled:false}});
 }catch{return out({ok:false,code:"library_operation_unconfirmed"},503)}
}
