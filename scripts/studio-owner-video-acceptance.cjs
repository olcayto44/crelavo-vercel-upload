// Explicit one-shot owner acceptance. Never run as part of an ordinary build.
// Uses the same reservation, provider worker and settlement as Studio; only the
// interactive browser confirmation is replaced by the project owner's test authorization.
const env=process.env;
if(env.CRELAVO_VIDEO_OWNER_ACCEPTANCE!=="approved-one-magi2-4s")process.exit(0);
const fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),{createHash}=require("node:crypto");
const root=path.resolve(__dirname,".."),cache=new Map(),id="3a9853c9-f12b-4a2b-b648-302852455d06";
function load(file){const absolute=path.resolve(root,file);if(cache.has(absolute))return cache.get(absolute);const exports={};cache.set(absolute,exports);
 const js=ts.transpileModule(fs.readFileSync(absolute,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function("require","exports",js)(name=>name.startsWith("@/")?load("src/"+name.slice(2)+(name.endsWith(".ts")?"":".ts")):name.startsWith(".")?load(path.relative(root,path.resolve(path.dirname(absolute),name+(name.endsWith(".ts")?"":".ts")))):require(name),exports);return exports;}
const check=(v,code)=>{if(!v)throw Error(code)};
const output={scope:"owner_only",provider:"poyo",model:"magi-2",seconds:4,maximumProviderMicroUSD:320000,maximumCustomerCredits:600,customerDispatchEnabled:false};
async function main(){
 check(env.VERCEL_ENV==="production"&&env.VERCEL_GIT_COMMIT_REF==="integration/crelavo-final-20261205","scope_invalid");
 const {liveVideoEnabled,liveVideoOrigin,liveVideoBucket}=load("src/lib/studio-agent/video-live-config.ts");
 check(liveVideoEnabled()&&env.CRELAVO_VIDEO_LIVE_TARIFF_VERSION==="magi2-owner-pilot-v1"&&env.CRELAVO_VIDEO_LIVE_RESULT_HOST==="cdn.doculator.org","configuration_invalid");
 const {supabaseAdmin}=load("src/lib/supabase.ts"),{centralVideoQuote}=load("src/lib/studio-agent/central-video-policy.ts"),{prepareStudioVideoAttempt}=load("src/lib/studio-agent/studio-video-attempt.ts"),{videoLiveTick}=load("src/lib/studio-agent/video-live-worker.ts");
 const ffmpeg=require("ffmpeg-static");check(typeof ffmpeg==="string"&&fs.existsSync(ffmpeg),"ffmpeg_unavailable");
 const db=supabaseAdmin(),owner=env.CRELAVO_VIDEO_LIVE_CANARY_ID;
 const a=await db.auth.admin.getUserById(owner);check(!a.error&&a.data.user?.email_confirmed_at&&env.ADMIN_EMAIL?.trim()&&a.data.user.email?.trim().toLowerCase()===env.ADMIN_EMAIL.trim().toLowerCase(),"owner_unverified");
 const getWallet=async()=>{const w=await db.from("credit_balances").select("balance,reserved").eq("user_id",owner).single();check(!w.error&&w.data&&Number.isSafeInteger(w.data.balance)&&Number.isSafeInteger(w.data.reserved),"wallet_unconfirmed");return w.data};
 const before=await getWallet();
 const rows=await db.from("studio_video_live_reservations").select("id,user_id,state").limit(2);check(!rows.error&&rows.data.length<=1&&(!rows.data.length||(rows.data[0].id===id&&rows.data[0].user_id===owner)),"other_reservation_present");
 const existing=rows.data[0];output.initialState=existing?.state??"none";
 if(!existing){
  check(before.balance-before.reserved>=600,"owner_credit_shortfall");
  const b=await db.storage.getBucket(liveVideoBucket);check(!b.error&&b.data?.public===false&&Number(b.data.file_size_limit)===52428800&&b.data.allowed_mime_types?.join(",")==="video/mp4","storage_preflight");
  const quote={modelId:"magi-2",packId:"controlled_1080p_video_test",prompt:"A premium studio product shot of a matte midnight-blue ceramic vase on a white pedestal, soft cinematic lighting, slow subtle camera orbit, realistic reflections, quiet ambient sound, no text, no logo.",duration:4,aspect:"16:9"};
  const q=centralVideoQuote(quote,owner,before.balance-before.reserved);check(q.creditCheck.ok===true&&q.packageCredits===600&&q.providerCostMicroUSD===320000,"quote_unverified");
  const p=prepareStudioVideoAttempt({id,user_id:owner,quote_hash:q.planHash,pack_id:q.packId,credits:q.packageCredits,duration:4,aspect:"16:9",prompt:quote.prompt,estimated_micro_usd:q.providerCostMicroUSD,state:"reserved"});
  const e=await db.rpc("studio_video_live_enqueue",{p_user:owner,p_id:id,p_quote:q.planHash,p_tariff:env.CRELAVO_VIDEO_LIVE_TARIFF_VERSION,p_pack:q.packId,p_duration:4,p_aspect:"16:9",p_prompt:quote.prompt,p_request:p.requestHash});
  check(!e.error&&e.data?.state==="reserved"&&e.data?.queued===true,"reservation_unconfirmed");
  const hold=await getWallet();check(hold.balance===before.balance&&hold.reserved===before.reserved+600,"hold_unconfirmed");output.holdVerified=true;console.log("OWNER_VIDEO_ACCEPTANCE_RESERVED "+JSON.stringify({held:600,debited:0}));
 }
 const deadline=Date.now()+150000;
 let state=existing?.state??"reserved";
 if(state==="reserved"){do{
   const result=await videoLiveTick();state=result.state;console.log("OWNER_VIDEO_ACCEPTANCE_TICK "+JSON.stringify({state,processed:result.processed}));
   if(["settled","cancelled","failed_review","expired","manual_review","submission_unknown","owner_unverified","disabled","provider_balance_insufficient","provider_balance_unconfirmed","reconcile_required","cost_or_result_review","idle"].includes(state))break;
   if(Date.now()+10000>=deadline)break;
   await new Promise(r=>setTimeout(r,10000));
 }while(Date.now()<deadline);}
 const [r,attempt,usage,artifact,cost]=await Promise.all([
 db.from("studio_video_live_reservations").select("state,credits").eq("id",id).eq("user_id",owner).single(),
 db.from("studio_video_live_attempts").select("state,task_id,reported_credits").eq("reservation_id",id).eq("user_id",owner).maybeSingle(),
 db.from("studio_video_live_usage").select("credits_amount,actual_usage_micro_usd").eq("reservation_id",id).maybeSingle(),
 db.from("studio_video_live_artifacts").select("sha256,byte_length,object_path,width,height,video_seconds,audio_seconds").eq("reservation_id",id).eq("user_id",owner).maybeSingle(),
 db.from("studio_video_live_cost_proofs").select("actual_micro_usd,source").eq("reservation_id",id).maybeSingle()]);
 check(![r,attempt,usage,artifact,cost].some(x=>x.error),"receipt_unconfirmed");
 output.reservationState=r.data.state;output.attemptState=attempt.data?.state??null;output.providerTaskRecorded=!!attempt.data?.task_id;output.reportedCredits=usage.data?.credits_amount??null;output.usageMicroUSD=usage.data?.actual_usage_micro_usd??null;output.invoiceVerified=false;
 const after=await getWallet();output.walletDeltaThisRun={balance:after.balance-before.balance,reserved:after.reserved-before.reserved};
 if(r.data.state==="settled"){
  check(usage.data?.credits_amount===64&&usage.data.actual_usage_micro_usd===320000&&cost.data?.actual_micro_usd===320000&&cost.data.source==="provider_reported_credits"&&artifact.data?.object_path===owner+"/"+id+"/"+artifact.data.sha256+".mp4","settlement_evidence_invalid");
  const x=artifact.data,store=db.storage.from(liveVideoBucket),signed=await store.createSignedUrl(x.object_path,60);
  check(!signed.error&&signed.data?.signedUrl,"signed_url_unconfirmed");
  const u=new URL(signed.data.signedUrl);check(u.origin===liveVideoOrigin&&u.pathname==="/storage/v1/object/sign/"+liveVideoBucket+"/"+x.object_path&&u.searchParams.has("token"),"signed_scope_invalid");
  const res=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(30000)});check(res.ok&&res.body&&res.headers.get("content-type")?.split(";")[0]==="video/mp4","delivery_http");
  const reader=res.body.getReader(),hash=createHash("sha256");let bytes=0;try{for(;;){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.length;check(bytes<=x.byte_length&&bytes<=52428800,"delivery_size");hash.update(chunk.value)}}finally{await reader.cancel().catch(()=>{});}
  check(bytes===x.byte_length&&hash.digest("hex")===x.sha256,"delivery_digest");
  output.signedReadbackVerified=true;output.artifact={bytes,width:x.width,height:x.height,videoSeconds:x.video_seconds,audioSeconds:x.audio_seconds};
  if(!existing)check(output.walletDeltaThisRun.balance===-600&&output.walletDeltaThisRun.reserved===0,"wallet_settlement_unconfirmed");
 }
}
main().catch(e=>{const code=String(e?.message??"unconfirmed");output.error=/^[a-z0-9_]{1,80}$/.test(code)?code:"unconfirmed";}).finally(()=>console.log("OWNER_VIDEO_ACCEPTANCE_RESULT "+JSON.stringify(output)));
