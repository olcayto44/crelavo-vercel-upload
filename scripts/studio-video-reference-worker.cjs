// Supervised isolated reference job. Never logs private links, secrets, prompt or provider response.
const {createClient}=require("@supabase/supabase-js"),{load}=require("./studio-agent-test-loader.cjs"),sharp=require("sharp"),fs=require("node:fs"),ffmpeg=require("ffmpeg-static");
const {createHash}=require("node:crypto"),{requireBucket,persist}=require("./studio-video-test-storage.cjs"),{downloadApprovedVideo}=require("./business-video-result-download.cjs");
const env=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",owner=env.CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID,id=env.STUDIO_VIDEO_TEST_RESERVATION_ID;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,sha=/^[a-f0-9]{64}$/;
function enabled(){return env.VERCEL_ENV!=="production"&&env.STUDIO_AGENT_TEST_DATABASE_URL===origin&&env.NEXT_PUBLIC_SUPABASE_URL===origin&&env.CRELAVO_STUDIO_VIDEO_REFERENCE_TEST_ENABLED==="1"&&env.CRELAVO_STUDIO_VIDEO_RESERVATION_TEST_ENABLED==="1"&&env.CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED==="1"&&uuid.test(owner??"")&&uuid.test(id??"")&&!!env.STUDIO_AGENT_TEST_SERVICE_KEY?.trim()}
(async()=>{
 if(!enabled()){console.log("studio-reference-worker: disabled");return}
 const modes=["--inspect","--confirm-single-paid-reference-test","--confirm-reference-result-read","--confirm-reference-cleanup"].filter(x=>process.argv.includes(x));
 if(modes.length!==1)throw Error("exactly_one_mode_required");
 const mode=modes[0],db=createClient(origin,env.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const mocks={sharp:Object.assign(sharp,{default:sharp}),"server-only":{},"@/lib/supabase":{supabaseAdmin:()=>db}};
 const one=async q=>{const r=await q;if(r.error||!r.data)throw Error("reference_job_unverified");return r.data};
 const reservation=await one(db.from("studio_video_test_reservations").select("id,user_id,quote_hash,pack_id,credits,duration,aspect,prompt,estimated_micro_usd,state").eq("id",id).eq("user_id",owner).maybeSingle());
 const binding=await one(db.from("studio_video_reference_bindings").select("quote_hash,plan_hash,request_hash,refs,stage_token,stage_finished_at,staged_until,cleanup_started_at,cleaned_at").eq("reservation_id",id).eq("user_id",owner).maybeSingle());
 const {centralVideoQuote}=load("src/lib/studio-agent/central-video-policy.ts",mocks),{studioReferenceTransferPlan}=load("src/lib/studio-agent/studio-video-reference-transfer.ts",mocks);
 const q=centralVideoQuote({modelId:"magi-2",packId:reservation.pack_id,prompt:reservation.prompt,duration:reservation.duration,aspect:reservation.aspect},owner,0,{});
 const raw={owner,reservationId:id,quoteHash:q.planHash,prompt:reservation.prompt,duration:reservation.duration,aspect:reservation.aspect,references:binding.refs};
 const p=studioReferenceTransferPlan(raw),requestHash=createHash("sha256").update(JSON.stringify({version:"studio-video-reference-request-v1",planHash:p.planHash})).digest("hex");
 if(q.planHash!==reservation.quote_hash||q.planHash!==binding.quote_hash||q.packageCredits!==reservation.credits||q.providerCostMicroUSD!==reservation.estimated_micro_usd||p.planHash!==binding.plan_hash||requestHash!==binding.request_hash)throw Error("reference_plan_changed");
 if(mode==="--inspect"){console.log(JSON.stringify({id,quoteHash:p.quoteHash,planHash:p.planHash,requestHash,referenceCount:p.references.length,estimatedMicroUSD:p.estimatedMicroUSD,dispatchEnabled:false}));return}
 if(env.STUDIO_VIDEO_TEST_REFERENCE_PLAN_HASH!==p.planHash||!sha.test(requestHash))throw Error("reference_plan_not_approved");
 const {stageStudioReferenceTransfer,cleanupStudioReferenceTransfer}=load("src/lib/studio-agent/studio-video-reference-transfer-server.ts",mocks);
 if(mode==="--confirm-reference-cleanup"){
  await cleanupStudioReferenceTransfer(raw);console.log("studio-reference-worker: cleanup verified");return;
 }
 if(!env.STUDIO_VIDEO_TEST_POYO_KEY?.trim()||env.CRELAVO_STUDIO_VIDEO_PROVIDER_APPROVED!=="1"||reservation.state!=="reserved")throw Error("provider_or_hold_unverified");
 const {submitStudioReferenceOnce,pollOriginalVideoResult}=load("src/lib/business-provider-transport.ts",mocks);
 async function observe(state,task,credits){const r=await db.rpc("studio_video_test_observe",{p_user:owner,p_id:id,p_request:requestHash,p_state:state,p_task:task,p_credits:credits});if(r.error||r.data!==state)throw Error("observation_unconfirmed")}
 if(mode==="--confirm-reference-result-read"){
  if(env.CRELAVO_STUDIO_VIDEO_RESULT_TEST_ENABLED!=="1")throw Error("result_read_disabled");
  const a=await one(db.from("studio_video_test_attempts").select("task_id,state,request_hash").eq("reservation_id",id).eq("user_id",owner).maybeSingle());
  if(a.request_hash!==requestHash||!a.task_id||!["accepted","finished_review","failed_review"].includes(a.state))throw Error("task_unverified");
  if(a.state==="failed_review"){console.log("studio-reference-worker: failed result; review required");return}
  const prior=await db.from("studio_video_test_artifacts").select("task_id").eq("reservation_id",id).eq("user_id",owner).maybeSingle();
  if(prior.error)throw Error("artifact_unverified");
  if(prior.data){if(prior.data.task_id!==a.task_id)throw Error("artifact_task_mismatch");console.log("studio-reference-worker: artifact recorded");return}
  const result=await pollOriginalVideoResult(a.task_id,env.STUDIO_VIDEO_TEST_POYO_KEY,fetch),o=result.observation;
  if(o.observation==="terminal_review"&&"providerState" in o)await observe(o.providerState==="finished"?"finished_review":"failed_review",a.task_id,o.reportedCredits);
  if(result.candidate&&o.observation==="terminal_review"){
   if(!ffmpeg||!fs.existsSync(ffmpeg))throw Error("ffmpeg_unavailable");
   await requireBucket(db);
   const bytes=await downloadApprovedVideo(result.candidate.url,env.STUDIO_VIDEO_TEST_POYO_RESULT_HOST??"");
   await persist(db,reservation,a.task_id,bytes,ffmpeg);
  }
  console.log("studio-reference-worker:",o.observation,"; invoice and cleanup review required");return;
 }
 if(env.CRELAVO_STUDIO_VIDEO_WORKER_TEST_ENABLED!=="1"||env.CRELAVO_STUDIO_VIDEO_REFERENCE_TARIFF_VERIFIED!=="1"||env.CRELAVO_STUDIO_VIDEO_TARIFF_VERIFIED!=="1"||env.CRELAVO_STUDIO_VIDEO_REFERENCE_TRANSFER_APPROVED!=="1")throw Error("dispatch_disabled");
 if(!ffmpeg||!fs.existsSync(ffmpeg))throw Error("ffmpeg_unavailable");
 await requireBucket(db);
 if(binding.stage_token||binding.stage_finished_at||binding.staged_until||binding.cleanup_started_at||binding.cleaned_at)throw Error("reference_stage_already_started");
 const release=await one(db.from("studio_video_test_releases").select("quote_hash,request_hash,max_micro_usd,expires_at").eq("reservation_id",id).eq("user_id",owner).maybeSingle());
 if(release.quote_hash!==p.quoteHash||release.request_hash!==requestHash||release.max_micro_usd<p.estimatedMicroUSD||Date.parse(release.expires_at)<=Date.now()+60000)throw Error("release_unverified");
 const staged=await stageStudioReferenceTransfer(raw);
 if(staged.requestHash!==requestHash||Date.parse(staged.expiresAt)<=Date.now()+60000)throw Error("staging_expired");
 const claim=async hash=>{
  if(!enabled()||hash!==requestHash||Date.parse(staged.expiresAt)<=Date.now()+60000)return false;
  const r=await db.rpc("studio_video_reference_claim",{p_user:owner,p_id:id,p_quote:p.quoteHash,p_request:hash,p_plan:p.planHash});
  if(r.error)throw Error("claim_unconfirmed");return r.data===true;
 };
 const result=await submitStudioReferenceOnce(raw,staged.urls,requestHash,env.STUDIO_VIDEO_TEST_POYO_KEY,claim,fetch);
 await observe(result.observation,result.taskId,null);
 console.log("studio-reference-worker:",result.observation,"; no automatic retry or debit");
})().catch(()=>{console.error("studio-reference-worker: outcome unconfirmed; review existing stage/attempt, never resubmit");process.exitCode=1});
