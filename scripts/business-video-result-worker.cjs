// Read/persist only. No submit operation, no settlement or charge authorization.
const {createClient}=require("@supabase/supabase-js"),{load}=require("./studio-agent-test-loader.cjs"),sharp=require("sharp");
const {downloadApprovedVideo}=require("./business-video-result-download.cjs");
const fs=require("node:fs"),ffmpeg=require("ffmpeg-static");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",owner=process.env.CRELAVO_BUSINESS_HELD_QUEUE_CANARY_ID,queueId=process.env.BUSINESS_WORKER_QUEUE_ID;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enabled=()=>process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL===origin&&process.env.BUSINESS_TEST_SUPABASE_URL===origin&&process.env.CRELAVO_BUSINESS_PRIVATE_STORAGE_TEST_ENABLED==="1"&&process.env.BUSINESS_WORKER_RESULT_TEST_ENABLED==="1"&&uuid.test(owner??"")&&uuid.test(queueId??"")&&!!process.env.BUSINESS_TEST_SUPABASE_SERVICE_ROLE_KEY?.trim()&&!!process.env.POYO_API_KEY?.trim()&&process.argv.includes("--confirm-result-read");
(async()=>{
 if(!enabled()){console.log("business-video-result-worker: disabled");return}
 if(!ffmpeg||!fs.existsSync(ffmpeg))throw Error("ffmpeg_unavailable");
 const db=createClient(origin,process.env.BUSINESS_TEST_SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const mocks={"server-only":{},"@/lib/supabase":{supabaseAdmin:()=>db},"@/lib/ffmpeg-runtime":{assertFfmpegAvailable:()=>ffmpeg},sharp:Object.assign(sharp,{default:sharp})};
 const one=async query=>{const r=await query;if(r.error||!r.data)throw Error("result_job_unverified");return r.data};
 const q=await one(db.from("business_media_queue").select("id,video_job_id,plan_hash,term_id,state").eq("id",queueId).eq("user_id",owner).eq("kind","video").eq("state","held_for_review").maybeSingle());
 const release=await one(db.from("business_worker_releases").select("request_hash,plan_hash,claimed_at").eq("queue_id",queueId).eq("user_id",owner).maybeSingle());
 const j=await one(db.from("business_creative_video_jobs").select("id,state,quote_hash,term_id").eq("id",q.video_job_id).eq("user_id",owner).maybeSingle());
 const a=await one(db.from("business_creative_video_attempts").select("request_hash,state,provider_task_id").eq("job_id",j.id).maybeSingle());
 if(!release.claimed_at||release.plan_hash!==q.plan_hash||j.quote_hash!==q.plan_hash||j.term_id!==q.term_id||a.request_hash!==release.request_hash||!a.provider_task_id||!["accepted","terminal_review"].includes(a.state)||!["reserved","reconciliation_required"].includes(j.state))throw Error("result_identity_unverified");
 const existing=await db.from("business_creative_video_artifacts").select("job_id,provider_task_id").eq("job_id",j.id).eq("user_id",owner).maybeSingle();
 if(existing.error)throw Error("artifact_state_unverified");
 if(existing.data){if(existing.data.provider_task_id!==a.provider_task_id)throw Error("artifact_identity_conflict");console.log("business-video-result-worker: artifact already recorded");return}
 const {pollOriginalVideoResult}=load("src/lib/business-provider-transport.ts",mocks),result=await pollOriginalVideoResult(a.provider_task_id,process.env.POYO_API_KEY,fetch);
 if(result.observation.observation==="status_unknown"){console.log("business-video-result-worker: status unknown; do not resubmit");return}
 if(result.observation.observation==="poll_original_task"){console.log("business-video-result-worker: pending");return}
 const recorded=await db.rpc("business_observe_video_attempt",{p_user:owner,p_job:j.id,p_observation:"terminal_review",p_task:a.provider_task_id});
 if(recorded.error||recorded.data!=="terminal_review")throw Error("terminal_observation_unconfirmed");
 if(!result.candidate){console.log("business-video-result-worker: terminal review, no unique successful video");return}
 const bytes=await downloadApprovedVideo(result.candidate.url,process.env.BUSINESS_POYO_RESULT_HOST??"");
 const {persistBusinessVideoArtifact}=load("src/lib/business-private-video.ts",mocks);
 const proof=await persistBusinessVideoArtifact({owner,jobId:j.id,providerTaskId:a.provider_task_id,bytes});
 if(!proof.artifactRecorded||!proof.privateStorageVerified)throw Error("artifact_unconfirmed");
 console.log("business-video-result-worker: private artifact recorded; actual cost and customer delivery review required");
})().catch(()=>{console.error("business-video-result-worker: result unconfirmed; never resubmit");process.exitCode=1});
