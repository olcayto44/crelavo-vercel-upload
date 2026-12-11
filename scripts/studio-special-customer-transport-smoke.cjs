const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {prepareSpecialCustomerPayload,specialCustomerWorkerAllowed,submitSpecialCustomerOnce,pollSpecialCustomerOriginal,checkSpecialCustomerRate,checkSpecialCustomerAccountRate,readSpecialCustomerReceipt}=load("src/lib/studio-special-customer-transport.ts");
const owner="11111111-1111-4111-8111-111111111111",project="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333",task="44444444-4444-4444-8444-444444444444",sha="a".repeat(64),origin="https://yahegfagwxvixjnybkaw.supabase.co";
const env={SUPABASE_URL:origin,RAILWAY_PROJECT_ID:"e7b2949f-86f6-4edf-a929-1112959885c9",RAILWAY_ENVIRONMENT_ID:"7cca3e9d-4f1a-43e2-a005-0d09c5dfed30",RAILWAY_SERVICE_ID:"6311785c-b34b-487a-a7df-c02d1c31ba5c",RAILWAY_SERVICE_NAME:"upscale-worker",CRELAVO_UPSCALE_PINNED_RUNTIME_RELEASE:"1",CRELAVO_SPECIAL_CUSTOMER_WORKER_ENABLED:"1"};
(async()=>{
 assert(specialCustomerWorkerAllowed(env));assert(!specialCustomerWorkerAllowed({...env,CRELAVO_SPECIAL_CUSTOMER_WORKER_ENABLED:"0"}));
 for(const operation of ["enhance","background","object","subtitles"]){
  const raw={id,owner,project,sourceSha:sha,quoteHash:sha,operation,prompt:operation==="object"?"mask:66666666-6666-4666-8666-666666666666:"+"b".repeat(64):null},audio=operation==="subtitles",url=origin+"/storage/v1/object/sign/"+(audio?"studio-video-edit-audio":"studio-video-edit-transfer")+"/"+owner+"/"+project+"/"+id+"/"+(audio?"0-"+sha+".wav":sha+".mp4")+"?token=fixture",mask=operation==="object"?origin+"/storage/v1/object/sign/studio-video-edit-transfer/"+owner+"/"+project+"/"+id+"/mask-"+"b".repeat(64)+".mp4?token=fixture":undefined,p=prepareSpecialCustomerPayload(raw,url,audio?sha:undefined,mask);
  assert.throws(()=>prepareSpecialCustomerPayload(raw,url+"&token=duplicate",audio?sha:undefined,mask));
  if(operation==="object"){assert.equal(p.model,"bria/bria_video_eraser/erase/mask");assert.equal(p.input.mask_video_url,mask);assert.equal(p.input.auto_trim,false);assert.throws(()=>prepareSpecialCustomerPayload(raw,url,undefined,mask.replace(owner,project)));assert.equal(p.input.preserve_audio,true);}
  const root="https://queue.fal.run/"+p.model.split("/").slice(0,2).join("/")+"/requests/"+task;
  let calls=0;const send=async()=>{calls++;return Response.json({request_id:task,status_url:root+"/status",response_url:root});};
  await assert.rejects(()=>submitSpecialCustomerOnce(raw,url,audio?sha:undefined,"fixture",p.requestHash,async()=>true,send,{...env,CRELAVO_SPECIAL_CUSTOMER_WORKER_ENABLED:"0"},mask));assert.equal(calls,0);
  await assert.rejects(()=>submitSpecialCustomerOnce(raw,url,audio?sha:undefined,"fixture",p.requestHash,async()=>false,send,env,mask));assert.equal(calls,0);
  const out=await submitSpecialCustomerOnce(raw,url,audio?sha:undefined,"fixture",p.requestHash,async()=>true,send,env,mask);assert.equal(out.taskId,task);assert.equal(calls,1);
  const ambiguous=await submitSpecialCustomerOnce(raw,url,audio?sha:undefined,"fixture",p.requestHash,async()=>true,async()=>{throw Error("network")},env,mask);assert.equal(ambiguous.state,"submission_unknown");
  const waiting=await pollSpecialCustomerOriginal(operation,task,"fixture",async(u)=>{assert.equal(u,root+"/status");return Response.json({request_id:task,status:"IN_PROGRESS"})},env);assert.equal(waiting.state,"processing");
  const units=operation==="enhance"?"units":audio?"minutes":"seconds";
  await checkSpecialCustomerRate(operation,100000,"fixture",async()=>Response.json({prices:[{endpoint_id:p.model,currency:"USD",unit:units,unit_price:".01".replace(/^\./,"0.")}]}),env);
  const pending=await readSpecialCustomerReceipt(operation,task,new Date().toISOString(),"fixture",async()=>Response.json({billing_events:[],has_more:false,next_cursor:null}),env);assert.equal(pending.state,"pending");
 }
 let requests=[];
 const reply=()=>Response.json({prices:[{endpoint_id:"topaz/upscale/video/precision",currency:"USD",unit:"units",unit_price:"0.01"}]});
 await checkSpecialCustomerAccountRate("enhance",100000,"inference-fixture","billing-fixture",async(u,o)=>{requests.push(o.headers.Authorization);return reply()},env);assert.deepEqual(requests,["Key inference-fixture"]);
 requests=[];await checkSpecialCustomerAccountRate("enhance",100000,"inference-fixture","billing-fixture",async(u,o)=>{requests.push(o.headers.Authorization);return requests.length===1?new Response("",{status:403}):reply()},env);assert.deepEqual(requests,["Key inference-fixture","Key billing-fixture"]);
 requests=[];await assert.rejects(()=>checkSpecialCustomerAccountRate("enhance",100000,"inference-fixture","billing-fixture",async(u,o)=>{requests.push(o.headers.Authorization);return Response.json({prices:[{endpoint_id:"topaz/upscale/video/precision",currency:"USD",unit:"units",unit_price:0.02}]})},env),/SPECIAL_RATE_CHANGED/);assert.equal(requests.length,1);
 console.log("PASS gated four-model transport, no request before claim, original task, Bria alternative, rate and missing receipt guard");
})().catch(err=>{console.error(err);process.exitCode=1});
