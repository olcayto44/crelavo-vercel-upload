// Read-only existing task diagnostics. No inference POST, no wallet changes.
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {readVideoEditBillingReceipt}=load("src/lib/studio-video-edit-fal-billing.ts");
const {signVerifiedStudioVideo}=load("src/lib/studio-agent/video-live-delivery.ts");
const {sceneProbeFilter,parseClipProbe,planClipWindows,clippingVideoArgs}=load("src/lib/studio-clipping-scene-plan.ts");
const {mkdtemp,writeFile,readFile,rm}=require("node:fs/promises"),{join}=require("node:path"),{tmpdir}=require("node:os"),{promisify}=require("node:util"),exec=promisify(require("node:child_process").execFile),assert=require("node:assert/strict");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",rid="7e89fa4c-2017-4d03-a71a-3a00a6260011",env=process.env;
const check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data;};
const safe=v=>typeof v==="string"&&/^[a-zA-Z0-9_.-]{1,80}$/.test(v)?v:null;
async function read(u,key){const r=await fetch(u,{method:"GET",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}});const rd=r.body?.getReader();let n=0;const a=[];if(rd)try{for(;;){const p=await rd.read();if(p.done)break;n+=p.value.length;if(n>262144)throw Error("RESPONSE_LIMIT");a.push(p.value)}}finally{await rd.cancel().catch(()=>{});}
 let json=null;try{json=JSON.parse(Buffer.concat(a).toString("utf8"))}catch{}return {http:r.status,json};}
async function main(){
 const e=isolatedCustomerVideoEnvironment();
 if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="refund-confirmed-zero"||!env.FAL_KEY||!env.FAL_BILLING_KEY)throw Error("GUARD");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);if(slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const s=slots[0],owner=s.user_id,u=check(await db.auth.admin.getUserById(owner),"IDENTITY").user;if(u?.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1||!u.email_confirmed_at)throw Error("IDENTITY");
 const r=check(await db.from("studio_video_edit_reservations").select("state,operation,target").eq("id",rid).eq("user_id",owner).single(),"RESERVATION");if(r.operation!=="enhance"||r.target!=="1080p")throw Error("SCOPE");
 const a=check(await db.from("studio_video_edit_attempts").select("provider_task_id,created_at,request_hash,state").eq("reservation_id",rid).single(),"ATTEMPT");
 const task=a.provider_task_id;if(!/^[a-f0-9-]{36}$/i.test(task))throw Error("TASK");
 const url="https://queue.fal.run/fal-ai/bytedance-upscaler/requests/"+task;
 const st=await read(url+"/status",env.FAL_KEY),rs=await read(url,env.FAL_KEY);
 // Only fixed structured codes and classifications; never log messages, URLs, payload, request IDs or input.
 const details=Array.isArray(rs.json?.detail)?rs.json.detail.slice(0,10).map(d=>({type:safe(d.type),loc:Array.isArray(d.loc)?d.loc.filter(x=>["body","video_url","target_resolution","target_fps","enhancement_tier","enhancement_preset","fidelity","bit_depth","scale_ratio"].includes(x)):[]})):[];
 const errText=[st.json?.error,typeof rs.json?.detail==="string"?rs.json.detail:null,...(Array.isArray(rs.json?.detail)?rs.json.detail.map(d=>d.msg):[])].filter(x=>typeof x==="string").join(" ").toLowerCase();
 console.log("ENHANCE_DIAGNOSTIC "+JSON.stringify({statusHttp:st.http,status:safe(st.json?.status),statusErrorType:safe(st.json?.error_type),resultHttp:rs.http,resultType:safe(rs.json?.type??rs.json?.error_type),details,classification:{sourceDownload:/download|fetch|403|url.*invalid|access.*denied/.test(errText),validation:/validat|enum|field|input|literal/.test(errText),timeout:/timeout|timed out/.test(errText),expired:/expired|not found/.test(errText),providerFailure:/internal|server|failed|error/.test(errText)},hasVideo:!!rs.json?.video?.url,paidRequests:0}));
 const b=await readVideoEditBillingReceipt(task,a.created_at,env.FAL_BILLING_KEY,fetch,{...env,SUPABASE_URL:origin,STUDIO_VIDEO_EDIT_BILLING_TEST_ENABLED:"1"});
 if(st.http!==200||st.json?.status!=="COMPLETED"||st.json?.request_id!==task||rs.http!==422||!details.some(d=>d.type==="value_error"&&d.loc.includes("video_url"))||rs.json?.video||b.state!=="receipt"||b.actualMicroUSD!==0||b.quantity!==0||b.unit!=="seconds"||b.taskId!==task)throw Error("REFUND_EVIDENCE_REVIEW");
 const artifact=await db.from("studio_video_edit_artifacts").select("reservation_id").eq("reservation_id",rid).maybeSingle();if(artifact.error||artifact.data)throw Error("ARTIFACT_REVIEW");
 if(r.state==="reserved"){
  if(!["processing","submitted","failed_review"].includes(a.state))throw Error("ATTEMPT_STATE_REVIEW");
  if(check(await db.rpc("studio_video_edit_test_observe",{p_user:owner,p_id:rid,p_hash:a.request_hash,p_state:"failed_review",p_task:task}),"OBSERVE")!==true)throw Error("OBSERVE");
  const row={reservation_id:rid,task_id:task,actual_micro_usd:0,evidence:b.evidence,outcome:"confirmed_failure"};
  const inserted=await db.from("studio_video_edit_cost_receipts").insert(row).select("reservation_id").single();
  if(inserted.error){const existing=check(await db.from("studio_video_edit_cost_receipts").select("reservation_id,task_id,actual_micro_usd,evidence,outcome").eq("reservation_id",rid).single(),"RECEIPT");if(Object.entries(row).some(([k,v])=>String(existing[k])!==String(v)))throw Error("RECEIPT_CONFLICT");}
 }else if(r.state!=="refunded")throw Error("RESERVATION_REVIEW");
 const result=check(await db.rpc("studio_video_edit_test_finish",{p_user:owner,p_id:rid,p_task:task}),"FINISH");
 const repeated=check(await db.rpc("studio_video_edit_test_finish",{p_user:owner,p_id:rid,p_task:task}),"FINISH_REPEAT");
 const wallet=check(await db.from("credit_balances").select("balance,reserved").eq("user_id",owner).single(),"WALLET");
 if(result.state!=="refunded"||repeated.state!=="refunded"||repeated.idempotent!==true||wallet.balance!==50||wallet.reserved!==0)throw Error("REFUND_REVIEW");
 const tariff=check(await db.from("studio_video_edit_tariffs").update({enabled:false}).eq("id","7e89fa4c-2017-4d03-a71a-3a00a6260012").select("enabled").single(),"TARIFF");if(tariff.enabled!==false)throw Error("TARIFF");
 console.log("ENHANCE_REFUND "+JSON.stringify({state:"refunded",credits:50,duplicateRefundDenied:true,actualMicroUSD:0,paidRequests:0,tariffDisabled:true}));
 // Separate local scene-based clipping: same isolated source only, no third-party processing.
 const signed=await signVerifiedStudioVideo(db,owner,s.reservation_id,"magi2-customer-v1","download",origin);
 const response=await fetch(signed.url,{redirect:"error",signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error("SOURCE_READ");
 const bytes=Buffer.from(await response.arrayBuffer()),{verifyVideoEditSource}=await import("./studio-video-edit-source-proof.mjs");const proof=await verifyVideoEditSource(bytes,{requireAudio:true});
 if(proof.bytes!==1859199||proof.duration_ms!==4240)throw Error("SOURCE_SCOPE");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-scene-fixture-"));
 try{
  const src=join(dir,"src.mp4"),long=join(dir,"long.mp4");await writeFile(src,bytes,{mode:0o600});
  // Sequential bounded decode: avoid buffering four full-resolution branches simultaneously.
  const segments=[];
  for(let i=0;i<4;i++){
   const segment=join(dir,"segment-"+i+".mp4");
   await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-i",src,"-vf","scale=640:360"+(i%2?",negate":""),"-c:v","libx264","-threads","1","-preset","ultrafast","-pix_fmt","yuv420p","-c:a","aac",segment],{timeout:60000,maxBuffer:1000000});
   segments.push("file 'segment-"+i+".mp4'");
  }
  const concat=join(dir,"list.txt");await writeFile(concat,segments.join("\n")+"\n",{mode:0o600});
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-f","concat","-safe","1","-i",concat,"-c","copy",long],{timeout:30000,maxBuffer:1000000});
  const analysis=await exec("ffmpeg",["-hide_banner","-nostdin","-i",long,"-vf",sceneProbeFilter,"-an","-f","null","-"],{timeout:90000,maxBuffer:2000000});
  const probe=parseClipProbe(analysis.stderr),plan=planClipWindows(probe.duration,3,15,probe.candidates);assert(probe.duration>16&&probe.candidates.length>=2);assert(plan.length>=2);
  let count=0;
  for(const w of plan){
   const out=join(dir,"clip-"+count+".mp4");
   await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-ss",String(w.start),"-i",long,"-t",String(w.duration),...clippingVideoArgs(true),"-c:v","libx264","-threads","1","-preset","veryfast","-pix_fmt","yuv420p","-c:a","aac",out],{timeout:90000,maxBuffer:1000000});
   const p=await verifyVideoEditSource(await readFile(out),{requireAudio:true});assert.equal(p.width,720);assert.equal(p.height,1280);assert(Math.abs(p.duration_ms-w.duration*1000)<500);count++;
  }
  console.log("LONG_CLIP_ACCEPTANCE "+JSON.stringify({fixtureDuration:probe.duration,detectedCuts:probe.candidates.length,clips:count,sceneSelected:plan.filter(w=>w.selection==="scene_change").length,vertical:true,audio:true,semanticAI:false,paidRequests:0}));
 }finally{await rm(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error("EDIT_DIAGNOSTIC "+(safe(e.message)||"REVIEW_REQUIRED"));process.exitCode=1});
