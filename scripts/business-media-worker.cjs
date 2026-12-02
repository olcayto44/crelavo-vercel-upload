// Explicit, one-shot test worker. Not a scheduled service; default disabled.
const {createClient}=require("@supabase/supabase-js"),{load}=require("./studio-agent-test-loader.cjs"),sharp=require("sharp");
const testUrl="https://bwzxdxqgrgbsvndinmrv.supabase.co",uuid=/^[a-f0-9-]{36}$/i;
const owner=process.env.CRELAVO_BUSINESS_HELD_QUEUE_CANARY_ID,queueId=process.env.BUSINESS_WORKER_QUEUE_ID;
const enabled=()=>process.env.VERCEL_ENV!=="production"&&process.env.BUSINESS_TEST_SUPABASE_URL===testUrl&&process.env.NEXT_PUBLIC_SUPABASE_URL===testUrl&&process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_HELD_QUEUE_TEST_ENABLED==="1"&&process.env.BUSINESS_WORKER_REAL_TEST_ENABLED==="1"&&process.env.BUSINESS_WORKER_PROVIDER_APPROVED==="1"&&uuid.test(owner??"")&&uuid.test(queueId??"")&&!!process.env.BUSINESS_TEST_SUPABASE_SERVICE_ROLE_KEY?.trim()&&process.argv.includes("--confirm-single-paid-test");
(async()=>{
 if(!enabled()){console.log("business-media-worker: disabled");return;}
 const db=createClient(testUrl,process.env.BUSINESS_TEST_SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const mocks={"server-only":{},"@/lib/supabase":{supabaseAdmin:()=>db},sharp:Object.assign(sharp,{default:sharp})};
 const {prepareBusinessQueueForWorker}=load("src/lib/business-queue-preflight.ts",mocks);
 const {submitTextVideoOnce,submitTextImageOnce}=load("src/lib/business-provider-transport.ts",mocks);
 const p=await prepareBusinessQueueForWorker(owner,queueId);
 if(p.estimateMicroUSD>2400000)throw Error("worker_cap");
 const claim=async hash=>{
  if(!enabled())return false;
  const r=await db.rpc("business_claim_released_media",{p_user:owner,p_queue:queueId,p_plan:p.planHash,p_request:hash});
  if(r.error)throw Error("worker_claim_unconfirmed");return r.data===true;
 };
 if(p.kind==="video"){
  const result=await submitTextVideoOnce(owner,p.brief,process.env.POYO_API_KEY??"",claim,fetch);
  const saved=await db.rpc("business_observe_video_attempt",{p_user:owner,p_job:p.jobId,p_observation:result.observation,p_task:result.taskId});
  if(saved.error||saved.data!==result.observation)throw Error("worker_observation_unconfirmed");
  console.log("business-media-worker:",result.observation);
 }else{
  const result=await submitTextImageOnce(p.brief.request,p.planHash,process.env.MINIMAX_API_KEY??"",claim,fetch);
  const good=result.state==="artifact_validated";
  const state=good?"artifact_review":"unknown";
  const saved=await db.rpc("business_observe_image_attempt",{p_user:owner,p_job:p.jobId,p_state:state,p_receipt:good?result.receipt.providerRequestId:result.providerRequestId??null});
  if(saved.error||saved.data!==state)throw Error("worker_observation_unconfirmed");
  // Receipt is retained. No paid settlement, verified delivery or automatic retry.
  // Private image persistence remains a separate trusted worker step.
  console.log("business-media-worker:",state);
 }
})().catch(()=>{console.error("business-media-worker: execution unconfirmed; do not resubmit");process.exitCode=1});
