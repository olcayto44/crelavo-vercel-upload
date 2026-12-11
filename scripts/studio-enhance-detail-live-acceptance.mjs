// Real production HTTP customer acceptance, synthetic account/media only.
// Fixed batch, immutable one-shot claim, one reservation, total $0.10 cap.
// Never approves arbitrary customer content or makes a payment.
import {createClient} from "@supabase/supabase-js";
import {randomUUID,randomBytes,createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
import {inspectTransparentWebm} from "./studio-video-edit-special-media.mjs";
const e=process.env,prod="https://yahegfagwxvixjnybkaw.supabase.co",iso="https://bwzxdxqgrgbsvndinmrv.supabase.co",origin="https://www.crelavo.com",batch="enhance-detail-live-acceptance-20261211-v1",email=batch+"@example.com",cap=100000,exec=promisify(execFile),sha=b=>createHash("sha256").update(b).digest("hex"),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const checked=(r,code)=>{if(r.error||r.data==null)throw Error(code);return r.data};
const log=(state,data={})=>console.log(JSON.stringify({state,...data}));
async function compare(file,background){
 const args=["-hide_banner","-nostdin","-v","error","-threads","1","-protocol_whitelist","file,pipe",...(background?["-c:v","libvpx-vp9"]:[]),"-i",file,"-map","0:v:0","-vf","fps=2,scale=64:36,format=rgba","-frames:v","5","-threads","1","-pix_fmt","rgba","-f","rawvideo","pipe:1"];
 const {stdout:b}=await exec("ffmpeg",args,{encoding:"buffer",timeout:30000,maxBuffer:100000});
 const size=64*36*4,frames=Math.floor(b.length/size);if(frames<3||b.length!==frames*size)return false;
 let center=0,red=0,outside=0,preserved=0;
 for(let k=0;k<frames;k++)for(let y=0;y<36;y++)for(let x=0;x<64;x++){
  const i=k*size+(y*64+x)*4,r=b[i],g=b[i+1],blue=b[i+2],a=b[i+3];
  if(x>=27&&x<37&&y>=13&&y<23){center++;if(a>220&&r>g+45&&r>blue+45)red++;}
  if(x<12||x>52){outside++;if(background?a<32:blue>r+45&&blue>g+45)preserved++;}
 }
 return red/center>.9&&preserved/outside>.9;
}
async function main(){
 if(e.RAILWAY_SERVICE_NAME!=="model-media-worker"||e.MODEL_MEDIA_TEST_DATABASE_URL!==iso||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==iso||e.LIVE_ACCEPTANCE_DATABASE_ORIGIN!==prod||!e.LIVE_ACCEPTANCE_SERVICE_KEY||!e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY||process.argv[2]!==batch||Date.now()>Date.parse("2026-12-11T19:30:00Z"))throw Error("DETAIL_LIVE_SCOPE_REQUIRED");
 const db=createClient(prod,e.LIVE_ACCEPTANCE_SERVICE_KEY,opts),client=createClient(prod,e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY,opts);
 const prior=await db.from("platform_configs").select("key").eq("key",batch).maybeSingle();if(prior.error||prior.data)throw Error("DETAIL_LIVE_ALREADY_CLAIMED");
 const active=checked(await db.from("studio_video_edit_reservations").select("id").in("state",["reserved","reconcile_required"]).limit(1),"DETAIL_LIVE_QUEUE");if(active.length)throw Error("DETAIL_LIVE_QUEUE_BUSY");
 // Claim before creating fixture or any paid order; no automatic retry after ambiguity.
 checked(await db.from("platform_configs").insert({key:batch,value:{state:"claimed",capMicroUSD:cap,createdAt:new Date().toISOString()},description:"One synthetic detailed enhancement acceptance; no real payment"}).select("key").single(),"DETAIL_LIVE_CLAIM");
 const dir=await mkdtemp(join(tmpdir(),"four-edit-"));
 let owner,sessionToken,project;
 const summary=[];let reservedCost=0;
 try{
  const input=join(dir,"source.mp4"),args=["-hide_banner","-nostdin","-v","error","-f","lavfi"];
  await exec("ffmpeg",[...args,"-i","testsrc2=size=640x360:rate=24:duration=2","-f","lavfi","-i","sine=frequency=440:sample_rate=48000:duration=2","-vf","gblur=sigma=1.2","-t","2","-c:v","libx264","-threads","1","-crf","20","-pix_fmt","yuv420p","-ac","1","-c:a","aac","-movflags","+faststart",input],{timeout:30000});
  const raw=await readFile(input),proof=await verifyVideoEditSource(raw,{includeMediaDetails:true,requireAudio:true});
  if(proof.duration_ms<1900||proof.duration_ms>2100||proof.width!==640||proof.height!==360)throw Error("DETAIL_LIVE_SOURCE");
  const password=randomBytes(32).toString("base64url")+"Aa1!";
  const existing=checked(await db.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{crelavo_fixture:batch}}),"DETAIL_LIVE_CREATE").user;
  if(existing.email!==email||existing.app_metadata?.crelavo_fixture!==batch||!existing.email_confirmed_at)throw Error("DETAIL_LIVE_FIXTURE_SCOPE");
  owner=existing.id;
  const login=checked(await client.auth.signInWithPassword({email,password}),"DETAIL_LIVE_LOGIN");if(login.user.id!==owner||!login.user.email_confirmed_at)throw Error("DETAIL_LIVE_OWNER");sessionToken=login.session.access_token;
  const wallet=async()=>checked(await db.from("credit_balances").select("balance,reserved,bonus_credits,rolled_over_credits,current_subscription_credits,topup_credits").eq("user_id",owner).single(),"DETAIL_LIVE_WALLET");
  const found=await db.from("credit_balances").select("user_id").eq("user_id",owner).maybeSingle();if(found.error)throw Error("DETAIL_LIVE_WALLET_READ");if(!found.data)checked(await db.from("credit_balances").insert({user_id:owner,balance:0,reserved:0,bonus_credits:0}).select("user_id").single(),"DETAIL_LIVE_FIXTURE_WALLET_CREATE");
  const w=await wallet();if(w.reserved!==0||w.topup_credits!==0||w.current_subscription_credits!==0||w.rolled_over_credits!==0||w.balance!==w.bonus_credits)throw Error("DETAIL_LIVE_WALLET_SCOPE");
  checked(await db.from("credit_balances").update({balance:1000,bonus_credits:1000}).eq("user_id",owner).eq("balance",w.balance).eq("reserved",0).select("user_id").single(),"DETAIL_LIVE_FIXTURE_CREDIT");
  project=randomUUID();const asset=randomUUID(),path=owner+"/"+project+"/"+asset+".mp4";
  checked(await db.from("studio_projects").insert({id:project,user_id:owner,category:"video_tools",title:"Synthetic detailed enhancement acceptance only",status:"draft"}).select("id").single(),"DETAIL_LIVE_PROJECT");
  const b=checked(await db.storage.getBucket("studio-private"),"DETAIL_LIVE_BUCKET");if(b.public!==false)throw Error("DETAIL_LIVE_PRIVATE");
  checked(await db.storage.from("studio-private").upload(path,raw,{contentType:"video/mp4",upsert:false}),"DETAIL_LIVE_UPLOAD");
  checked(await db.from("studio_assets").insert({id:asset,user_id:owner,project_id:project,kind:"video",label:"Synthetic moving detailed test pattern",bucket_id:"studio-private",object_path:path,content_type:"video/mp4",byte_size:raw.length}).select("id").single(),"DETAIL_LIVE_ASSET");
  const call=async(method,path,body)=>{const r=await fetch(origin+"/api/studio/"+path,{method,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000),headers:{Authorization:"Bearer "+sessionToken,Origin:origin,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}};
  const stage=await call("POST","upscale-source",{project,asset});log("detail_live_source_admission",{http:stage.status,accepted:stage.data?.ok===true,code:stage.data?.code??null});if(stage.status!==200||!stage.data.ok||stage.data.paidDispatch!==false)throw Error("DETAIL_LIVE_SOURCE_ADMISSION");
  let verified=false;
  for(let i=0;i<80;i++){const r=await call("GET","upscale-source?project="+project);const src=r.data.sources?.find(x=>x.id===asset);if(r.status!==200||src?.state==="rejected")throw Error("DETAIL_LIVE_SOURCE_REJECTED");if(src?.state==="verified"){verified=true;break;}await sleep(5000);}
  if(!verified)throw Error("DETAIL_LIVE_SOURCE_PENDING");
  log("detail_live_source_verified",{durationMs:proof.duration_ms,providerRequests:0});
  for(const operation of ["enhance"]){
   const special=operation!=="upscale",route=special?"video-edit-special-customer":"upscale-customer",spec=special?{operation,prompt:null}:{target:"1080p"},body={project,asset,...spec},limit={upscale:28800,enhance:100000,background:240000,subtitles:10000}[operation];
   const before=await wallet(),quote=await call("POST",route,{action:"quote",...body});
   log("detail_live_quote",{operation,http:quote.status,ok:quote.data?.ok===true,credits:quote.data?.credits??null,code:quote.data?.code??null});
   if(quote.status!==200||!quote.data.ok||!quote.data.creditCheck?.ok||!Number.isSafeInteger(quote.data.credits)||quote.data.credits<=0||!/^[a-f0-9]{64}$/.test(quote.data.planHash))throw Error("DETAIL_LIVE_QUOTE");
   const t=checked(await db.from("studio_video_edit_tariffs").select("id,enabled,micro_usd_per_second,credits_per_second,max_seconds").eq("operation",operation).eq("enabled",true).match(special?{}:{target:"1080p"}).single(),"DETAIL_LIVE_TARIFF");
   let units=Math.ceil(proof.duration_ms/1000),expectedCost=units*t.micro_usd_per_second,expectedCredits=units*t.credits_per_second;
   if(special){const terms=checked(await db.from("studio_special_edit_terms").select("billing_basis,cost_per_unit_micro_usd,credits_per_unit").eq("tariff_id",t.id).eq("approved",true).single(),"DETAIL_LIVE_TERMS");units=terms.billing_basis==="bounded_job"?1:units;expectedCost=units*terms.cost_per_unit_micro_usd;expectedCredits=units*terms.credits_per_unit;}
   if(expectedCredits!==quote.data.credits||expectedCost<=0||expectedCost>limit||reservedCost+expectedCost>cap)throw Error("DETAIL_LIVE_BUDGET");
   const id=randomUUID(),reserve={action:"reserve",...body,id,planHash:quote.data.planHash,credits:quote.data.credits,confirm:true};
   reservedCost+=expectedCost;
   checked(await db.from("platform_configs").update({value:{state:"submitting",capMicroUSD:cap,reservedCostMicroUSD:reservedCost,reservationId:id,fixtureOwner:owner,project,sourceSha:proof.sha256}}).eq("key",batch).select("key").single(),"DETAIL_LIVE_ORDER_MARKER");
   const admitted=await call("POST",route,reserve);log("detail_live_reserved",{operation,http:admitted.status,ok:admitted.data?.ok===true,credits:quote.data.credits,capMicroUSD:expectedCost,code:admitted.data?.code??null});if(admitted.status!==200||!admitted.data.ok||admitted.data.id!==id)throw Error("DETAIL_LIVE_RESERVATION");
   const replay=await call("POST",route,reserve);if(replay.status!==200||replay.data.id!==id||replay.data.idempotent!==true)throw Error("DETAIL_LIVE_REPLAY");
   const row=checked(await db.from("studio_video_edit_reservations").select("state,credits,estimated_micro_usd").eq("id",id).eq("user_id",owner).single(),"DETAIL_LIVE_RESERVATION_READ");
   if(row.credits!==expectedCredits||Number(row.estimated_micro_usd)!==expectedCost)throw Error("DETAIL_LIVE_RESERVATION_SCOPE");
   const until=Date.now()+18*60000;let settled=false;
   while(Date.now()<until){
    const r=checked(await db.from("studio_video_edit_reservations").select("state").eq("id",id).eq("user_id",owner).single(),"DETAIL_LIVE_STATE");
    if(r.state==="settled"){settled=true;break;}
    if(["refunded","cancelled","reconcile_required"].includes(r.state))throw Error("DETAIL_LIVE_FAILED");
    if(special){
     const [a,c,p]=await Promise.all([db.from("studio_video_edit_artifacts").select("*").eq("reservation_id",id).maybeSingle(),db.from("studio_video_edit_cost_receipts").select("*").eq("reservation_id",id).maybeSingle(),db.from("studio_special_edit_candidate_proofs").select("*").eq("reservation_id",id).maybeSingle()]);if(a.error||c.error||p.error)throw Error("DETAIL_LIVE_PROOF_READ");
     if(a.data&&c.data&&p.data){
      const x=a.data,receipt=c.data,pr=p.data;
      if(receipt.outcome!=="delivered"||receipt.task_id!==x.task_id||pr.task_id!==x.task_id||pr.source_sha256!==proof.sha256||pr.result_sha256!==x.sha256||!pr.audio_preserved||Number(receipt.actual_micro_usd)>expectedCost)throw Error("DETAIL_LIVE_QUALITY_SCOPE");
      const bucket=checked(await db.storage.getBucket("studio-video-edit-special-results"),"DETAIL_LIVE_RESULT_BUCKET");if(bucket.public!==false)throw Error("DETAIL_LIVE_PRIVATE");
      const bytes=Buffer.from(await checked(await db.storage.from("studio-video-edit-special-results").download(x.object_path),"DETAIL_LIVE_RESULT").arrayBuffer());if(sha(bytes)!==x.sha256||bytes.length!==Number(x.bytes))throw Error("DETAIL_LIVE_HASH");
      const machine=await db.from("platform_configs").select("value").eq("key","special_full_frame_quality_v2:"+id).maybeSingle();if(machine.error)throw Error("DETAIL_LIVE_EVIDENCE");
      if(!machine.data){await sleep(8000);continue;}
      const m=machine.data.value;
      if(m.policy!=="enhance-full-frame-fidelity-v2"||m.reservationId!==id||m.taskId!==x.task_id||m.sourceSha!==proof.sha256||m.resultSha!==x.sha256)throw Error("DETAIL_LIVE_MACHINE_SCOPE");
      log("detail_live_machine_evidence",{decision:m.decision,frameCount:m.frameCount??0,meanDetailRatio:m.meanDetailRatio??null,minSsim:m.minSsim??null,minSourceDetail:m.minSourceDetail??null,reason:m.reason??null,actualMicroUSD:Number(receipt.actual_micro_usd)});
      // Only known synthetic footage: accept iff exact released candidate policy passes;
      // otherwise release test credits, not arbitrary customer content.
      const passed=m.decision==="eligible";
      const decision=checked(await db.rpc("studio_special_customer_review",{p_id:id,p_task:x.task_id,p_sha:x.sha256,p_accept:passed,p_reviewer_sha:sha(Buffer.from(batch+"|"+operation+"|"+proof.sha256+"|"+x.sha256+"|"+m.decision))}),"DETAIL_LIVE_FIXTURE_REVIEW");
      if(!passed){
       if(decision.state!=="refunded")throw Error("DETAIL_LIVE_REFUND");
       checked(await db.from("platform_configs").update({value:{state:"manual_review_required",capMicroUSD:cap,reservedCostMicroUSD:reservedCost,actualMicroUSD:Number(receipt.actual_micro_usd),machine:m,refunded:true}}).eq("key",batch).select("key").single(),"DETAIL_LIVE_EVIDENCE_SAVE");
       log("detail_live_manual_fallback",{actualMicroUSD:Number(receipt.actual_micro_usd),refunded:true});return;
      }
      if(decision.state!=="settled")throw Error("DETAIL_LIVE_FIXTURE_SETTLEMENT");
      settled=true;break;
     }
    }
    await sleep(8000);
   }
   if(!settled)throw Error("DETAIL_LIVE_PENDING");
   const resultRoute=special?"video-edit-special-results":"video-edit-live-results",list=await call("GET",resultRoute+"?project="+project),item=list.data?.items?.find(x=>x.id===id);if(list.status!==200||!item)throw Error("DETAIL_LIVE_RESULT_LIST");
   const delivery=await call("GET",resultRoute+"?project="+project+"&id="+id);if(delivery.status!==200||!delivery.data.url)throw Error("DETAIL_LIVE_DELIVERY");
   const url=new URL(delivery.data.url);if(url.origin!==prod||!url.pathname.startsWith("/storage/v1/object/sign/")||!url.searchParams.get("token"))throw Error("DETAIL_LIVE_DELIVERY_SCOPE");
   const down=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(30000)});if(!down.ok||!down.body)throw Error("DETAIL_LIVE_DOWNLOAD");
   const reader=down.body.getReader(),parts=[];let size=0;try{for(;;){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>50000000)throw Error("DETAIL_LIVE_DOWNLOAD_SIZE");parts.push(p.value)}}finally{await reader.cancel().catch(()=>{})}
   const data=Buffer.concat(parts);if(sha(data)!==item.sha256||size!==Number(item.bytes))throw Error("DETAIL_LIVE_DOWNLOAD_HASH");
   const after=await wallet(),receipt=checked(await db.from("studio_video_edit_cost_receipts").select("actual_micro_usd,outcome").eq("reservation_id",id).single(),"DETAIL_LIVE_RECEIPT");
   if(after.balance!==before.balance-expectedCredits||after.reserved!==0||receipt.outcome!=="delivered"||Number(receipt.actual_micro_usd)>expectedCost)throw Error("DETAIL_LIVE_SETTLEMENT");
   summary.push({operation,credits:expectedCredits,actualMicroUSD:Number(receipt.actual_micro_usd),bytes:size,privateDelivery:true,idempotent:true});log("detail_live_customer_acceptance_passed",summary.at(-1));
   checked(await db.from("platform_configs").update({value:{state:"in_progress",capMicroUSD:cap,reservedCostMicroUSD:reservedCost,passed:summary,updatedAt:new Date().toISOString()}}).eq("key",batch).select("key").single(),"DETAIL_LIVE_EVIDENCE");
  }
  checked(await db.from("platform_configs").update({value:{state:"completed",capMicroUSD:cap,passed:summary,actualMicroUSD:summary.reduce((a,x)=>a+x.actualMicroUSD,0),completedAt:new Date().toISOString()}}).eq("key",batch).select("key").single(),"DETAIL_LIVE_EVIDENCE");
  log("detail_live_all_verified",{count:summary.length,actualMicroUSD:summary.reduce((a,x)=>a+x.actualMicroUSD,0)});
 }catch(err){
  await db.from("platform_configs").update({value:{state:"review_required",capMicroUSD:cap,reservedCostMicroUSD:reservedCost,passed:summary,reason:/^[A-Z_]+$/.test(err.message)?err.message:"DETAIL_LIVE_REVIEW",updatedAt:new Date().toISOString()}}).eq("key",batch);
  throw err;
 }finally{if(sessionToken)await client.auth.signOut({scope:"global"}).catch(()=>{});await rm(dir,{recursive:true,force:true});}
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"DETAIL_LIVE_REVIEW_NO_RETRY");process.exitCode=1});
