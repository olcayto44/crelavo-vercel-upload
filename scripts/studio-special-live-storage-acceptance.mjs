// One-shot private storage setup, no provider requests or credit changes.
import {createClient} from "@supabase/supabase-js";
import {randomUUID,createHash} from "node:crypto";
const e=process.env,prod="https://yahegfagwxvixjnybkaw.supabase.co",iso="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const hash=b=>createHash("sha256").update(b).digest("hex"),options={auth:{persistSession:false,autoRefreshToken:false}};
function ok(r,code){if(r.error||r.data==null)throw Error(code);return r.data;}
async function main(){
 if(e.RAILWAY_SERVICE_NAME!=="model-media-worker"||e.MODEL_MEDIA_TEST_DATABASE_URL!==iso||e.LIVE_ACCEPTANCE_DATABASE_ORIGIN!==prod||!e.LIVE_ACCEPTANCE_SERVICE_KEY||!e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY||process.argv[2]!=="special-storage-only")throw Error("STORAGE_SCOPE");
 const live=createClient(prod,e.LIVE_ACCEPTANCE_SERVICE_KEY,options),test=createClient(iso,e.MODEL_MEDIA_TEST_SERVICE_KEY,options),anon=createClient(prod,e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY,options);
 for(const [name,types,size] of [["studio-video-edit-special-results",["video/mp4","video/webm","application/x-subrip"],50000000],["studio-video-edit-audio",["audio/wav"],25000000]]){
  let r=await live.storage.getBucket(name);
  if(r.error){ok(await live.storage.createBucket(name,{public:false,allowedMimeTypes:types,fileSizeLimit:size}),"BUCKET_CREATE");r=await live.storage.getBucket(name);}
  const b=ok(r,"BUCKET_READ");if(b.public!==false||Number(b.file_size_limit)!==size||JSON.stringify([...b.allowed_mime_types].sort())!==JSON.stringify([...types].sort()))throw Error("BUCKET_POLICY");
 }
 const rows=ok(await test.from("studio_special_edit_attempts").select("*"),"FIXTURE_JOBS"),prefix=randomUUID()+"/"+randomUUID(),store=live.storage.from("studio-video-edit-special-results"),paths=[];
 try{
  for(const op of ["enhance","background","subtitles"]){
   const j=rows.find(x=>x.operation===op&&x.state==="completed_review"&&x.verified_cost_micro_usd>0);if(!j)throw Error("FIXTURE_RESULT");
   const u=ok(await test.auth.admin.getUserById(j.user_id),"FIXTURE_OWNER").user;if(!u.email?.endsWith("@example.com")||!u.app_metadata?.crelavo_fixture)throw Error("FIXTURE_SCOPE");
   const dir=j.user_id+"/"+j.project_id+"/fixtures/"+j.id,ev=JSON.parse(await ok(await test.storage.from("studio-private").download(dir+"/acceptance.json"),"FIXTURE_EVIDENCE").text());
   const ext=op==="enhance"?"mp4":op==="background"?"webm":"srt",mime=op==="enhance"?"video/mp4":op==="background"?"video/webm":"application/x-subrip";
   const bytes=Buffer.from(await ok(await test.storage.from(op==="subtitles"?"studio-private":"studio-video-edit-results").download(op==="subtitles"?dir+"/captions.srt":j.user_id+"/"+j.project_id+"/"+j.id+"."+ext),"FIXTURE_DOWNLOAD").arrayBuffer());
   if(op==="subtitles"?bytes.length!==ev.srtBytes:hash(bytes)!==ev.resultHash||bytes.length!==ev.bytes)throw Error("FIXTURE_INTEGRITY");
   const path=prefix+"/"+randomUUID()+"."+ext;
   ok(await store.upload(path,bytes,{contentType:mime,upsert:false}),"UPLOAD");paths.push(path);
   const listed=ok(await store.list(prefix,{search:path.split("/").at(-1),limit:2}),"METADATA");if(listed.length!==1||listed[0].metadata?.mimetype!==mime||Number(listed[0].metadata?.size)!==bytes.length)throw Error("METADATA_MISMATCH");
   const denied=await anon.storage.from("studio-video-edit-special-results").download(path);if(!denied.error)throw Error("ANON_DOWNLOAD");
   const signed=ok(await store.createSignedUrl(path,60),"SIGN");const u2=new URL(signed.signedUrl);
   if(u2.origin!==prod||u2.pathname!=="/storage/v1/object/sign/studio-video-edit-special-results/"+path||!u2.searchParams.get("token"))throw Error("SIGNED_SCOPE");
   const r=await fetch(u2,{redirect:"error",signal:AbortSignal.timeout(20000)});if(!r.ok||r.headers.get("content-type")?.split(";")[0]!==mime||hash(Buffer.from(await r.arrayBuffer()))!==hash(bytes))throw Error("SIGNED_READBACK");
   console.log(JSON.stringify({state:"special_live_storage_verified",operation:op,mime,bytes:bytes.length,shaVerified:true,anonymousDenied:true,providerRequests:0}));
  }
 }finally{if(paths.length)ok(await store.remove(paths),"CLEANUP");console.log(JSON.stringify({state:"special_live_storage_cleanup",removed:paths.length}));}
}
main().catch(e=>{console.error(/^[A-Z_]+$/.test(e.message)?e.message:"STORAGE_REVIEW");process.exitCode=1});
