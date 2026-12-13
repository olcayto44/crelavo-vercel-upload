import {createHash} from "node:crypto";
import {exclusiveDraftInput,exclusiveDraftModel,exclusiveDraftStages,type ExclusiveDraft} from "@/lib/studio-agent/exclusive-production-contract";
import {exclusiveModelArchives} from "@/lib/studio-agent/exclusive-model-archives.server";
import {exclusiveAcceptedPoses} from "@/lib/studio-agent/exclusive-poses.server";
import {exclusivePortraits} from "@/lib/studio-agent/exclusive-portraits.server";
import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
export const runtime="nodejs";export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
const uuid=z.string().uuid(),kinds=["character","product","location","wardrobe","voice","style","reference"];

type DB=ReturnType<typeof supabaseAdmin>;
async function context(req:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true")return {error:reply({ok:false,code:"reference_unavailable"},503)} as const;
 const token=bearerTokenFromRequest(req);if(!token)return {error:reply({ok:false,code:"sign_in"},401)} as const;
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return {error:reply({ok:false,code:"verified_account_required"},403)} as const;
 const limit=rateLimit({key:"studio-reference:"+user.id,limit:30,windowMs:60000});if(!limit.allowed)return {error:rateLimitResponse(limit.resetAt)} as const;
 return {db,owner:user.id} as const;
}
async function readReference(db:DB,owner:string,id:string){
  const a=await db.from("studio_assets").select("id,project_id,label,kind,bucket_id,object_path,content_type,byte_size,metadata").eq("id",id).eq("user_id",owner).eq("kind","reference").eq("bucket_id","studio-private").maybeSingle();
  if(a.error)return reply({ok:false,code:"reference_unavailable"},503);if(!a.data)return reply({ok:false,code:"reference_not_found"},404);
  const row=a.data,meta=row.metadata??{},kind=meta.referenceKind,mime=String(row.content_type??""),bytes=Number(row.byte_size),prefix=owner+"/"+row.project_id+"/";
  if(!uuid.safeParse(row.project_id).success||!kinds.includes(kind)||meta.permission!==true||!Number.isSafeInteger(bytes)||bytes<1||bytes>25000000||! /^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|wav|ogg|webm))$/.test(mime)||kind==="voice"&&!mime.startsWith("audio/")||kind==="character"&&!/^(image|video)\//.test(mime)||typeof row.object_path!=="string"||!row.object_path.startsWith(prefix))return reply({ok:false,code:"reference_not_eligible"},409);
  const filename=row.object_path.slice(prefix.length);if(!/^[0-9a-f-]{36}\.(png|jpg|webp|gif|mp4|webm|mov|mp3|m4a|wav|ogg)$/i.test(filename))return reply({ok:false,code:"reference_path_invalid"},409);
  const [p,bucket]=await Promise.all([db.from("studio_projects").select("id").eq("id",row.project_id).eq("user_id",owner).eq("category","elements").maybeSingle(),db.storage.getBucket("studio-private")]);
  if(p.error||bucket.error)return reply({ok:false,code:"reference_unavailable"},503);
  if(!p.data||bucket.data?.public!==false)return reply({ok:false,code:"reference_not_eligible"},409);
  const listed=await db.storage.from("studio-private").list(prefix.slice(0,-1),{search:filename,limit:2});
  const object=listed.data?.find(v=>v.name===filename);
  if(listed.error||!object||Number(object.metadata?.size)!==bytes||object.metadata?.mimetype!==mime)return reply({ok:false,code:"reference_storage_unconfirmed"},409);
  // This is evidence of private storage and user-declared usage permission,
  // not verified bytes, identity training, a provider URL or dispatch authority.
  return reply({ok:true,reference:{id:row.id,kind,label:String(row.label??"Reference").slice(0,100),description:String(meta.description??"").slice(0,500),mime,bytes,storageConfirmed:true},providerAttached:false,spend:false});
}
const pair=z.strictObject({name:z.string().trim().min(1).max(80),imageId:uuid,audioId:uuid});
const mutation=z.discriminatedUnion("action",[
 exclusiveDraftInput,
 pair.extend({action:z.literal("save_profile"),confirmPermission:z.literal(true)}),
 z.strictObject({action:z.literal("delete_profile")})
]);
async function verifyPair(db:DB,owner:string,p:z.infer<typeof pair>){
 if(p.imageId===p.audioId)return false;
 const [i,a]=await Promise.all([readReference(db,owner,p.imageId),readReference(db,owner,p.audioId)]);
 if(!i.ok||!a.ok)return false;
 const image=(await i.json()).reference,audio=(await a.json()).reference;
 return image?.id===p.imageId&&image.kind==="character"&&["image/png","image/jpeg","image/webp"].includes(image.mime)&&image.storageConfirmed===true&&audio?.id===p.audioId&&audio.kind==="voice"&&["audio/mpeg","audio/wav"].includes(audio.mime)&&audio.storageConfirmed===true;
}
async function limitedJson(req:Request){
 const reader=req.body?.getReader();if(!reader)throw Error("body");
 const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>8192){await reader.cancel();throw Error("size")}chunks.push(x.value)}}
 finally{reader.releaseLock()}
 const parsed=JSON.parse(Buffer.concat(chunks,size).toString("utf8"));
 if(size>2048&&parsed?.action!=="prepare_exclusive")throw Error("size");
 return parsed;
}
async function prepareExclusive(db:DB,owner:string,p:ExclusiveDraft){
 try{
  const model=exclusiveDraftModel(p),archive=exclusiveModelArchives[p.model],portrait=exclusivePortraits[p.model];
  const pose=p.pose?exclusiveAcceptedPoses[p.model+"/"+p.pose]:portrait;
  if(!Object.hasOwn(exclusiveModelArchives,p.model)||!Object.hasOwn(exclusivePortraits,p.model)||!archive||archive.version!==model.identityVersion||!pose)throw Error("archive_scope");
  if(p.pose&&!Object.hasOwn(exclusiveAcceptedPoses,p.model+"/"+p.pose))throw Error("pose_scope");
  const bucket=await db.storage.getBucket("studio-private");if(bucket.error||bucket.data?.public!==false)throw Error("private_storage_required");
  const store=db.storage.from("studio-private");
  const [manifest,reference]=await Promise.all([store.download(archive.manifestPath),store.download(pose.path)]);
  if(manifest.error||!manifest.data||manifest.data.size<32||manifest.data.size>1000000||reference.error||!reference.data||reference.data.size!==pose.bytes)throw Error("archive_unavailable");
  const hash=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
  if(hash(Buffer.from(await manifest.data.arrayBuffer()))!==archive.manifestSha256||hash(Buffer.from(await reference.data.arrayBuffer()))!==pose.sha256)throw Error("archive_integrity");
  const refs:{kind:string;id:string;bytes:number;mime:string}[]=[];
  for(const [id,kind] of [[p.format!=="image"&&["own_recording","own_voice_clone"].includes(p.voiceMode)?p.voiceId:"","voice"],[p.location==="custom_reference"?p.locationDetail:"","location"]] as const){
   if(!id)continue;
   const r=await readReference(db,owner,id);if(!r.ok)throw Error("reference_unconfirmed");const v=(await r.json()).reference;
   if(v?.id!==id||v.kind!==kind||v.storageConfirmed!==true||!v.mime.startsWith(kind==="voice"?"audio/":"image/"))throw Error("reference_scope");
   refs.push({kind,id,bytes:v.bytes,mime:v.mime});
  }
  const wallet=await db.from("credit_balances").select("balance,reserved").eq("user_id",owner).maybeSingle();
  if(wallet.error||!wallet.data||!Number.isSafeInteger(wallet.data.balance)||!Number.isSafeInteger(wallet.data.reserved)||wallet.data.reserved<0||wallet.data.balance<wallet.data.reserved)throw Error("wallet_unconfirmed");
  const planHash=hash(JSON.stringify({version:1,owner,draft:p,manifest:archive.manifestSha256,reference:pose.sha256,refs}));
  return reply({ok:true,model:model.slug,identityVersion:model.identityVersion,format:p.format,pose:p.pose||"anchor",planHash,referenceVerified:true,manifestVerified:true,availableCredits:wallet.data.balance-wallet.data.reserved,tariffCredits:null,...exclusiveDraftStages(p),productionStarted:false,reservedCredits:0});
 }catch{return reply({ok:false,code:"exclusive_preflight_unconfirmed",spend:false,productionEnabled:false},409)}
}
export async function GET(req:Request){
 try{
  const c=await context(req);if("error" in c)return c.error;
  const params=new URL(req.url).searchParams;
  if(params.get("exclusiveChoices")==="1"){
   const r=await c.db.from("studio_assets").select("id,label,content_type,metadata").eq("user_id",c.owner).eq("kind","reference").eq("bucket_id","studio-private").in("metadata->>referenceKind",["voice","location"]).order("created_at",{ascending:false}).limit(100);
   if(r.error)return reply({ok:false,code:"reference_unavailable"},503);
   const entries=(r.data??[]).filter(a=>uuid.safeParse(a.id).success&&a.metadata?.permission===true&&(a.metadata?.referenceKind==="voice"?/^audio\/(mpeg|wav|mp4|ogg|webm)$/.test(a.content_type??""):a.metadata?.referenceKind==="location"&&/^image\/(png|jpeg|webp|gif)$/.test(a.content_type??""))).map(a=>({id:a.id,label:String(a.label??"Reference").slice(0,100),kind:a.metadata.referenceKind,mime:a.content_type}));
   return reply({ok:true,entries,spend:false,providerAttached:false});
  }
  if(params.get("profile")==="1"){
   const r=await c.db.from("studio_character_profiles").select("name,image_id,audio_id").eq("user_id",c.owner).maybeSingle();
   if(r.error)return reply({ok:false,code:"profile_unavailable"},503);
   if(!r.data)return reply({ok:true,profile:null,spend:false});
   const parsed=pair.safeParse({name:r.data.name,imageId:r.data.image_id,audioId:r.data.audio_id});
   if(!parsed.success||!await verifyPair(c.db,c.owner,parsed.data))return reply({ok:false,code:"profile_reference_unconfirmed"},409);
   return reply({ok:true,profile:parsed.data,spend:false});
  }
  const id=uuid.safeParse(params.get("id"));if(!id.success)return reply({ok:false,code:"invalid_reference"},400);
  return await readReference(c.db,c.owner,id.data);
 }catch{return reply({ok:false,code:"reference_unavailable"},503)}
}
export async function POST(req:Request){
 try{
  if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
  const c=await context(req);if("error" in c)return c.error;
  let p;try{p=mutation.parse(await limitedJson(req))}catch{return reply({ok:false,code:"invalid_profile"},400)}
  if(p.action==="prepare_exclusive")return await prepareExclusive(c.db,c.owner,p);
  if(p.action==="delete_profile"){
   const r=await c.db.from("studio_character_profiles").delete().eq("user_id",c.owner);
   if(r.error)return reply({ok:false,code:"profile_unavailable"},503);
   return reply({ok:true,profile:null,spend:false});
  }
  const profile={name:p.name,imageId:p.imageId,audioId:p.audioId};
  if(!await verifyPair(c.db,c.owner,profile))return reply({ok:false,code:"profile_reference_unconfirmed"},409);
  const r=await c.db.from("studio_character_profiles").upsert({user_id:c.owner,name:p.name,image_id:p.imageId,audio_id:p.audioId,updated_at:new Date().toISOString()},{onConflict:"user_id"}).select("name,image_id,audio_id").single();
  if(r.error||r.data?.name!==p.name||r.data?.image_id!==p.imageId||r.data?.audio_id!==p.audioId)return reply({ok:false,code:"profile_unconfirmed"},503);
  return reply({ok:true,profile,spend:false});
 }catch{return reply({ok:false,code:"profile_unavailable"},503)}
}
