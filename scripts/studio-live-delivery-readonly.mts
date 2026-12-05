// One-shot existing owner delivery verification. No generation, writes, payment or public file output.
import {createClient} from "@supabase/supabase-js";
import {createHash} from "node:crypto";
import {crc32} from "node:zlib";
import {buildDeliveryEntries,buildDeliveryZip} from "../src/lib/automatic-delivery-builder.ts";
import {websiteCreditDeliveryProof} from "../src/lib/assistant-work/website-paid-delivery.ts";
import {websiteHasAdminPackage} from "../src/lib/website-customer-delivery.ts";
const env=process.env,origin="https://yahegfagwxvixjnybkaw.supabase.co";
const ensure=(ok:unknown,code:string)=>{if(!ok)throw Error(code)};
const digest=(b:Uint8Array)=>createHash("sha256").update(b).digest("hex");
const limit=50*1024*1024;
function archiveProof(zip:Uint8Array,entries:{name:string;content:string|Uint8Array}[]){
 const b=Buffer.from(zip);ensure(b.length>22&&b.length<=limit&&entries.length>0&&entries.length<=100,"zip_bounds");
 const end=b.length-22;ensure(b.readUInt32LE(end)===0x06054b50&&b.readUInt16LE(end+8)===entries.length&&b.readUInt16LE(end+10)===entries.length,"zip_end");
 const central=b.readUInt32LE(end+16);ensure(central+b.readUInt32LE(end+12)===end,"zip_directory");
 let at=0,dir=central;const names=new Set<string>();
 for(const entry of entries){
  ensure(!names.has(entry.name)&&!entry.name.startsWith("/")&&!entry.name.includes("\\")&&entry.name.split("/").every(p=>p&&p!=="."&&p!==".."),"zip_path");
  names.add(entry.name);ensure(at+30<=central&&b.readUInt32LE(at)===0x04034b50&&b.readUInt16LE(at+8)===0,"zip_local_header");
  const nameLen=b.readUInt16LE(at+26),extra=b.readUInt16LE(at+28),len=b.readUInt32LE(at+22),start=at+30+nameLen+extra,stop=start+len;
  ensure(stop<=central&&b.toString("utf8",at+30,at+30+nameLen)===entry.name&&b.readUInt32LE(at+18)===len,"zip_entry");
  const content=b.subarray(start,stop),expected=Buffer.from(typeof entry.content==="string"?Buffer.from(entry.content):entry.content);
  ensure(content.equals(expected)&&b.readUInt32LE(at+14)===crc32(content),"zip_content_crc");
  ensure(dir+46<=end&&b.readUInt32LE(dir)===0x02014b50&&b.readUInt32LE(dir+42)===at&&b.readUInt32LE(dir+16)===crc32(content)&&b.readUInt32LE(dir+24)===len,"zip_central_entry");
  const n=b.readUInt16LE(dir+28),x=b.readUInt16LE(dir+30),comment=b.readUInt16LE(dir+32);
  ensure(b.toString("utf8",dir+46,dir+46+n)===entry.name,"zip_central_name");dir+=46+n+x+comment;at=stop;
 }
 ensure(at===central&&dir===end&&names.has("source/index.html")&&names.has("source/styles.css"),"zip_source_missing");
 return {entries:names.size,bytes:b.length,sourceFiles:[...names].filter(n=>n.startsWith("source/")).length,crcVerified:true,sha256Computed:digest(b).length===64};
}
async function main(){
 if(env.CRELAVO_STUDIO_DELIVERY_READONLY_QA!=="1")return;
 const result:{website:unknown;video:unknown;paidDispatch:false;creditsChanged:false}={website:null,video:null,paidDispatch:false,creditsChanged:false};
 ensure(env.VERCEL_ENV==="production"&&env.VERCEL_GIT_COMMIT_REF==="integration/crelavo-final-20261205"&&env.NEXT_PUBLIC_SUPABASE_URL===origin&&!!env.SUPABASE_SERVICE_ROLE_KEY&&!!env.ADMIN_EMAIL,"scope");
 const db=createClient(origin,env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const profile=await db.from("profiles").select("id").eq("email",env.ADMIN_EMAIL!.trim().toLowerCase()).limit(2);
 ensure(!profile.error&&profile.data?.length===1,"owner_profile");
 const owner=profile.data![0].id,auth=await db.auth.admin.getUserById(owner);
 ensure(!auth.error&&auth.data.user?.email_confirmed_at&&auth.data.user.email?.trim().toLowerCase()===env.ADMIN_EMAIL!.trim().toLowerCase(),"owner_identity");
 const run=async(fn:()=>Promise<unknown>)=>{try{return {ok:true,...await fn() as object}}catch(e){const code=e instanceof Error?e.message:"unconfirmed";return {ok:false,code:/^[a-z0-9_]{1,80}$/.test(code)?code:"unconfirmed"}}};
 result.website=await run(async()=>{
  const r=await db.from("website_credit_reservations").select("production_id,state,credits").eq("user_id",owner).eq("state","settled").limit(2);
  ensure(!r.error&&r.data?.length===1,"owner_settled_website");
  const p=await db.from("production_requests").select("*").eq("id",r.data![0].production_id).eq("user_id",owner).maybeSingle();
  ensure(!p.error&&p.data&&websiteCreditDeliveryProof(p.data,r.data![0])&&!websiteHasAdminPackage(p.data.output_json),"website_credit_delivery_proof");
  const entries=buildDeliveryEntries(p.data),zip=buildDeliveryZip(entries),proof=archiveProof(zip,entries);
  ensure(Array.isArray(p.data.output_json?.websiteFiles)&&p.data.output_json.websiteFiles.length>0,"website_original_files");
  const ev=await db.from("website_provider_usage").select("state",{head:true,count:"exact"}).eq("production_id",p.data.id).eq("user_id",owner).eq("state","metered");
  ensure(!ev.error&&Number.isSafeInteger(ev.count)&&Number(ev.count)>0,"website_usage_missing");
  return {...proof,originalFiles:p.data.output_json.websiteFiles.length,chargedCredits:r.data![0].credits,meteredCalls:ev.count,invoiceVerified:false,authenticatedBrowserDownload:false};
 });
 result.video=await run(async()=>{
  const r=await db.from("studio_video_live_reservations").select("id,state,credits").eq("id","3a9853c9-f12b-4a2b-b648-302852455d06").eq("user_id",owner).maybeSingle();
  ensure(!r.error&&r.data?.state==="settled","video_settled");
  const a=await db.from("studio_video_live_artifacts").select("object_path,byte_length,sha256,task_id").eq("reservation_id",r.data!.id).eq("user_id",owner).maybeSingle();
  const c=await db.from("studio_video_live_cost_proofs").select("task_id").eq("reservation_id",r.data!.id).maybeSingle();
  const k=await db.from("studio_video_live_attempts").select("task_id,state").eq("reservation_id",r.data!.id).eq("user_id",owner).maybeSingle();
  const f=a.data;ensure(!a.error&&!c.error&&!k.error&&f&&f.task_id===c.data?.task_id&&f.task_id===k.data?.task_id&&k.data?.state==="finished_review","video_receipt");
  ensure(f!.object_path===owner+"/"+r.data!.id+"/"+f!.sha256+".mp4"&&/^[a-f0-9]{64}$/.test(f!.sha256)&&Number.isSafeInteger(f!.byte_length)&&f!.byte_length<=limit,"video_path");
  const bucket=await db.storage.getBucket("studio-video-live-private");ensure(!bucket.error&&bucket.data?.public===false,"video_private");
  const signed=await db.storage.from("studio-video-live-private").createSignedUrl(f!.object_path,60);
  ensure(!signed.error&&signed.data?.signedUrl,"video_signed");
  const u=new URL(signed.data!.signedUrl);ensure(u.origin===origin&&u.pathname==="/storage/v1/object/sign/studio-video-live-private/"+f!.object_path&&u.searchParams.has("token"),"video_signed_scope");
  const res=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(30000)});
  ensure(res.ok&&res.body&&res.headers.get("content-type")?.split(";")[0]==="video/mp4","video_fetch");
  const reader=res.body!.getReader(),hash=createHash("sha256");let bytes=0;
  try{for(;;){const x=await reader.read();if(x.done)break;bytes+=x.value.length;ensure(bytes<=f!.byte_length&&bytes<=limit,"video_bytes");hash.update(x.value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  ensure(bytes===f!.byte_length&&hash.digest("hex")===f!.sha256,"video_hash");
  return {bytes,editorTransportSourceVerified:true,privateSignedReadback:true,actualBrowserTimelineImport:false};
 });
 console.log("STUDIO_LIVE_DELIVERY_READONLY "+JSON.stringify(result));
}
main().catch(e=>console.log("STUDIO_LIVE_DELIVERY_READONLY "+JSON.stringify({ok:false,code:/^[a-z0-9_]{1,80}$/.test(String(e?.message))?e.message:"unconfirmed",paidDispatch:false,creditsChanged:false})));
