// Single production HTTP acceptance of existing free tracked MP4 flow.
// Uses synthetic isolated fixture only; never touches a real customer's wallet.
import {createClient} from "@supabase/supabase-js";
import {randomUUID,randomBytes,createHash} from "node:crypto";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
const e=process.env,prod="https://yahegfagwxvixjnybkaw.supabase.co",iso="https://bwzxdxqgrgbsvndinmrv.supabase.co",origin="https://www.crelavo.com";
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function checked(x,code){if(x.error||x.data==null)throw Error(code);return x.data;}
async function main(){
 if(e.RAILWAY_SERVICE_NAME!=="model-media-worker"||e.MODEL_MEDIA_TEST_DATABASE_URL!==iso||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==iso||e.LIVE_ACCEPTANCE_DATABASE_ORIGIN!==prod||!e.LIVE_ACCEPTANCE_SERVICE_KEY||!e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY||process.argv[2]!=="free-tracked-mp4-only"){console.log(JSON.stringify({state:"acceptance_scope_check",service:e.RAILWAY_SERVICE_NAME==="model-media-worker",isolatedUrl:e.MODEL_MEDIA_TEST_DATABASE_URL===iso,isolatedOrigin:e.MODEL_MEDIA_TEST_DATABASE_ORIGIN===iso,liveOrigin:e.LIVE_ACCEPTANCE_DATABASE_ORIGIN===prod,liveServiceKeyPresent:!!e.LIVE_ACCEPTANCE_SERVICE_KEY,livePublishableKeyPresent:!!e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY,argument:process.argv[2]==="free-tracked-mp4-only"}));throw Error("ACCEPTANCE_SCOPE_REQUIRED");}
 const source=createClient(iso,e.MODEL_MEDIA_TEST_SERVICE_KEY,options),admin=createClient(prod,e.LIVE_ACCEPTANCE_SERVICE_KEY,options),client=createClient(prod,e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY,options);
 const rows=checked(await admin.from("studio_render_jobs").select("id",{count:"exact"}).in("status",["queued","processing"]).limit(1),"LIVE_QUEUE_READ");if(rows.length)throw Error("LIVE_QUEUE_BUSY");
 const v=checked(await source.from("studio_timeline_versions").select("timeline,user_id,project_id").eq("id","a1bd4475-06e9-4b96-baad-29ba8fba7d90").single(),"FIXTURE_TIMELINE");
 const a=checked(await source.from("studio_assets").select("label,object_path,byte_size").eq("id","811831a5-c7d9-4eb2-b332-80e48ff9bfc9").eq("user_id",v.user_id).eq("project_id",v.project_id).single(),"FIXTURE_SOURCE");
 const u=checked(await source.auth.admin.getUserById(v.user_id),"FIXTURE_OWNER").user;
 if(!u.email?.endsWith("@example.com")||!u.app_metadata?.crelavo_fixture||a.label!=="Synthetic red-blue source"||v.timeline.clips.length!==1||v.timeline.clips[0].path!==a.object_path)throw Error("FIXTURE_SCOPE");
 const data=Buffer.from(await checked(await source.storage.from("studio-private").download(a.object_path),"FIXTURE_DOWNLOAD").arrayBuffer());
 const proof=await verifyVideoEditSource(data,{includeMediaDetails:true});
 if(data.length!==Number(a.byte_size)||proof.width!==320||proof.height!==180||proof.duration_ms>2500)throw Error("FIXTURE_MEDIA");
 let owner,project,job,sessionToken,cleaned=false,active=false;
 const paths=[];
 try{
  const email="crelavo-mp4-acceptance-"+randomUUID()+"@example.com",password=randomBytes(32).toString("base64url")+"Aa1!";
  const created=checked(await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{crelavo_fixture:"tracked-mp4-production-acceptance"}}),"FIXTURE_CREATE");
  owner=created.user.id;
  const s=checked(await client.auth.signInWithPassword({email,password}),"FIXTURE_SIGN_IN");sessionToken=s.session.access_token;
  if(s.user.id!==owner||!s.user.email_confirmed_at)throw Error("FIXTURE_SESSION");
  project=randomUUID();const asset=randomUUID(),version=randomUUID(),requestId=randomUUID();
  const path=owner+"/"+project+"/tracked-source.mp4";
  checked(await admin.from("studio_projects").insert({id:project,user_id:owner,category:"video_clipping",title:"Synthetic production acceptance only",status:"draft"}).select("id").single(),"LIVE_PROJECT");
  checked(await admin.storage.from("studio-private").upload(path,data,{contentType:"video/mp4",upsert:false}),"LIVE_UPLOAD");paths.push(path);
  checked(await admin.from("studio_assets").insert({id:asset,user_id:owner,project_id:project,kind:"video",label:"Synthetic red-blue source",bucket_id:"studio-private",object_path:path,content_type:"video/mp4",byte_size:data.length}).select("id").single(),"LIVE_ASSET");
  const timeline={...v.timeline,clips:[{...v.timeline.clips[0],path,mime:"video/mp4"}]};
  checked(await admin.from("studio_timeline_versions").insert({id:version,project_id:project,user_id:owner,version_number:1,timeline}).select("id").single(),"LIVE_TIMELINE");
  const getWallet=async()=>{const w=await admin.from("credit_balances").select("balance,reserved").eq("user_id",owner).maybeSingle();if(w.error)throw Error("WALLET_READ");return JSON.stringify(w.data)};
  const before=await getWallet(),body={projectId:project,timelineVersionId:version,requestId};
  const call=async(method,path,body)=>{const r=await fetch(origin+path,{method,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000),headers:{Authorization:"Bearer "+sessionToken,Origin:origin,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}};
  const admitted=await call("POST","/api/studio/render-jobs",body);
  console.log(JSON.stringify({state:"live_tracked_admission",http:admitted.status,accepted:admitted.data?.ok===true,creditsReserved:admitted.data?.creditsReserved??null,providerRequests:0}));
  if(admitted.status!==202||!admitted.data?.job?.id||admitted.data.creditsReserved!==false)throw Error("LIVE_ADMISSION_REJECTED");
  job=admitted.data.job.id;active=true;
  const replay=await call("POST","/api/studio/render-jobs",body);
  if(replay.status!==202||replay.data?.job?.id!==job||replay.data.creditsReserved!==false)throw Error("LIVE_REPLAY_FAILED");
  let row;
  for(let i=0;i<36;i++){const r=await call("GET","/api/studio/render-jobs?job="+job);if(r.status!==200||r.data?.jobs?.length!==1)throw Error("LIVE_HISTORY");row=r.data.jobs[0];if(["ready","failed"].includes(row.status)){active=false;break;}await sleep(2500)}
  if(row?.status!=="ready")throw Error("LIVE_RENDER_NOT_READY");
  const outPath=owner+"/"+project+"/renders/"+job+".mp4";paths.push(outPath);
  const delivered=await call("GET","/api/studio/render-jobs?job="+job+"&download=1");
  if(delivered.status!==200||!delivered.data?.downloadUrl)throw Error("LIVE_DELIVERY");
  const url=new URL(delivered.data.downloadUrl);
  if(url.origin!==prod||url.pathname!=="/storage/v1/object/sign/studio-private/"+outPath||!url.searchParams.get("token")||url.username||url.password||url.hash)throw Error("LIVE_DELIVERY_SCOPE");
  const r=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(25000)});if(!r.ok||!r.body)throw Error("LIVE_DOWNLOAD");
  const reader=r.body.getReader(),parts=[];let size=0;try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>5000000)throw Error("LIVE_OUTPUT_LIMIT");parts.push(x.value);}}finally{await reader.cancel().catch(()=>{})}
  const output=Buffer.concat(parts),media=await verifyVideoEditSource(output,{includeMediaDetails:true});
  if(media.width!==480||media.height!==854||Math.abs(media.duration_ms-2000)>500||proof.hasAudio&&!media.hasAudio)throw Error("LIVE_OUTPUT_MEDIA");
  const direct=await fetch(prod+"/storage/v1/object/public/studio-private/"+outPath,{redirect:"error",signal:AbortSignal.timeout(10000)});if(direct.ok)throw Error("LIVE_PUBLIC_LEAK");
  if(before!==await getWallet())throw Error("LIVE_WALLET_CHANGED");
  console.log(JSON.stringify({state:"live_tracked_mp4_http_verified",width:media.width,height:media.height,durationMs:media.duration_ms,bytes:output.length,audioPreserved:!proof.hasAudio||media.hasAudio,idempotent:true,privateDownload:true,walletUnchanged:true,providerRequests:0}));
 }finally{
  // Revoke temporary session first; only delete owned synthetic fixtures, never active jobs.
  if(sessionToken)await client.auth.signOut({scope:"global"}).catch(()=>{});
  if(owner&&!active){
   if(paths.length){const r=await admin.storage.from("studio-private").remove(paths);if(r.error)throw Error("FIXTURE_STORAGE_CLEANUP");}
   if(project){const r=await admin.from("studio_projects").delete().eq("id",project).eq("user_id",owner);if(r.error)throw Error("FIXTURE_PROJECT_CLEANUP");}
   const r=await admin.auth.admin.deleteUser(owner);if(r.error)throw Error("FIXTURE_ACCOUNT_CLEANUP");
   cleaned=true;
  }
  console.log(JSON.stringify({state:"live_tracked_acceptance_cleanup",cleaned,activeJobRetained:active}));
 }
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"LIVE_ACCEPTANCE_REVIEW");process.exitCode=1});
