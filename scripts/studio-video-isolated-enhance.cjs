// Exactly one explicit isolated Enhance reservation. No fallback or resubmission.
const assert=require("node:assert/strict"),{createHash}=require("node:crypto"),{spawnSync}=require("node:child_process");
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {quoteVerifiedVideoEdit}=load("src/lib/studio-video-edit-quote.ts");
const {prepareVideoEditAttempt}=load("src/lib/studio-video-edit-fal-transport.ts");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",tag="isolated-enhance-1080p-v1",rid="7e89fa4c-2017-4d03-a71a-3a00a6260011",tid="7e89fa4c-2017-4d03-a71a-3a00a6260012",cost=36000,credits=50;
const check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data;};
const env=process.env;
async function main(){
 const e=isolatedCustomerVideoEnvironment();
 if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="poll-existing-1080p"||!env.FAL_KEY?.trim()||!env.FAL_BILLING_KEY?.trim())throw Error("isolated_enhance_guard");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);
 if(slots.some(s=>!s.user_id||s.dispatch_approved))throw Error("slots");
 const s=slots[0],owner=s.user_id,u=check(await db.auth.admin.getUserById(owner),"identity").user;
 if(u?.email!=="magi2-customer-acceptance-1@example.com"||!u.email_confirmed_at||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1)throw Error("identity");
 const gate=check(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"gate");if(gate.enabled)throw Error("gate");
 const proof=check(await db.from("studio_video_edit_proofs").select("*").eq("user_id",owner).single(),"source");
 if(proof.duration_ms!==4240||proof.width!==1920||proof.height!==1080||proof.bytes!==1859199)throw Error("source");
 const project=check(await db.from("studio_projects").select("settings").eq("id",proof.project_id).eq("user_id",owner).single(),"project");
 if(project.settings?.fixture!=="magi2-isolated-edit-source-v1")throw Error("project");
 const rows=check(await db.from("studio_video_edit_reservations").select("id,user_id,state"),"reservations");
 if(rows.length>1||rows.some(r=>r.id!==rid||r.user_id!==owner))throw Error("unexpected_job");
 if(rows[0]?.state==="settled"){console.log("ISOLATED_ENHANCE already_settled");return;}
 const attempts=check(await db.from("studio_video_edit_attempts").select("reservation_id,state,provider_task_id"),"attempts");
 if(attempts.some(a=>a.reservation_id!==rid)||attempts.length>1)throw Error("unexpected_attempt");
 const runEnv={...env,SUPABASE_URL:origin,SUPABASE_SERVICE_ROLE_KEY:env.MODEL_MEDIA_TEST_SERVICE_KEY,STUDIO_VIDEO_EDIT_ISOLATED_RUN_ONCE:"1",STUDIO_VIDEO_EDIT_ISOLATED_MEDIA:"1",STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED:"1",STUDIO_VIDEO_EDIT_BILLING_TEST_ENABLED:"1",STUDIO_VIDEO_EDIT_FIXTURE_OWNER_ID:owner,STUDIO_VIDEO_EDIT_RESERVATION_ID:rid};
 const run=mode=>{
  const p=spawnSync(process.execPath,["scripts/studio-video-edit-run-once.mjs",mode],{env:runEnv,encoding:"utf8",timeout:180000,maxBuffer:1000000});
  const lines=(p.stdout||"").trim().split("\n");let v;try{v=JSON.parse(lines.at(-1));}catch{}
  if(p.status!==0||!v||typeof v.state!=="string"){console.error("ISOLATED_ENHANCE "+mode+" "+((p.stderr||"").match(/Isolated edit worker: ([A-Za-z_]+(?:_HTTP_[0-9]{3})?)/)?.[1]||"REVIEW_REQUIRED"));throw Error("worker_review");}
  return v;
 };
 if(!rows.length||!attempts.length)throw Error("original_task_required");
 if(!rows.length){
  if(attempts.length)throw Error("attempt_exists");
  const {preflightFalVideoEdit}=load("src/lib/studio-video-edit-fal-preflight.ts");
  const p=await preflightFalVideoEdit(env.FAL_KEY,env.FAL_BILLING_KEY,fetch,{...runEnv,STUDIO_FAL_READ_PREFLIGHT_ENABLED:"1"});
  const rate=p.prices.find(x=>x.endpoint_id==="fal-ai/bytedance-upscaler/upscale/video");
  if(!p.billingRead||rate?.unit_price!==0.0072||rate.unit!=="seconds")throw Error("pricing_review");
  console.log("ISOLATED_ENHANCE "+JSON.stringify({state:"keys_verified",maxMicroUSD:cost,paidRequests:0}));
  const w=check(await db.from("credit_balances").select("balance,reserved,bonus_credits,rolled_over_credits,current_subscription_credits,topup_credits").eq("user_id",owner).single(),"wallet");
  if(w.reserved!==0||w.rolled_over_credits!==0||w.current_subscription_credits!==0||w.topup_credits!==0||![0,credits].includes(w.balance)||w.bonus_credits!==w.balance)throw Error("wallet");
  const ts=check(await db.from("studio_video_edit_tariffs").select("id,version"),"tariffs");
  if(ts.some(t=>t.id!==tid||t.version!==tag)||ts.length>1)throw Error("tariffs");
  const tariff={version:tag,operation:"enhance",model:"fal-ai/bytedance-upscaler/upscale/video",target:"1080p",microUsdPerSecond:7200,creditsPerSecond:10,minBillableSeconds:1,maxSeconds:5,enabled:true};
  if(!ts.length)check(await db.from("studio_video_edit_tariffs").insert({id:tid,version:tag,operation:"enhance",model:tariff.model,target:"1080p",micro_usd_per_second:7200,credits_per_second:10,min_billable_seconds:1,max_seconds:5,enabled:true,evidence:"isolated test only: verified list price 30fps standard"}).select("id").single(),"tariff");
  if(w.balance===0)check(await db.from("credit_balances").update({balance:credits,bonus_credits:credits}).eq("user_id",owner).eq("balance",0).eq("reserved",0).select("user_id").single(),"seed");
  const q=quoteVerifiedVideoEdit({projectId:proof.project_id,assetId:proof.asset_id,operation:"enhance",target:"1080p"},{owner,projectId:proof.project_id,assetId:proof.asset_id,sha256:proof.sha256,kind:"video",mime:"video/mp4",durationMs:proof.duration_ms,width:proof.width,height:proof.height,bytes:proof.bytes,verification:"worker_verified",proofVersion:1},owner,credits,tariff);
  if(!q.quoteAvailable||q.estimatedCostMicroUSD!==cost||q.packageCredits!==credits)throw Error("quote");
  const r=check(await db.rpc("studio_video_edit_test_reserve",{p_user:owner,p_id:rid,p_project:proof.project_id,p_asset:proof.asset_id,p_sha:proof.sha256,p_hash:q.planHash,p_tariff:tid,p_version:tag,p_operation:"enhance",p_target:"1080p",p_credits:credits,p_cost:cost}),"reserve");
  if(r.state!=="reserved")throw Error("reserve");
 }
 if(!attempts.length){
  const r=check(await db.from("studio_video_edit_reservations").select("quote_hash,state,estimated_micro_usd,tariff_id,operation,target,source_sha256,asset_id,project_id").eq("id",rid).eq("user_id",owner).single(),"reservation");
  if(r.state!=="reserved"||Number(r.estimated_micro_usd)!==cost||r.tariff_id!==tid||r.operation!=="enhance"||r.target!=="1080p"||r.source_sha256!==proof.sha256||r.asset_id!==proof.asset_id||r.project_id!==proof.project_id)throw Error("reservation");
  const prepared=run("prepare");if(prepared.state!=="prepared"||!/^[a-f0-9]{64}$/.test(prepared.requestHash))throw Error("prepare");
  // Durable exact hash approval, no renewal of an existing release. Claims stay single-use.
  const release=await db.from("studio_video_edit_releases").select("request_hash,max_micro_usd,expires_at").eq("reservation_id",rid).maybeSingle();if(release.error)throw Error("release");
  if(release.data){if(release.data.request_hash!==prepared.requestHash||Number(release.data.max_micro_usd)!==cost||Date.parse(release.data.expires_at)<=Date.now())throw Error("release_review");}
  else check(await db.from("studio_video_edit_releases").insert({reservation_id:rid,request_hash:prepared.requestHash,max_micro_usd:cost,expires_at:new Date(Date.now()+10*60000).toISOString(),evidence:"one isolated Enhance 1080p 30fps standard"}).select("reservation_id").single(),"release");
  const sent=run("submit");console.log("ISOLATED_ENHANCE "+JSON.stringify({state:sent.state,maxMicroUSD:cost}));if(sent.state!=="submitted")throw Error("submission_review");
 }else if(!attempts[0].provider_task_id||!["submitted","processing","completed_review","failed_review"].includes(attempts[0].state))throw Error("original_task_review");
 for(let i=0;i<24;i++){
  const polled=run("poll");console.log("ISOLATED_ENHANCE "+JSON.stringify({state:polled.state}));
  if(["settled","cancelled","refunded","reconcile_required"].includes(polled.state))return;
  if(!["processing","billing_pending"].includes(polled.state))throw Error("poll_review");
  await new Promise(r=>setTimeout(r,15000));
 }
}
main().catch(e=>{console.error("ISOLATED_ENHANCE "+(/^[a-z_]+$/.test(e.message)?e.message:"review_required"));process.exitCode=1});
