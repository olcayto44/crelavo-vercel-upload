// Synthetic speech only; one isolated Scribe V2 inference with exact task receipt and private SRT readback.
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {scribeWordsToCaptions}=load("src/lib/studio-video-edit-special-provider.ts");
const {assembleVerifiedSubtitleChunks}=load("src/lib/studio-video-edit-subtitle-assembly.ts");
const {createHash}=require("node:crypto"),{mkdtemp,readFile,rm}=require("node:fs/promises"),{tmpdir}=require("node:os"),{join}=require("node:path"),exec=require("node:util").promisify(require("node:child_process").execFile);
const env=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",model="fal-ai/elevenlabs/speech-to-text/scribe-v2",id="scribe-v2-long-fixture-1",table="studio_video_scribe_long_pilot",limit=16000;
const sha=b=>createHash("sha256").update(b).digest("hex"),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data};
const log=(phase,data={})=>console.log("SCRIBE_LONG "+JSON.stringify({phase,...data}));
async function bytes(r,max){if(!r.ok||!r.body)throw Error("HTTP_"+r.status);let n=0;const a=[],rd=r.body.getReader();try{for(;;){const p=await rd.read();if(p.done)break;n+=p.value.length;if(n>max)throw Error("BODY_LIMIT");a.push(p.value)}}finally{await rd.cancel().catch(()=>{})}return Buffer.concat(a);}
const options=key=>({method:"GET",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}});
async function json(url,key){return JSON.parse((await bytes(await fetch(url,options(key)),1000000)).toString("utf8"));}
function cdn(raw,upload=false){const u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password||u.hash||u.port||!["fal.media","v3.fal.media","v3b.fal.media"].includes(u.hostname)||!upload&&(!u.pathname.startsWith("/files/")||u.search))throw Error("CDN_REVIEW");return u;}
async function billing(task,created){const url=new URL("https://api.fal.ai/v1/models/billing-events"),start=Date.parse(created);if(!Number.isFinite(start)||start>Date.now()||Date.now()-start>7*86400000)throw Error("BILLING_WINDOW");
 for(const [k,v] of Object.entries({request_id:task,endpoint_id:model,start:new Date(start-300000).toISOString(),end:new Date().toISOString(),limit:"100"}))url.searchParams.set(k,v);
 const d=await json(url,env.FAL_BILLING_KEY);if(d.has_more!==false||d.next_cursor!==null||!Array.isArray(d.billing_events)||d.billing_events.length>1)throw Error("BILLING_REVIEW");if(!d.billing_events.length)return null;
 const r=d.billing_events[0],at=Date.parse(r.timestamp);
 if(r.request_id!==task||r.endpoint_id!==model||!Number.isFinite(at)||at<start-300000||at>Date.now()+60000||!Number.isSafeInteger(r.cost_estimate_nano_usd)||r.cost_estimate_nano_usd<0||typeof r.cost_total!=="number"||Math.abs(r.cost_total*1e9-r.cost_estimate_nano_usd)>1||r.unit!=="minutes"||!Number.isFinite(r.quantity)||r.quantity<0)throw Error("BILLING_REVIEW");
 return {actualMicroUSD:Math.ceil(r.cost_estimate_nano_usd/1000),unit:r.unit,quantity:r.quantity,evidence:"fal-billing-event:"+sha(JSON.stringify(r))};
}
async function main(){
 const e=isolatedCustomerVideoEnvironment();if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="scribe-long-one-fixture"||!env.FAL_KEY||!env.FAL_BILLING_KEY)throw Error("GUARD");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);if(slots.length!==2||slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const owner=slots[0].user_id,u=check(await db.auth.admin.getUserById(owner),"IDENTITY").user;if(u?.email!=="magi2-customer-acceptance-1@example.com"||!u.email_confirmed_at||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1)throw Error("IDENTITY");
 const policy=check(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"POLICY");if(policy.enabled)throw Error("POLICY");
 const tariffs=check(await db.from("studio_video_edit_tariffs").select("enabled"),"TARIFFS");if(tariffs.some(t=>t.enabled))throw Error("TARIFFS");
 const bria=check(await db.from("studio_video_special_bria_pilot").select("state,asset_id,user_id").eq("id","bria-v3-fixture-1").single(),"BRIA");if(bria.state!=="verified_technical"||bria.user_id!==owner)throw Error("BRIA");
 const proof=check(await db.from("studio_video_edit_proofs").select("project_id").eq("asset_id",bria.asset_id).eq("user_id",owner).single(),"PROJECT"),project=proof.project_id;
 const p=check(await db.from("studio_projects").select("settings").eq("id",project).eq("user_id",owner).single(),"PROJECT");if(p.settings?.fixture!=="magi2-isolated-edit-source-v1")throw Error("PROJECT");
 const old=await db.from(table).select("*").eq("id",id).maybeSingle();if(old.error)throw Error("LEDGER");let row=old.data;
 const update=async fields=>check(await db.from(table).update({...fields,updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",owner).select("*").single(),"LEDGER_UPDATE");
 if(row&&(row.user_id!==owner||row.project_id!==project||row.model!==model||row.duration_ms!==65000||row.estimated_micro_usd!==limit))throw Error("LEDGER_SCOPE");
 if(row?.state==="verified_technical"){log("already_verified",{paidRequests:0});return;}
 if(!row){
  const priceUrl=new URL("https://api.fal.ai/v1/models/pricing");priceUrl.searchParams.set("endpoint_id",model);
  const price=await json(priceUrl,env.FAL_KEY),rate=price.prices?.[0];if(price.prices?.length!==1||rate?.endpoint_id!==model||rate.currency!=="USD"||rate.unit!=="minutes"||rate.unit_price!==.008||price.has_more!==false||price.next_cursor!==null)throw Error("PRICE");
  const dir=await mkdtemp(join(tmpdir(),"crelavo-scribe-"));
  let audio;
  try{
   const raw=join(dir,"speech.wav"),out=join(dir,"fixture.wav");
   await exec("espeak-ng",["-v","en-us","-s","140","-w",raw,Array(8).fill("The blue bicycle is ready. This is a Crelavo subtitle test.").join(" ")],{timeout:20000,maxBuffer:100000});
   await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-i",raw,"-af","apad","-t","65","-ac","1","-ar","16000","-c:a","pcm_s16le",out],{timeout:20000,maxBuffer:100000});
   audio=await readFile(out);if(audio.length<2080000||audio.length>2081000||audio.toString("ascii",0,4)!=="RIFF")throw Error("AUDIO");
   const f=JSON.parse((await exec("ffprobe",["-v","error","-show_entries","format=duration:stream=codec_name,sample_rate,channels","-of","json",out],{timeout:15000,maxBuffer:100000})).stdout);if(Number(f.format.duration)!==65||f.streams[0].codec_name!=="pcm_s16le"||Number(f.streams[0].sample_rate)!==16000||f.streams[0].channels!==1)throw Error("AUDIO_PROOF");
  }finally{await rm(dir,{recursive:true,force:true})}
  const hash=sha(audio),bucket=check(await db.storage.getBucket("studio-video-edit-audio"),"BUCKET");if(bucket.public!==false)throw Error("BUCKET");
  const store=db.storage.from("studio-video-edit-audio"),object=owner+"/"+project+"/scribe-v2-long-fixture/"+hash+".wav";
  await store.upload(object,audio,{contentType:"audio/wav",upsert:false,cacheControl:"0"});
  const saved=check(await store.download(object),"AUDIO_READBACK");if(saved.size!==audio.length||sha(Buffer.from(await saved.arrayBuffer()))!==hash)throw Error("AUDIO_READBACK");
  const lifecycle=JSON.stringify({expiration_duration_seconds:3600}),init=JSON.parse((await bytes(await fetch("https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+env.FAL_KEY,"Content-Type":"application/json","X-Fal-Object-Lifecycle":lifecycle},body:JSON.stringify({file_name:"crelavo-speech-fixture.wav",content_type:"audio/wav"})}),65536)).toString("utf8"));
  const upload=cdn(init.upload_url,true),file=cdn(init.file_url),put=await fetch(upload,{method:"PUT",redirect:"error",signal:AbortSignal.timeout(60000),headers:{"Content-Type":"audio/wav"},body:audio});if(!put.ok)throw Error("UPLOAD_HTTP_"+put.status);await put.body?.cancel();
  const copy=await bytes(await fetch(file,{redirect:"error",signal:AbortSignal.timeout(20000)}),2200000);if(copy.length!==audio.length||sha(copy)!==hash)throw Error("TRANSFER");
  const payload={audio_url:file.href,language_code:"eng",tag_audio_events:false,diarize:false},requestHash=sha(JSON.stringify({id,owner,project,model,sourceSha:hash,payload,limit}));
  row=check(await db.from(table).insert({id,user_id:owner,project_id:project,source_sha256:hash,request_hash:requestHash,duration_ms:65000,model,estimated_micro_usd:limit}).select("*").single(),"CLAIM");
  let task=null;try{const sent=await fetch("https://queue.fal.run/"+model,{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+env.FAL_KEY,"Content-Type":"application/json","X-Fal-Object-Lifecycle":lifecycle},body:JSON.stringify(payload)}),res=JSON.parse((await bytes(sent,262144)).toString("utf8"));if(uuid.test(res.request_id||""))task=res.request_id}catch{}
  row=await update({task_id:task,state:task?"submitted":"submission_unknown"});log(row.state,{estimatedMicroUSD:limit,sourceVerified:true});if(!task)throw Error("NO_RESUBMIT");
 }
 if(!uuid.test(row.task_id||"")||["claimed","submission_unknown"].includes(row.state))throw Error("ORIGINAL_TASK_REQUIRED");
 const task=row.task_id,queue="https://queue.fal.run/fal-ai/elevenlabs/requests/"+task;
 for(let i=0;i<20;i++){
  const st=await json(queue+"/status",env.FAL_KEY);if(st.request_id!==task||!["IN_QUEUE","IN_PROGRESS","COMPLETED"].includes(st.status))throw Error("STATUS");
  if(st.status!=="COMPLETED"){row=await update({state:"processing"});log("processing");await new Promise(r=>setTimeout(r,12000));continue;}
  const response=await fetch(queue,options(env.FAL_KEY)),receipt=await billing(task,row.created_at);
  if(!receipt){await response.body?.cancel();row=await update({state:"billing_pending"});await new Promise(r=>setTimeout(r,12000));continue;}
  if(!response.ok){await response.body?.cancel();await update({receipt,state:"failed_review"});log("result_review",{http:response.status,actualMicroUSD:receipt.actualMicroUSD});return;}
  const result=JSON.parse((await bytes(response,1000000)).toString("utf8"));row=await update({receipt,state:"technical_review"});log("cost_verified",{actualMicroUSD:receipt.actualMicroUSD,quantity:receipt.quantity});
  if(receipt.actualMicroUSD<=0||receipt.actualMicroUSD>limit||receipt.quantity>2||result.language_code!=="eng"||typeof result.text!=="string"||result.text.length>2000||!Array.isArray(result.words)||result.words.length>500)throw Error("RESULT_REVIEW");
  const cues=scribeWordsToCaptions(result,65,0),transcript=cues.map(c=>c.text).join(" ").toLowerCase();
  if(!/blue/.test(transcript)||!/bicycle/.test(transcript)||!/subtitle/.test(transcript)||!cues.length)throw Error("SPEECH_REVIEW");
  const assembled=assembleVerifiedSubtitleChunks([{chunkIndex:0,offsetMs:0,durationMs:65000,sourceSha256:row.source_sha256,quoteHash:row.request_hash,taskId:task,resultHash:sha(JSON.stringify(result)),state:"completed_review",cues}],{durationMs:65000,sourceSha256:row.source_sha256,quoteHash:row.request_hash});
  if(!assembled.editorImportEligible||!assembled.srt)throw Error("SRT_REVIEW");
  const srt=Buffer.from(assembled.srt,"utf8"),hash=sha(srt),bucket=check(await db.storage.getBucket("studio-private"),"BUCKET");if(bucket.public!==false)throw Error("BUCKET");
  const object=owner+"/"+project+"/scribe-v2-long-fixture-"+hash+".srt",store=db.storage.from("studio-private");await store.upload(object,srt,{contentType:"text/plain",upsert:false,cacheControl:"0"});
  const signed=check(await store.createSignedUrl(object,60),"SIGNED"),link=new URL(signed.signedUrl);if(link.origin!==origin||link.pathname!=="/storage/v1/object/sign/studio-private/"+object||!link.searchParams.get("token"))throw Error("DELIVERY_SCOPE");
  const copy=await bytes(await fetch(link,{redirect:"error",signal:AbortSignal.timeout(20000)}),50000);if(sha(copy)!==hash||copy.length!==srt.length)throw Error("DELIVERY_HASH");
  await update({state:"verified_technical",output_proof:{objectPath:object,sha256:hash,bytes:srt.length,cueCount:cues.length,language:"eng",durationMs:65000,knownSpeechMatched:true,private:true,sha256Verified:true}});
  log("verified_technical",{cueCount:cues.length,knownSpeechMatched:true,private:true,sha256Verified:true,actualMicroUSD:receipt.actualMicroUSD,customerCreditCharged:false});return;
 }
 log("bounded_poll_ended",{noResubmit:true});
}
main().catch(e=>{console.error("SCRIBE_LONG "+(/^[A-Z_]+(?:_HTTP_[0-9]{3})?$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1});
