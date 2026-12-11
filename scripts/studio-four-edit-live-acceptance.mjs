// Real production HTTP customer acceptance, synthetic account/media only.
// Fixed batch, immutable one-shot claim, sequential reservations, total $0.40 cap.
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
const e=process.env,prod="https://yahegfagwxvixjnybkaw.supabase.co",iso="https://bwzxdxqgrgbsvndinmrv.supabase.co",origin="https://www.crelavo.com",batch="four-edit-acceptance-20261211-v1",email=batch+"@example.com",cap=400000,exec=promisify(execFile),sha=b=>createHash("sha256").update(b).digest("hex"),sleep=ms=>new Promise(r=>setTimeout(r,ms));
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
 if(e.RAILWAY_SERVICE_NAME!=="model-media-worker"||e.MODEL_MEDIA_TEST_DATABASE_URL!==iso||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==iso||e.LIVE_ACCEPTANCE_DATABASE_ORIGIN!==prod||!e.LIVE_ACCEPTANCE_SERVICE_KEY||!e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY||process.argv[2]!==batch||Date.now()>Date.parse("2026-12-11T19:30:00Z"))throw Error("FOUR_EDIT_SCOPE_REQUIRED");
 const db=createClient(prod,e.LIVE_ACCEPTANCE_SERVICE_KEY,opts),client=createClient(prod,e.LIVE_ACCEPTANCE_PUBLISHABLE_KEY,opts);
 const prior=await db.from("platform_configs").select("key,value").eq("key",batch).maybeSingle();if(prior.error||!prior.data||prior.data.value?.state!=="retry_authorized_no_spend"||prior.data.value?.reservedCostMicroUSD!==0)throw Error("FOUR_EDIT_ALREADY_CLAIMED");
 const active=checked(await db.from("studio_video_edit_reservations").select("id").in("state",["reserved","reconcile_required"]).limit(1),"FOUR_EDIT_QUEUE");if(active.length)throw Error("FOUR_EDIT_QUEUE_BUSY");
 // Claim before creating fixture or any paid order; no automatic retry after ambiguity.
 checked(await db.from("platform_configs").update({value:{...prior.data.value,state:"claimed",claimedAt:new Date().toISOString()}}).eq("key",batch).eq("value->>state","retry_authorized_no_spend").select("key").single(),"FOUR_EDIT_CLAIM");
 const dir=await mkdtemp(join(tmpdir(),"four-edit-"));
 let owner,sessionToken,project;
 const summary=[];let reservedCost=0;
 try{
  const input=join(dir,"source.mp4"),speech=join(dir,"speech.wav");
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","flite=text=Video captions are ready.:voice=slt","-ac","1","-ar","16000","-c:a","pcm_s16le",speech],{timeout:30000});
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","color=c=blue:s=640x360:r=30:d=3","-i",speech,"-vf","drawbox=x=250:y=110:w=140:h=140:color=red:t=fill","-af","apad","-t","3","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart",input],{timeout:30000});
  const raw=await readFile(input),proof=await verifyVideoEditSource(raw,{includeMediaDetails:true,requireAudio:true});
  if(proof.duration_ms<2800||proof.duration_ms>3300||proof.width!==640||proof.height!==360||!await compare(input,false))throw Error("FOUR_EDIT_SOURCE");
  const password=randomBytes(32).toString("base64url")+"Aa1!";
  const existing=checked(await db.auth.admin.getUserById(prior.data.value.fixtureOwner),"FOUR_EDIT_FIXTURE").user;
  if(existing.email!==email||existing.app_metadata?.crelavo_fixture!==batch||!existing.email_confirmed_at)throw Error("FOUR_EDIT_FIXTURE_SCOPE");
  owner=existing.id;
  const jobs=checked(await db.from("studio_video_edit_reservations").select("id").eq("user_id",owner).limit(1),"FOUR_EDIT_EXISTING_JOBS"),projects=checked(await db.from("studio_projects").select("id").eq("user_id",owner).limit(1),"FOUR_EDIT_EXISTING_PROJECTS");
  if(jobs.length||projects.length)throw Error("FOUR_EDIT_RETRY_UNSAFE");
  checked(await db.auth.admin.updateUserById(owner,{password}),"FOUR_EDIT_FIXTURE_PASSWORD");
  const login=checked(await client.auth.signInWithPassword({email,password}),"FOUR_EDIT_LOGIN");if(login.user.id!==owner||!login.user.email_confirmed_at)throw Error("FOUR_EDIT_OWNER");sessionToken=login.session.access_token;
  const wallet=async()=>checked(await db.from("credit_balances").select("balance,reserved,bonus_credits,rolled_over_credits,current_subscription_credits,topup_credits").eq("user_id",owner).single(),"FOUR_EDIT_WALLET");
  const found=await db.from("credit_balances").select("user_id").eq("user_id",owner).maybeSingle();if(found.error)throw Error("FOUR_EDIT_WALLET_READ");if(!found.data)checked(await db.from("credit_balances").insert({user_id:owner,balance:0,reserved:0,bonus_credits:0}).select("user_id").single(),"FOUR_EDIT_FIXTURE_WALLET_CREATE");
  const w=await wallet();if(w.reserved!==0||w.topup_credits!==0||w.current_subscription_credits!==0||w.rolled_over_credits!==0||w.balance!==w.bonus_credits)throw Error("FOUR_EDIT_WALLET_SCOPE");
  checked(await db.from("credit_balances").update({balance:1000,bonus_credits:1000}).eq("user_id",owner).eq("balance",w.balance).eq("reserved",0).select("user_id").single(),"FOUR_EDIT_FIXTURE_CREDIT");
  project=randomUUID();const asset=randomUUID(),path=owner+"/"+project+"/"+asset+".mp4";
  checked(await db.from("studio_projects").insert({id:project,user_id:owner,category:"video_tools",title:"Synthetic four edit acceptance only",status:"draft"}).select("id").single(),"FOUR_EDIT_PROJECT");
  const b=checked(await db.storage.getBucket("studio-private"),"FOUR_EDIT_BUCKET");if(b.public!==false)throw Error("FOUR_EDIT_PRIVATE");
  checked(await db.storage.from("studio-private").upload(path,raw,{contentType:"video/mp4",upsert:false}),"FOUR_EDIT_UPLOAD");
  checked(await db.from("studio_assets").insert({id:asset,user_id:owner,project_id:project,kind:"video",label:"Synthetic known red-square and speech fixture",bucket_id:"studio-private",object_path:path,content_type:"video/mp4",byte_size:raw.length}).select("id").single(),"FOUR_EDIT_ASSET");
  const call=async(method,path,body)=>{const r=await fetch(origin+"/api/studio/"+path,{method,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000),headers:{Authorization:"Bearer "+sessionToken,Origin:origin,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}};
  const stage=await call("POST","upscale-source",{project,asset});log("four_edit_source_admission",{http:stage.status,accepted:stage.data?.ok===true,code:stage.data?.code??null});if(stage.status!==200||!stage.data.ok||stage.data.paidDispatch!==false)throw Error("FOUR_EDIT_SOURCE_ADMISSION");
  let verified=false;
  for(let i=0;i<80;i++){const r=await call("GET","upscale-source?project="+project);const src=r.data.sources?.find(x=>x.id===asset);if(r.status!==200||src?.state==="rejected")throw Error("FOUR_EDIT_SOURCE_REJECTED");if(src?.state==="verified"){verified=true;break;}await sleep(5000);}
  if(!verified)throw Error("FOUR_EDIT_SOURCE_PENDING");
  log("four_edit_source_verified",{durationMs:proof.duration_ms,providerRequests:0});
  for(const operation of ["upscale","enhance","background","subtitles"]){
   const special=operation!=="upscale",route=special?"video-edit-special-customer":"upscale-customer",spec=special?{operation,prompt:null}:{target:"1080p"},body={project,asset,...spec},limit={upscale:28800,enhance:100000,background:240000,subtitles:10000}[operation];
   const before=await wallet(),quote=await call("POST",route,{action:"quote",...body});
   log("four_edit_quote",{operation,http:quote.status,ok:quote.data?.ok===true,credits:quote.data?.credits??null,code:quote.data?.code??null});
   if(quote.status!==200||!quote.data.ok||!quote.data.creditCheck?.ok||!Number.isSafeInteger(quote.data.credits)||quote.data.credits<=0||!/^[a-f0-9]{64}$/.test(quote.data.planHash))throw Error("FOUR_EDIT_QUOTE");
   const t=checked(await db.from("studio_video_edit_tariffs").select("id,enabled,micro_usd_per_second,credits_per_second,max_seconds").eq("operation",operation).eq("enabled",true).match(special?{}:{target:"1080p"}).single(),"FOUR_EDIT_TARIFF");
   let units=Math.ceil(proof.duration_ms/1000),expectedCost=units*t.micro_usd_per_second,expectedCredits=units*t.credits_per_second;
   if(special){const terms=checked(await db.from("studio_special_edit_terms").select("billing_basis,cost_per_unit_micro_usd,credits_per_unit").eq("tariff_id",t.id).eq("approved",true).single(),"FOUR_EDIT_TERMS");units=terms.billing_basis==="bounded_job"?1:units;expectedCost=units*terms.cost_per_unit_micro_usd;expectedCredits=units*terms.credits_per_unit;}
   if(expectedCredits!==quote.data.credits||expectedCost<=0||expectedCost>limit||reservedCost+expectedCost>cap)throw Error("FOUR_EDIT_BUDGET");
   const id=randomUUID(),reserve={action:"reserve",...body,id,planHash:quote.data.planHash,credits:quote.data.credits,confirm:true};
   reservedCost+=expectedCost;
   const admitted=await call("POST",route,reserve);log("four_edit_reserved",{operation,http:admitted.status,ok:admitted.data?.ok===true,credits:quote.data.credits,capMicroUSD:expectedCost,code:admitted.data?.code??null});if(admitted.status!==200||!admitted.data.ok||admitted.data.id!==id)throw Error("FOUR_EDIT_RESERVATION");
   const replay=await call("POST",route,reserve);if(replay.status!==200||replay.data.id!==id||replay.data.idempotent!==true)throw Error("FOUR_EDIT_REPLAY");
   const row=checked(await db.from("studio_video_edit_reservations").select("state,credits,estimated_micro_usd").eq("id",id).eq("user_id",owner).single(),"FOUR_EDIT_RESERVATION_READ");
   if(row.credits!==expectedCredits||Number(row.estimated_micro_usd)!==expectedCost)throw Error("FOUR_EDIT_RESERVATION_SCOPE");
   const until=Date.now()+18*60000;let settled=false;
   while(Date.now()<until){
    const r=checked(await db.from("studio_video_edit_reservations").select("state").eq("id",id).eq("user_id",owner).single(),"FOUR_EDIT_STATE");
    if(r.state==="settled"){settled=true;break;}
    if(["refunded","cancelled","reconcile_required"].includes(r.state))throw Error("FOUR_EDIT_FAILED");
    if(special){
     const [a,c,p]=await Promise.all([db.from("studio_video_edit_artifacts").select("*").eq("reservation_id",id).maybeSingle(),db.from("studio_video_edit_cost_receipts").select("*").eq("reservation_id",id).maybeSingle(),db.from("studio_special_edit_candidate_proofs").select("*").eq("reservation_id",id).maybeSingle()]);if(a.error||c.error||p.error)throw Error("FOUR_EDIT_PROOF_READ");
     if(a.data&&c.data&&p.data){
      const x=a.data,receipt=c.data,pr=p.data;
      if(receipt.outcome!=="delivered"||receipt.task_id!==x.task_id||pr.task_id!==x.task_id||pr.source_sha256!==proof.sha256||pr.result_sha256!==x.sha256||!pr.audio_preserved||Number(receipt.actual_micro_usd)>expectedCost)throw Error("FOUR_EDIT_QUALITY_SCOPE");
      const bucket=checked(await db.storage.getBucket("studio-video-edit-special-results"),"FOUR_EDIT_RESULT_BUCKET");if(bucket.public!==false)throw Error("FOUR_EDIT_PRIVATE");
      const bytes=Buffer.from(await checked(await db.storage.from("studio-video-edit-special-results").download(x.object_path),"FOUR_EDIT_RESULT").arrayBuffer());if(sha(bytes)!==x.sha256||bytes.length!==Number(x.bytes))throw Error("FOUR_EDIT_HASH");
      let passed=false;
      if(operation==="subtitles"){
       const plain=bytes.toString("utf8").split(/\r?\n/).filter(l=>l.trim()&&!/^\d+$/.test(l.trim())&&!l.includes("-->")).join(" ").toLowerCase().replace(/[^a-z]+/g," ").trim();passed=plain==="video captions are ready"&&pr.caption_count>0;
      }else{
       const file=join(dir,operation+(operation==="background"?".webm":".mp4"));await writeFile(file,bytes,{mode:0o600});
       const media=operation==="background"?await inspectTransparentWebm(bytes):await verifyVideoEditSource(bytes,{includeMediaDetails:true,requireAudio:true});const g=media.geometry??{width:media.width,height:media.height,durationMs:media.duration_ms,hasAudio:media.hasAudio};
       passed=g.width===proof.width&&g.height===proof.height&&Math.abs(g.durationMs-proof.duration_ms)<=500&&g.hasAudio&&await compare(file,operation==="background");
      }
      log("four_edit_fixture_quality",{operation,passed,exactSource:true,actualMicroUSD:Number(receipt.actual_micro_usd)});
      // This semantic decision is valid ONLY for this known synthetic fixture. Never apply it to general customers.
      const decision=checked(await db.rpc("studio_special_customer_review",{p_id:id,p_task:x.task_id,p_sha:x.sha256,p_accept:passed,p_reviewer_sha:sha(Buffer.from(batch+"|"+operation+"|"+proof.sha256+"|"+x.sha256))}),"FOUR_EDIT_REVIEW");
      if(!passed||decision.state!=="settled")throw Error("FOUR_EDIT_FIXTURE_QUALITY_FAILED");
      settled=true;break;
     }
    }
    await sleep(8000);
   }
   if(!settled)throw Error("FOUR_EDIT_PENDING");
   const resultRoute=special?"video-edit-special-results":"video-edit-live-results",list=await call("GET",resultRoute+"?project="+project),item=list.data?.items?.find(x=>x.id===id);if(list.status!==200||!item)throw Error("FOUR_EDIT_RESULT_LIST");
   const delivery=await call("GET",resultRoute+"?project="+project+"&id="+id);if(delivery.status!==200||!delivery.data.url)throw Error("FOUR_EDIT_DELIVERY");
   const url=new URL(delivery.data.url);if(url.origin!==prod||!url.pathname.startsWith("/storage/v1/object/sign/")||!url.searchParams.get("token"))throw Error("FOUR_EDIT_DELIVERY_SCOPE");
   const down=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(30000)});if(!down.ok||!down.body)throw Error("FOUR_EDIT_DOWNLOAD");
   const reader=down.body.getReader(),parts=[];let size=0;try{for(;;){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>50000000)throw Error("FOUR_EDIT_DOWNLOAD_SIZE");parts.push(p.value)}}finally{await reader.cancel().catch(()=>{})}
   const data=Buffer.concat(parts);if(sha(data)!==item.sha256||size!==Number(item.bytes))throw Error("FOUR_EDIT_DOWNLOAD_HASH");
   const after=await wallet(),receipt=checked(await db.from("studio_video_edit_cost_receipts").select("actual_micro_usd,outcome").eq("reservation_id",id).single(),"FOUR_EDIT_RECEIPT");
   if(after.balance!==before.balance-expectedCredits||after.reserved!==0||receipt.outcome!=="delivered"||Number(receipt.actual_micro_usd)>expectedCost)throw Error("FOUR_EDIT_SETTLEMENT");
   summary.push({operation,credits:expectedCredits,actualMicroUSD:Number(receipt.actual_micro_usd),bytes:size,privateDelivery:true,idempotent:true});log("four_edit_customer_acceptance_passed",summary.at(-1));
   checked(await db.from("platform_configs").update({value:{state:"in_progress",capMicroUSD:cap,reservedCostMicroUSD:reservedCost,passed:summary,updatedAt:new Date().toISOString()}}).eq("key",batch).select("key").single(),"FOUR_EDIT_EVIDENCE");
  }
  checked(await db.from("platform_configs").update({value:{state:"completed",capMicroUSD:cap,passed:summary,actualMicroUSD:summary.reduce((a,x)=>a+x.actualMicroUSD,0),completedAt:new Date().toISOString()}}).eq("key",batch).select("key").single(),"FOUR_EDIT_EVIDENCE");
  log("four_edit_all_verified",{count:summary.length,actualMicroUSD:summary.reduce((a,x)=>a+x.actualMicroUSD,0)});
 }catch(err){
  await db.from("platform_configs").update({value:{state:"review_required",capMicroUSD:cap,reservedCostMicroUSD:reservedCost,passed:summary,reason:/^[A-Z_]+$/.test(err.message)?err.message:"FOUR_EDIT_REVIEW",updatedAt:new Date().toISOString()}}).eq("key",batch);
  throw err;
 }finally{if(sessionToken)await client.auth.signOut({scope:"global"}).catch(()=>{});await rm(dir,{recursive:true,force:true});}
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"FOUR_EDIT_REVIEW_NO_RETRY");process.exitCode=1});
