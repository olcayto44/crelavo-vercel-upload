// One isolated Topaz 1x Enhance fixture, durable claim before exactly one inference POST.
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {signVerifiedStudioVideo}=load("src/lib/studio-agent/video-live-delivery.ts");
const {createHash}=require("node:crypto");
const env=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",model="topaz/upscale/video/precision",id="topaz-enhance-fixture-1",table="studio_video_topaz_pilot",limit=200000;
const sha=b=>createHash("sha256").update(b).digest("hex"),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data};
const log=(phase,data={})=>console.log("TOPAZ_ENHANCE "+JSON.stringify({phase,...data}));
async function bytes(r,max){if(!r.ok||!r.body)throw Error("HTTP_"+r.status);let n=0;const chunks=[],reader=r.body.getReader();try{for(;;){const p=await reader.read();if(p.done)break;n+=p.value.length;if(n>max)throw Error("BODY_LIMIT");chunks.push(p.value)}}finally{await reader.cancel().catch(()=>{})}return Buffer.concat(chunks);}
const options=key=>({method:"GET",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}});
async function json(url,key){return JSON.parse((await bytes(await fetch(url,options(key)),262144)).toString("utf8"));}
function cdn(raw,upload=false,output=false){const u=new URL(raw),fal=["fal.media","v3.fal.media","v3b.fal.media"].includes(u.hostname),bria=output&&u.hostname==="bria-datasets.s3.us-east-1.amazonaws.com";if(u.protocol!=="https:"||u.username||u.password||u.hash||u.port||(!fal&&!bria)||(!upload&&fal&&!u.pathname.startsWith("/files/"))||(!upload&&!output&&u.search))throw Error("CDN_REVIEW");return u;}
async function billing(task,created){const url=new URL("https://api.fal.ai/v1/models/billing-events"),start=Date.parse(created);if(!Number.isFinite(start)||start>Date.now()||Date.now()-start>7*86400000)throw Error("BILLING_WINDOW");
 for(const [k,v] of Object.entries({request_id:task,endpoint_id:model,start:new Date(start-300000).toISOString(),end:new Date().toISOString(),limit:"100"}))url.searchParams.set(k,v);
 const d=await json(url,env.FAL_BILLING_KEY);if(d.has_more!==false||d.next_cursor!==null||!Array.isArray(d.billing_events)||d.billing_events.length>1)throw Error("BILLING_REVIEW");if(!d.billing_events.length)return null;
 const r=d.billing_events[0],at=Date.parse(r.timestamp);
 if(r.request_id!==task||r.endpoint_id!==model||!Number.isFinite(at)||at<start-300000||at>Date.now()+60000||!Number.isSafeInteger(r.cost_estimate_nano_usd)||r.cost_estimate_nano_usd<0||typeof r.cost_total!=="number"||Math.abs(r.cost_total*1e9-r.cost_estimate_nano_usd)>1||r.unit!=="units"||!Number.isFinite(r.quantity)||r.quantity<0)throw Error("BILLING_REVIEW");
 return {actualMicroUSD:Math.ceil(r.cost_estimate_nano_usd/1000),unit:r.unit,quantity:r.quantity,evidence:"fal-billing-event:"+sha(JSON.stringify(r))};
}
async function main(){
 const e=isolatedCustomerVideoEnvironment();if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="topaz-one-fixture"||!env.FAL_KEY||!env.FAL_BILLING_KEY)throw Error("GUARD");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);if(slots.length!==2||slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const s=slots[0],owner=s.user_id,u=check(await db.auth.admin.getUserById(owner),"IDENTITY").user;
 if(u?.email!=="magi2-customer-acceptance-1@example.com"||!u.email_confirmed_at||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1)throw Error("IDENTITY");
 const policy=check(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"POLICY");if(policy.enabled)throw Error("POLICY");
 const tariffs=check(await db.from("studio_video_edit_tariffs").select("enabled"),"TARIFFS");if(tariffs.some(t=>t.enabled))throw Error("TARIFFS");
 const a=check(await db.from("studio_video_live_artifacts").select("sha256,byte_length").eq("reservation_id",s.reservation_id).eq("user_id",owner).single(),"ARTIFACT");
 const p=check(await db.from("studio_video_edit_proofs").select("*").eq("user_id",owner).eq("sha256",a.sha256).single(),"PROOF");if(p.width!==1920||p.height!==1080||p.bytes!==1859199||p.duration_ms!==4240||a.byte_length!==p.bytes)throw Error("SOURCE");
 const project=check(await db.from("studio_projects").select("settings").eq("id",p.project_id).eq("user_id",owner).single(),"PROJECT");if(project.settings?.fixture!=="magi2-isolated-edit-source-v1")throw Error("PROJECT");
 const before=await db.from(table).select("*").eq("id",id).maybeSingle();if(before.error)throw Error("LEDGER");let row=before.data;
 const update=async(fields)=>check(await db.from(table).update({...fields,updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",owner).select("*").single(),"LEDGER_UPDATE");
 if(row&&(row.user_id!==owner||row.asset_id!==p.asset_id||row.source_sha256!==p.sha256||row.model!==model||row.estimated_micro_usd!==limit))throw Error("LEDGER_SCOPE");
 if(row?.state==="verified_technical"){log("already_verified",{paidRequests:0});return;}
 if(!row){
  const priceUrl=new URL("https://api.fal.ai/v1/models/pricing");priceUrl.searchParams.set("endpoint_id",model);
  const price=await json(priceUrl,env.FAL_KEY);const rate=price.prices?.[0];if(price.prices?.length!==1||rate?.endpoint_id!==model||rate.currency!=="USD"||rate.unit!=="units"||rate.unit_price!==.01||price.has_more!==false||price.next_cursor!==null)throw Error("PRICE");
  const signed=await signVerifiedStudioVideo(db,owner,s.reservation_id,"magi2-customer-v1","download",origin),original=await bytes(await fetch(signed.url,{redirect:"error",signal:AbortSignal.timeout(20000)}),2000000);
  if(original.length!==p.bytes||sha(original)!==p.sha256)throw Error("SOURCE_HASH");
  const lifecycle=JSON.stringify({expiration_duration_seconds:3600}),init=JSON.parse((await bytes(await fetch("https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+env.FAL_KEY,"Content-Type":"application/json","X-Fal-Object-Lifecycle":lifecycle},body:JSON.stringify({file_name:"crelavo-enhance-fixture.mp4",content_type:"video/mp4"})}),65536)).toString("utf8"));
  const upload=cdn(init.upload_url,true),file=cdn(init.file_url);
  const put=await fetch(upload,{method:"PUT",redirect:"error",signal:AbortSignal.timeout(60000),headers:{"Content-Type":"video/mp4"},body:original});if(!put.ok)throw Error("UPLOAD_HTTP_"+put.status);await put.body?.cancel();
  const downloaded=await fetch(file,{redirect:"error",signal:AbortSignal.timeout(20000)}),mime=downloaded.headers.get("content-type")?.split(";")[0],copy=await bytes(downloaded,2000000);if(mime!=="video/mp4"||copy.length!==p.bytes||sha(copy)!==p.sha256)throw Error("TRANSFER");
  const payload={video_url:file.href,model:"Artemis Medium Quality",upscale_factor:1,target_fps:25,H264_output:true,enable_safety_checker:true};
  const hash=sha(JSON.stringify({id,owner,asset:p.asset_id,source:p.sha256,model,payload,limit}));
  row=check(await db.from(table).insert({id,user_id:owner,asset_id:p.asset_id,source_sha256:p.sha256,request_hash:hash,model,estimated_micro_usd:limit}).select("*").single(),"CLAIM");
  let task=null;
  try{const sent=await fetch("https://queue.fal.run/"+model,{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+env.FAL_KEY,"Content-Type":"application/json","X-Fal-Object-Lifecycle":lifecycle},body:JSON.stringify(payload)});const body=JSON.parse((await bytes(sent,262144)).toString("utf8"));if(uuid.test(body.request_id||""))task=body.request_id;}catch{}
  row=await update({task_id:task,state:task?"submitted":"submission_unknown"});log(row.state,{estimatedMicroUSD:limit,sourceHashVerified:true});if(!task)throw Error("NO_RESUBMIT");
 }
 if(!uuid.test(row.task_id||"")||["claimed","submission_unknown"].includes(row.state))throw Error("ORIGINAL_TASK_REQUIRED");
 const task=row.task_id,queue="https://queue.fal.run/topaz/upscale/requests/"+task;
 for(let i=0;i<30;i++){
  const st=await json(queue+"/status",env.FAL_KEY);if(st.request_id!==task||!["IN_QUEUE","IN_PROGRESS","COMPLETED"].includes(st.status))throw Error("STATUS");
  if(st.status!=="COMPLETED"){row=await update({state:"processing"});log("processing");await new Promise(r=>setTimeout(r,12000));continue;}
  const response=await fetch(queue,options(env.FAL_KEY));
  if(!response.ok){await response.body?.cancel();const receipt=await billing(task,row.created_at);await update({state:receipt?"failed_review":"billing_pending",...(receipt?{receipt}:{})});log("result_review",{http:response.status,actualMicroUSD:receipt?.actualMicroUSD??null});return;}
  const result=JSON.parse((await bytes(response,262144)).toString("utf8"));const receipt=await billing(task,row.created_at);
  if(!receipt){row=await update({state:"billing_pending"});log("billing_pending");await new Promise(r=>setTimeout(r,12000));continue;}
  row=await update({receipt,state:"technical_review"});log("cost_verified",{actualMicroUSD:receipt.actualMicroUSD,quantity:receipt.quantity});
  if(receipt.actualMicroUSD<=0||receipt.actualMicroUSD>limit||receipt.quantity>20||result.warning||!result.video?.url)throw Error("RESULT_COST_REVIEW");
  const output=cdn(result.video.url,false,false),media=await fetch(output,{redirect:"error",signal:AbortSignal.timeout(60000)}),type=media.headers.get("content-type")?.split(";")[0];if(!["video/mp4","application/octet-stream"].includes(type))throw Error("OUTPUT_MIME");
  const body=await bytes(media,50000000),{verifyVideoEditSource}=await import("./studio-video-edit-source-proof.mjs"),proof=await verifyVideoEditSource(body,{includeMediaDetails:true,expectedFps:25,requireAudio:true});
  const g={width:proof.width,height:proof.height,durationMs:proof.duration_ms,hasAudio:proof.hasAudio,decoded:true};if(g.width!==p.width||g.height!==p.height||Math.abs(g.durationMs-p.duration_ms)>500||!g.hasAudio||proof.sha256!==sha(body))throw Error("QUALITY_REVIEW");
  const bucket=check(await db.storage.getBucket("studio-video-edit-results"),"BUCKET");if(bucket.public!==false)throw Error("BUCKET");
  const object=owner+"/"+p.project_id+"/topaz-enhance-fixture-1.mp4",store=db.storage.from("studio-video-edit-results");
  await store.upload(object,body,{contentType:"video/mp4",upsert:false,cacheControl:"0"});
  const signed=check(await store.createSignedUrl(object,60),"SIGNED"),url=new URL(signed.signedUrl);if(url.origin!==origin||url.pathname!=="/storage/v1/object/sign/studio-video-edit-results/"+object||!url.searchParams.get("token"))throw Error("DELIVERY_SCOPE");
  const copy=await bytes(await fetch(url,{redirect:"error",signal:AbortSignal.timeout(20000)}),50000000);if(copy.length!==body.length||sha(copy)!==proof.sha256)throw Error("DELIVERY_HASH");
  const outputProof={...proof,objectPath:object,private:true,sha256Verified:true,semanticReviewRequired:true};
  await update({state:"verified_technical",output_proof:outputProof});
  log("verified_technical",{width:g.width,height:g.height,durationMs:g.durationMs,hasAudio:g.hasAudio,bytes:body.length,actualMicroUSD:receipt.actualMicroUSD,private:true,sha256Verified:true,semanticReviewRequired:true,customerCreditCharged:false});return;
 }
 log("bounded_poll_ended",{noResubmit:true});
}
main().catch(e=>{console.error("TOPAZ_ENHANCE "+(/^[A-Z_]+(?:_HTTP_[0-9]{3})?$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1});
