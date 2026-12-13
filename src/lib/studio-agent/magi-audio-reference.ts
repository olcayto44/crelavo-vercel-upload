import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import ffmpeg from "ffmpeg-static";
import {z} from "zod";
import type {supabaseAdmin} from "@/lib/supabase";
import {customerVideoReadEnabled} from "./customer-video-config";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const origin="https://yahegfagwxvixjnybkaw.supabase.co",bucket="studio-private",prefix="_magi_audio_transfer";
export const magiAudioReferenceSchema=z.strictObject({id:uuid,sha256:sha});
export type MagiAudioReference=z.infer<typeof magiAudioReferenceSchema>;
type DB=ReturnType<typeof supabaseAdmin>;
export function magiAudioReferenceEnabled(env=process.env){return customerVideoReadEnabled(env)&&env.CRELAVO_MAGI_AUDIO_REFERENCE_ENABLED==="1"&&!!ffmpeg}
export function magiAudioQuoteHash(base:string,raw:unknown){sha.parse(base);const ref=magiAudioReferenceSchema.parse(raw);return createHash("sha256").update(JSON.stringify({version:"magi-audio-quote-v1",base,ref})).digest("hex")}
export async function normalizeMagiAudio(bytes:Buffer,mime:string,bin=ffmpeg){
 if(!bin||bytes.length<1||bytes.length>4*1024*1024||!["audio/mpeg","audio/wav"].includes(mime))throw Error("audio_reference_invalid");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-magi-audio-"));
 try{
  const src=join(dir,"input"),dst=join(dir,"output.pcm");
  await writeFile(src,bytes,{mode:0o600});
  await promisify(execFile)(bin,["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-protocol_whitelist","file,pipe","-f",mime==="audio/mpeg"?"mp3":"wav","-i",src,"-map","0:a:0","-vn","-sn","-dn","-t","31","-ac","1","-ar","16000","-c:a","pcm_s16le","-f","s16le",dst],{timeout:12000,maxBuffer:256000});
  const pcm=await readFile(dst);
  if(pcm.length<64000||pcm.length>960000||pcm.length%2)throw Error("audio_reference_duration");
  const h=Buffer.alloc(44);h.write("RIFF",0);h.writeUInt32LE(pcm.length+36,4);h.write("WAVEfmt ",8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(16000,24);h.writeUInt32LE(32000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write("data",36);h.writeUInt32LE(pcm.length,40);
  return Buffer.concat([h,pcm]);
 }finally{await rm(dir,{recursive:true,force:true})}
}
export async function loadOwnedMagiAudio(db:DB,owner:string,rawId:unknown){
 if(!magiAudioReferenceEnabled())throw Error("audio_reference_disabled");
 const id=uuid.parse(rawId);uuid.parse(owner);
 const r=await db.from("studio_assets").select("id,project_id,bucket_id,object_path,content_type,byte_size,metadata").eq("id",id).eq("user_id",owner).eq("kind","reference").eq("bucket_id",bucket).maybeSingle(),a=r.data;
 if(r.error||!a||a.metadata?.permission!==true||a.metadata?.referenceKind!=="voice"||!uuid.safeParse(a.project_id).success)throw Error("audio_reference_invalid");
 const mime=String(a.content_type),n=Number(a.byte_size),path=String(a.object_path),folder=owner+"/"+a.project_id+"/",name=path.slice(folder.length);
 if(!["audio/mpeg","audio/wav"].includes(mime)||!Number.isSafeInteger(n)||n<1||n>4*1024*1024||!path.startsWith(folder)||! /^[a-f0-9-]{36}\.(mp3|wav)$/i.test(name))throw Error("audio_reference_invalid");
 const store=db.storage.from(bucket);
 const [p,b,l]=await Promise.all([db.from("studio_projects").select("id").eq("id",a.project_id).eq("user_id",owner).eq("category","elements").maybeSingle(),db.storage.getBucket(bucket),store.list(folder.slice(0,-1),{search:name,limit:2})]);
 const o=l.data?.find(v=>v.name===name);
 if(p.error||!p.data||b.error||b.data?.public!==false||l.error||!o||Number(o.metadata?.size)!==n||o.metadata?.mimetype!==mime)throw Error("audio_reference_storage");
 const d=await store.download(path);if(d.error||!d.data||d.data.size!==n)throw Error("audio_reference_storage");
 const bytes=Buffer.from(await d.data.arrayBuffer()),wav=await normalizeMagiAudio(bytes,mime);
 const sha256=createHash("sha256").update(bytes).digest("hex");
 return {id,sha256,wav};
}
export function magiAudioTransferPath(owner:string,reservation:string,ref:MagiAudioReference){
 uuid.parse(owner);uuid.parse(reservation);magiAudioReferenceSchema.parse(ref);
 return prefix+"/"+owner+"/"+reservation+"/"+ref.sha256+".wav";
}
export function magiAudioSignedURL(raw:string,owner:string,reservation:string,ref:MagiAudioReference){
 const u=new URL(raw);
 if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+magiAudioTransferPath(owner,reservation,ref)||u.username||u.password||u.hash||u.searchParams.getAll("token").length!==1||!u.searchParams.get("token")||Array.from(u.searchParams.keys()).some(k=>k!=="token"))throw Error("audio_reference_url_scope");
 return u.href;
}
export async function stageMagiAudio(db:DB,owner:string,reservation:string,ref:MagiAudioReference){
 const loaded=await loadOwnedMagiAudio(db,owner,ref.id);if(loaded.sha256!==ref.sha256)throw Error("audio_reference_changed");
 const path=magiAudioTransferPath(owner,reservation,ref),store=db.storage.from(bucket);
 // The reserved non-UUID top-level folder is not writable/readable by customer RLS.
 const expected=createHash("sha256").update(loaded.wav).digest("hex");
 const upload=await store.upload(path,new Uint8Array(loaded.wav),{contentType:"audio/wav",upsert:false,cacheControl:"0"});
 const read=await store.download(path);
 if(read.error||!read.data||read.data.size!==loaded.wav.length||createHash("sha256").update(Buffer.from(await read.data.arrayBuffer())).digest("hex")!==expected)throw Error("audio_reference_readback");
 const signed=await store.createSignedUrl(path,900);
 if(signed.error||!signed.data?.signedUrl)throw Error("audio_reference_sign");
 return magiAudioSignedURL(signed.data.signedUrl,owner,reservation,ref);
}
export async function cleanupMagiAudio(db:DB,owner:string,reservation:string,ref:MagiAudioReference){
 const r=await db.storage.from(bucket).remove([magiAudioTransferPath(owner,reservation,ref)]);if(r.error)throw Error("audio_reference_cleanup_review");
}
