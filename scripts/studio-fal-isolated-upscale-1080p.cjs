// Single bounded 720p-to-1080p upscale pilot using a verified Fal CDN copy. Never accepts customer media.
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {quoteVerifiedVideoEdit}=load("src/lib/studio-video-edit-quote.ts");
const {preflightFalVideoEdit}=load("src/lib/studio-video-edit-fal-preflight.ts");
const {createHash}=require("node:crypto"),{spawnSync}=require("node:child_process");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",env=process.env;
const prior="7e89fa4c-2017-4d03-a71a-3a00a6260021",first="7e89fa4c-2017-4d03-a71a-3a00a6260011",rid="7e89fa4c-2017-4d03-a71a-3a00a6260032",tid="7e89fa4c-2017-4d03-a71a-3a00a6260033",tag="isolated-upscale-720p-to-1080p-v1",cost=36000,credits=50;
const sha=b=>createHash("sha256").update(b).digest("hex"),check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data};
function url(raw,upload=false){const u=new URL(raw);if(u.protocol!=="https:"||u.port||u.username||u.password||u.hash||!["fal.media","v3.fal.media","v3b.fal.media"].includes(u.hostname)||(!upload&&(!u.pathname.startsWith("/files/")||u.search)))throw Error("CDN_HOST_REVIEW");return u;}
async function bounded(r,max){if(!r.ok||!r.body)throw Error("TRANSFER_HTTP_"+r.status);const rd=r.body.getReader(),parts=[];let n=0;try{for(;;){const p=await rd.read();if(p.done)break;n+=p.value.length;if(n>max)throw Error("SIZE_LIMIT");parts.push(p.value)}}finally{await rd.cancel().catch(()=>{});}return Buffer.concat(parts);}
async function main(){
 const e=isolatedCustomerVideoEnvironment();
 if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="one-720p-to-1080p"||!env.FAL_KEY||!env.FAL_BILLING_KEY)throw Error("GUARD");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);if(slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const s=slots[0],owner=s.user_id,u=check(await db.auth.admin.getUserById(owner),"IDENTITY").user;
 if(u?.email!=="magi2-customer-acceptance-1@example.com"||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1||!u.email_confirmed_at)throw Error("IDENTITY");
 const policy=check(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"POLICY");if(policy.enabled)throw Error("POLICY");
 const rows=check(await db.from("studio_video_edit_reservations").select("id,user_id,state,operation,target,estimated_micro_usd"),"ROWS");
 if(rows.some(r=>![first,prior,rid].includes(r.id)||r.user_id!==owner)||rows.find(r=>r.id===first)?.state!=="refunded"||rows.find(r=>r.id===prior)?.state!=="refunded")throw Error("PRIOR_REFUND");
 const old=check(await db.from("studio_video_edit_cost_receipts").select("actual_micro_usd,outcome").eq("reservation_id",prior).single(),"PRIOR_RECEIPT");
 if(old.actual_micro_usd!==0||old.outcome!=="confirmed_failure")throw Error("PRIOR_RECEIPT");
 const a=check(await db.from("studio_video_live_artifacts").select("sha256,byte_length").eq("reservation_id",s.reservation_id).eq("user_id",owner).single(),"ARTIFACT");
 const proof=check(await db.from("studio_video_edit_proofs").select("*").eq("user_id",owner).eq("asset_id","7e89fa4c-2017-4d03-a71a-3a00a6260031").single(),"SOURCE");
 if(proof.bytes!==454944||proof.duration_ms!==4234||proof.width!==1280||proof.height!==720)throw Error("SOURCE");
 const asset=check(await db.from("studio_assets").select("metadata").eq("id",proof.asset_id).eq("user_id",owner).eq("project_id",proof.project_id).single(),"ASSET");
 if(asset.metadata?.fixture!=="isolated-upscale-720p-v1"||asset.metadata.originalSha256!==a.sha256)throw Error("DERIVATION");
 const project=check(await db.from("studio_projects").select("settings").eq("id",proof.project_id).eq("user_id",owner).single(),"PROJECT");if(project.settings?.fixture!=="magi2-isolated-edit-source-v1")throw Error("PROJECT");
 const runEnv={...env,SUPABASE_URL:origin,SUPABASE_SERVICE_ROLE_KEY:env.MODEL_MEDIA_TEST_SERVICE_KEY,STUDIO_VIDEO_EDIT_ISOLATED_RUN_ONCE:"1",STUDIO_VIDEO_EDIT_ISOLATED_MEDIA:"1",STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED:"1",STUDIO_VIDEO_EDIT_BILLING_TEST_ENABLED:"1",STUDIO_VIDEO_EDIT_FIXTURE_OWNER_ID:owner,STUDIO_VIDEO_EDIT_RESERVATION_ID:rid};
 const run=mode=>{const p=spawnSync(process.execPath,["scripts/studio-video-edit-run-once.mjs",mode],{env:runEnv,encoding:"utf8",timeout:180000,maxBuffer:1000000});let v;try{v=JSON.parse((p.stdout||"").trim().split("\n").at(-1))}catch{}if(p.status!==0||!v?.state){console.error("UPSCALE_1080P_POLL "+((p.stderr||"").match(/Isolated edit worker: ([A-Za-z_0-9]+)/)?.[1]||"REVIEW_REQUIRED"));throw Error("POLL_REVIEW");}return v;};
 const existing=rows.find(r=>r.id===rid);
 if(existing&&["settled","refunded"].includes(existing.state)){console.log("UPSCALE_1080P "+JSON.stringify({state:existing.state,noNewDispatch:true}));return;}
 const at=await db.from("studio_video_edit_attempts").select("state,provider_task_id").eq("reservation_id",rid).maybeSingle();if(at.error)throw Error("ATTEMPT");
 if(!at.data){
  const price=await preflightFalVideoEdit(env.FAL_KEY,env.FAL_BILLING_KEY,fetch,{...runEnv,STUDIO_FAL_READ_PREFLIGHT_ENABLED:"1"});
  const rate=price.prices.find(x=>x.endpoint_id==="fal-ai/bytedance-upscaler/upscale/video");if(!price.billingRead||rate?.unit_price!==0.0072||rate.unit!=="seconds")throw Error("PRICE");
  const w=check(await db.from("credit_balances").select("balance,reserved,bonus_credits,rolled_over_credits,current_subscription_credits,topup_credits").eq("user_id",owner).single(),"WALLET");
  if(w.balance!==credits||w.bonus_credits!==credits||w.reserved!==(existing?credits:0)||w.rolled_over_credits!==0||w.current_subscription_credits!==0||w.topup_credits!==0)throw Error("WALLET");
  const tariffs=check(await db.from("studio_video_edit_tariffs").select("id,enabled,version"),"TARIFFS");
  if(tariffs.some(t=>![tid,"7e89fa4c-2017-4d03-a71a-3a00a6260012","7e89fa4c-2017-4d03-a71a-3a00a6260022"].includes(t.id)||t.id!==tid&&t.enabled))throw Error("TARIFFS");
  const tariff={version:tag,operation:"upscale",model:"fal-ai/bytedance-upscaler/upscale/video",target:"1080p",microUsdPerSecond:7200,creditsPerSecond:10,minBillableSeconds:1,maxSeconds:5,enabled:true};
  if(!tariffs.some(t=>t.id===tid))check(await db.from("studio_video_edit_tariffs").insert({id:tid,version:tag,operation:"upscale",model:tariff.model,target:"1080p",micro_usd_per_second:7200,credits_per_second:10,min_billable_seconds:1,max_seconds:5,enabled:true,evidence:"isolated verified standard 30fps list price; one CDN transfer test"}).select("id").single(),"TARIFF");
  const q=quoteVerifiedVideoEdit({projectId:proof.project_id,assetId:proof.asset_id,operation:"upscale",target:"1080p"},{owner,projectId:proof.project_id,assetId:proof.asset_id,sha256:proof.sha256,kind:"video",mime:"video/mp4",durationMs:proof.duration_ms,width:proof.width,height:proof.height,bytes:proof.bytes,verification:"worker_verified",proofVersion:1},owner,credits,tariff);
  if(!q.quoteAvailable||q.estimatedCostMicroUSD!==cost||q.packageCredits!==credits)throw Error("QUOTE");
  const r=check(await db.rpc("studio_video_edit_test_reserve",{p_user:owner,p_id:rid,p_project:proof.project_id,p_asset:proof.asset_id,p_sha:proof.sha256,p_hash:q.planHash,p_tariff:tid,p_version:tag,p_operation:"upscale",p_target:"1080p",p_credits:credits,p_cost:cost}),"RESERVE");if(r.state!=="reserved")throw Error("RESERVE");
  // Preserve the private immutable source for output QC. Only the tagged test asset may leave Supabase.
  process.env.SUPABASE_URL=origin;process.env.STUDIO_VIDEO_EDIT_ISOLATED_MEDIA="1";
  const {stageVideoEditSource}=await import("./studio-video-edit-media-worker.mjs");
  const staged=await stageVideoEditSource(db,owner,rid);if(staged.sourceSha!==proof.sha256)throw Error("SOURCE_PROOF");
  const bytes=await bounded(await fetch(staged.sourceUrl,{redirect:"error",signal:AbortSignal.timeout(20000)}),2000000);if(bytes.length!==proof.bytes||sha(bytes)!==proof.sha256)throw Error("SOURCE_HASH");
  const released=await db.from("studio_video_edit_releases").select("reservation_id").eq("reservation_id",rid).maybeSingle();if(released.error||released.data)throw Error("RELEASE_EXISTS_NO_RENEWAL");
  const lifecycle=JSON.stringify({expiration_duration_seconds:3600});
  const init=JSON.parse((await bounded(await fetch("https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+env.FAL_KEY,"Content-Type":"application/json","X-Fal-Object-Lifecycle":lifecycle},body:JSON.stringify({file_name:"crelavo-test-source.mp4",content_type:"video/mp4"})}),65536)).toString("utf8"));
  const put=url(init.upload_url,true),file=url(init.file_url);
  const uploaded=await fetch(put,{method:"PUT",redirect:"error",signal:AbortSignal.timeout(60000),headers:{"Content-Type":"video/mp4"},body:bytes});if(!uploaded.ok)throw Error("UPLOAD_HTTP_"+uploaded.status);await uploaded.body?.cancel();
  const downloaded=await fetch(file,{redirect:"error",signal:AbortSignal.timeout(20000)}),mime=downloaded.headers.get("content-type")?.split(";")[0],copy=await bounded(downloaded,2000000);
  if(copy.length!==proof.bytes||sha(copy)!==proof.sha256||mime!=="video/mp4")throw Error("CDN_READBACK");
  const payload={video_url:file.href,target_resolution:"1080p",target_fps:30,enhancement_preset:"general",enhancement_tier:"standard",fidelity:"high",bit_depth:8};
  const hash=sha(JSON.stringify({version:tag,owner,reservation:rid,quote:q.planHash,sourceSha:proof.sha256,payload}));
  check(await db.from("studio_video_edit_releases").insert({reservation_id:rid,request_hash:hash,max_micro_usd:cost,expires_at:new Date(Date.now()+10*60000).toISOString(),evidence:"exact CDN payload hash; byte-identical tagged source"}).select("reservation_id").single(),"RELEASE");
  if(check(await db.rpc("studio_video_edit_test_claim",{p_user:owner,p_id:rid,p_hash:hash,p_source_sha:proof.sha256}),"CLAIM")!==true)throw Error("CLAIM");
  let task=null;
  try{const res=await fetch("https://queue.fal.run/fal-ai/bytedance-upscaler/upscale/video",{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+env.FAL_KEY,"Content-Type":"application/json","X-Fal-Object-Lifecycle":lifecycle},body:JSON.stringify(payload)});const body=JSON.parse((await bounded(res,262144)).toString("utf8"));if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.request_id))task=body.request_id;}catch{}
  if(check(await db.rpc("studio_video_edit_test_observe",{p_user:owner,p_id:rid,p_hash:hash,p_state:task?"submitted":"submission_unknown",p_task:task}),"OBSERVE")!==true)throw Error("OBSERVE");
  console.log("UPSCALE_1080P "+JSON.stringify({state:task?"submitted":"submission_unknown",sourceHashVerified:true,maximumEstimatedMicroUSD:cost}));if(!task)throw Error("NO_RESUBMIT");
 }else if(!at.data.provider_task_id||!["submitted","processing","completed_review","failed_review"].includes(at.data.state))throw Error("ORIGINAL_TASK_ONLY");
 for(let i=0;i<24;i++){
  const p=run("poll");console.log("UPSCALE_1080P "+JSON.stringify({state:p.state}));
  if(["settled","refunded","reconcile_required"].includes(p.state)){check(await db.from("studio_video_edit_tariffs").update({enabled:false}).eq("id",tid).select("enabled").single(),"DISABLE");return;}
  if(!["processing","billing_pending"].includes(p.state))throw Error("POLL_REVIEW");await new Promise(r=>setTimeout(r,15000));
 }
 console.log("UPSCALE_1080P "+JSON.stringify({state:"bounded_poll_ended",noResubmit:true}));
}
main().catch(e=>{console.error("UPSCALE_1080P "+(/^[A-Z_]+(?:_HTTP_[0-9]{3})?$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1});
