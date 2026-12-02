// Supervised one-job Studio test worker; no automatic retry, no Business credits.
const {createClient}=require("@supabase/supabase-js"),{load}=require("./studio-agent-test-loader.cjs"),sharp=require("sharp");
const {requireBucket,readback,persist}=require("./studio-video-test-storage.cjs");
const {downloadApprovedVideo}=require("./business-video-result-download.cjs");
const fs=require("node:fs"),ffmpeg=require("ffmpeg-static");
const testUrl="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const env=process.env,owner=env.CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID,id=env.STUDIO_VIDEO_TEST_RESERVATION_ID;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enabled=()=>env.VERCEL_ENV!=="production"&&env.STUDIO_AGENT_TEST_DATABASE_URL===testUrl&&env.NEXT_PUBLIC_SUPABASE_URL===testUrl&&env.CRELAVO_STUDIO_VIDEO_RESERVATION_TEST_ENABLED==="1"&&env.CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED==="1"&&uuid.test(owner??"")&&uuid.test(id??"")&&!!env.STUDIO_AGENT_TEST_SERVICE_KEY?.trim();
const bucket="studio-video-test-private";
(async()=>{
 if(!enabled()){console.log("studio-video-test-worker: disabled");return}
 const modes=["--inspect","--confirm-single-paid-test","--confirm-result-read","--confirm-settlement"].filter(x=>process.argv.includes(x));
 if(modes.length!==1)throw Error("exactly_one_mode_required");
 const mode=modes[0],db=createClient(testUrl,env.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const mocks={sharp:Object.assign(sharp,{default:sharp}),"server-only":{}};
 const one=async q=>{const r=await q;if(r.error||!r.data)throw Error("reservation_unverified");return r.data};
 const reservation=await one(db.from("studio_video_test_reservations").select("id,user_id,quote_hash,pack_id,credits,duration,aspect,prompt,estimated_micro_usd,state").eq("id",id).eq("user_id",owner).maybeSingle());
 if(mode==="--confirm-settlement"){
  if(env.CRELAVO_STUDIO_VIDEO_SETTLEMENT_TEST_ENABLED!=="1"||env.CRELAVO_STUDIO_VIDEO_PROVIDER_APPROVED!=="1")throw Error("settlement_disabled");
  const a=await one(db.from("studio_video_test_artifacts").select("task_id,sha256,byte_length,object_path").eq("reservation_id",id).eq("user_id",owner).maybeSingle());
  if(a.object_path!==owner+"/"+id+"/"+a.sha256+".mp4"||!(/^[a-f0-9]{64}$/).test(a.sha256)||env.STUDIO_VIDEO_TEST_APPROVED_TASK_ID!==a.task_id||env.STUDIO_VIDEO_TEST_APPROVED_SHA256!==a.sha256)throw Error("settlement_identity_unverified");
  const cost=Number(env.STUDIO_VIDEO_TEST_ACTUAL_MICRO_USD),evidence=env.STUDIO_VIDEO_TEST_INVOICE_EVIDENCE;
  if(!Number.isSafeInteger(cost)||cost<=0||!evidence||evidence.length<10||evidence.length>160)throw Error("invoice_unverified");
  await readback(await requireBucket(db),a.object_path,a.sha256,a.byte_length);
  const result=await db.rpc("studio_video_test_settle",{p_user:owner,p_id:id,p_task:a.task_id,p_sha:a.sha256,p_actual:cost,p_evidence:evidence});
  if(result.error||result.data?.state!=="settled")throw Error("settlement_unconfirmed");
  console.log("studio-video-test-worker: settled");return;
 }
 const binding=await db.from("studio_video_reference_bindings").select("reservation_id").eq("reservation_id",id).eq("user_id",owner).maybeSingle();
 if(binding.error||binding.data)throw Error("reference_worker_required");
 const {prepareStudioVideoAttempt}=load("src/lib/studio-agent/studio-video-attempt.ts",mocks);
 const prepared=prepareStudioVideoAttempt(reservation);
 if(mode==="--inspect"){console.log(JSON.stringify({reservationId:id,quoteHash:prepared.quoteHash,requestHash:prepared.requestHash,estimateMicroUSD:prepared.estimateMicroUSD,dispatchEnabled:false}));return}
 if(!env.STUDIO_VIDEO_TEST_POYO_KEY?.trim()||env.CRELAVO_STUDIO_VIDEO_PROVIDER_APPROVED!=="1")throw Error("provider_not_approved");
 const {submitStudioVideoOnce,pollOriginalVideoResult}=load("src/lib/business-provider-transport.ts",mocks);
 const observe=async(state,task,credits)=>{const r=await db.rpc("studio_video_test_observe",{p_user:owner,p_id:id,p_request:prepared.requestHash,p_state:state,p_task:task,p_credits:credits});if(r.error||r.data!==state)throw Error("observation_unconfirmed")};
 if(mode==="--confirm-result-read"){
  if(env.CRELAVO_STUDIO_VIDEO_RESULT_TEST_ENABLED!=="1")throw Error("result_read_disabled");
  const a=await one(db.from("studio_video_test_attempts").select("request_hash,state,task_id").eq("reservation_id",id).eq("user_id",owner).maybeSingle());
  if(a.request_hash!==prepared.requestHash||!a.task_id||!["accepted","finished_review"].includes(a.state))throw Error("original_task_unverified");
  const prior=await db.from("studio_video_test_artifacts").select("task_id").eq("reservation_id",id).eq("user_id",owner).maybeSingle();
  if(prior.error)throw Error("artifact_unverified");
  if(prior.data){if(prior.data.task_id!==a.task_id)throw Error("artifact_task_mismatch");console.log("studio-video-test-worker: artifact recorded");return}
  const result=await pollOriginalVideoResult(a.task_id,env.STUDIO_VIDEO_TEST_POYO_KEY,fetch);
  const o=result.observation;
  if(o.observation==="terminal_review"&&"providerState" in o){await observe(o.providerState==="finished"?"finished_review":"failed_review",a.task_id,o.reportedCredits)}
  if(result.candidate&&o.observation==="terminal_review"){
   if(!ffmpeg||!fs.existsSync(ffmpeg))throw Error("ffmpeg_unavailable");
   await requireBucket(db);
   const bytes=await downloadApprovedVideo(result.candidate.url,env.STUDIO_VIDEO_TEST_POYO_RESULT_HOST??"");
   await persist(db,reservation,a.task_id,bytes,ffmpeg);
   console.log("studio-video-test-worker: verified private artifact; invoice review required");return;
  }
  console.log("studio-video-test-worker:",o.observation,"; no resubmit or debit");
  return;
 }
 if(env.CRELAVO_STUDIO_VIDEO_WORKER_TEST_ENABLED!=="1"||env.CRELAVO_STUDIO_VIDEO_TARIFF_VERIFIED!=="1")throw Error("dispatch_disabled");
 if(!ffmpeg||!fs.existsSync(ffmpeg))throw Error("ffmpeg_unavailable");
 const storage=await db.storage.getBucket(bucket),b=storage.data;
 if(storage.error||!b||b.public!==false||Number(b.file_size_limit)!==50*1024*1024||!Array.isArray(b.allowed_mime_types)||b.allowed_mime_types.length!==1||b.allowed_mime_types[0]!=="video/mp4")throw Error("private_storage_unverified");
 const claim=async hash=>{
  if(!enabled()||hash!==prepared.requestHash)return false;
  const r=await db.rpc("studio_video_test_claim",{p_user:owner,p_id:id,p_quote:prepared.quoteHash,p_request:hash});
  if(r.error)throw Error("claim_unconfirmed");return r.data===true;
 };
 const result=await submitStudioVideoOnce(reservation,env.STUDIO_VIDEO_TEST_POYO_KEY,claim,fetch);
 await observe(result.observation,result.taskId,null);
 console.log("studio-video-test-worker:",result.observation,"; no debit");
})().catch(()=>{console.error("studio-video-test-worker: outcome unconfirmed; inspect existing reservation, never resubmit");process.exitCode=1});
