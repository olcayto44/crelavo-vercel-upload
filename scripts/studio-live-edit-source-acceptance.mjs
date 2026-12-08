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
 if(e.RAILWAY_SERVICE_NAME!=="model-media-worker"||e.MODEL_MEDIA_TEST_DATABASE_URL!==iso||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==iso||e.LIVE_ACCEPTANCE_DATABASE_ORIGIN!==prod||!e.LIVE_ACCEPTANCE_SERVICE_KEY||!e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY||process.argv[2]!=="upscale-source-and-results-only")throw Error("ACCEPTANCE_SCOPE_REQUIRED");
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
  const email="crelavo-edit-acceptance-"+randomUUID()+"@example.com",password=randomBytes(32).toString("base64url")+"Aa1!";
  const created=checked(await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{crelavo_fixture:"edit-source-production-acceptance"}}),"FIXTURE_CREATE");
  owner=created.user.id;
  const s=checked(await client.auth.signInWithPassword({email,password}),"FIXTURE_SIGN_IN");sessionToken=s.session.access_token;
  if(s.user.id!==owner||!s.user.email_confirmed_at)throw Error("FIXTURE_SESSION");
  project=randomUUID();const asset=randomUUID(),version=randomUUID(),requestId=randomUUID();
  const path=owner+"/"+project+"/"+asset+".mp4";
  checked(await admin.from("studio_projects").insert({id:project,user_id:owner,category:"video_tools",title:"Synthetic production acceptance only",status:"draft"}).select("id").single(),"LIVE_PROJECT");
  checked(await admin.storage.from("studio-private").upload(path,data,{contentType:"video/mp4",upsert:false}),"LIVE_UPLOAD");paths.push(path);
  checked(await admin.from("studio_assets").insert({id:asset,user_id:owner,project_id:project,kind:"video",label:"Synthetic red-blue source",bucket_id:"studio-private",object_path:path,content_type:"video/mp4",byte_size:data.length}).select("id").single(),"LIVE_ASSET");
  const timeline={...v.timeline,clips:[{...v.timeline.clips[0],path,mime:"video/mp4"}]};
  checked(await admin.from("studio_timeline_versions").insert({id:version,project_id:project,user_id:owner,version_number:1,timeline}).select("id").single(),"LIVE_TIMELINE");

  const getWallet=async()=>{const w=await admin.from("credit_balances").select("balance,reserved").eq("user_id",owner).maybeSingle();if(w.error)throw Error("WALLET_READ");return JSON.stringify(w.data)};
  const before=await getWallet();
  const call=async(method,path,body)=>{const r=await fetch(origin+path,{method,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000),headers:{Authorization:"Bearer "+sessionToken,Origin:origin,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}};
  const listed=await call("GET","/api/studio/upscale-source?project="+project);
  if(listed.status!==200||listed.data.enabled!==true||!listed.data.sources?.some(a=>a.id===asset&&a.state==="not_verified"))throw Error("LIVE_SOURCE_LIST");
  for(const route of ["video-edit-live-results","video-edit-special-results"]){
   const empty=await call("GET","/api/studio/"+route+"?project="+project);
   if(empty.status!==200||empty.data.ok!==true||empty.data.projectId!==project||empty.data.items?.length!==0)throw Error("LIVE_RESULTS_LIST");
   const other=await call("GET","/api/studio/"+route+"?project="+v.project_id);
   if(other.status!==404)throw Error("LIVE_RESULTS_SCOPE");
   const unknown=await call("GET","/api/studio/"+route+"?project="+project+"&id="+randomUUID());
   if(unknown.status!==404)throw Error("LIVE_UNKNOWN_RESULT");
  }
  const closed=await call("POST","/api/studio/upscale-customer",{action:"quote",project,asset,target:"1080p"});
  if(closed.status!==403||closed.data.code!=="upscale_commercial_closed")throw Error("LIVE_COMMERCIAL_GATE");
  const admitted=await call("POST","/api/studio/upscale-source",{project,asset});
  console.log(JSON.stringify({state:"live_source_admission",http:admitted.status,admissionState:admitted.data.state??null,providerRequests:0}));
  if(admitted.status!==200||admitted.data.ok!==true||admitted.data.state!=="queued"||admitted.data.paidDispatch!==false)throw Error("LIVE_SOURCE_ADMISSION");
  active=true;
  const replay=await call("POST","/api/studio/upscale-source",{project,asset});
  if(replay.status!==200||!["queued","claimed","verified"].includes(replay.data.state))throw Error("LIVE_SOURCE_REPLAY");
  console.log(JSON.stringify({state:"live_source_and_delivery_routes_verified",ownerScope:true,unknownResultDenied:true,sourceAccepted:true,commercialClosed:true,providerRequests:0}));
  let found;
  for(let k=0;k<72;k++){const q=await call("GET","/api/studio/upscale-source?project="+project);if(q.status!==200)throw Error("LIVE_SOURCE_HISTORY");found=q.data.sources?.find(x=>x.id===asset);if(["verified","rejected"].includes(found?.state)){active=false;break;}await sleep(4000);}
  if(found?.state!=="verified")throw Error("LIVE_SOURCE_NOT_VERIFIED");
  const estimate=await call("GET","/api/studio/upscale-source?project="+project+"&asset="+asset);
  if(estimate.status!==200||estimate.data.binding!==false||estimate.data.paidDispatch!==false||estimate.data.width!==320||estimate.data.height!==180||estimate.data.estimates?.length!==3)throw Error("LIVE_SOURCE_ESTIMATE");
  const q=checked(await admin.from("studio_upscale_source_jobs").select("state").eq("user_id",owner).eq("project_id",project).eq("asset_id",asset),"SOURCE_JOB_COUNT");
  if(q.length!==1||q[0].state!=="verified"||before!==await getWallet())throw Error("LIVE_SOURCE_REPLAY_OR_WALLET");
  console.log(JSON.stringify({state:"live_upscale_source_verified",width:estimate.data.width,height:estimate.data.height,durationMs:estimate.data.durationMs,estimates:estimate.data.estimates.map(x=>({target:x.target,credits:x.credits})),oneJob:true,walletUnchanged:true,providerRequests:0}));
 }catch(err){console.error(/^[A-Z_]+$/.test(err.message)?err.message:"LIVE_SOURCE_UNEXPECTED");throw err;}finally{
  // Revoke temporary session first; only delete owned synthetic fixtures, never active jobs.
  if(sessionToken)await client.auth.signOut({scope:"global"}).catch(()=>{});
  if(owner&&!active){
   if(paths.length){const r=await admin.storage.from("studio-private").remove(paths);if(r.error)throw Error("FIXTURE_STORAGE_CLEANUP");}
   if(project){const q=await admin.from("studio_upscale_source_jobs").select("id,state").eq("project_id",project).eq("user_id",owner);if(q.error||q.data?.some(x=>["queued","claimed"].includes(x.state)))throw Error("FIXTURE_SOURCE_ACTIVE");const r=await admin.from("studio_projects").delete().eq("id",project).eq("user_id",owner);if(r.error)throw Error("FIXTURE_PROJECT_CLEANUP");}
   const r=await admin.auth.admin.deleteUser(owner);if(r.error)throw Error("FIXTURE_ACCOUNT_CLEANUP");
   cleaned=true;
  }
  console.log(JSON.stringify({state:"live_edit_source_acceptance_cleanup",cleaned,activeJobRetained:active}));
 }
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"LIVE_ACCEPTANCE_REVIEW");process.exitCode=1});
