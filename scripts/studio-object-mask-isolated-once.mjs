// One bounded alternative mask test. Synthetic fixture only; no real customer data.
import {createClient} from "@supabase/supabase-js";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {createHash} from "node:crypto";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
const exec=promisify(execFile),e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",model="bria/bria_video_eraser/erase/mask",cap=700000,sha=b=>createHash("sha256").update(b).digest("hex"),sleep=ms=>new Promise(r=>setTimeout(r,ms)),tag="mask-alternative-20261211-v1";
const checked=(r,code)=>{if(r.error||r.data==null)throw Error(code);return r.data};
const request=async(u,key,options={})=>fetch(u,{...options,redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+key,...options.headers}});
async function price(){
 for(const key of [e.FAL_KEY,e.FAL_BILLING_KEY]){
  const r=await request("https://api.fal.ai/v1/models/pricing?endpoint_id="+encodeURIComponent(model),key);
  if(!r.ok)continue;
  const d=await r.json(),p=d.prices?.[0],v=Number(p?.unit_price);
  if(d.has_more||d.prices?.length!==1||p?.endpoint_id!==model||p.currency!=="USD"||p.unit!=="seconds"||!Number.isFinite(v)||v<=0||v>.14)throw Error("MASK_RATE_REVIEW");
  return Math.ceil(v*1e6);
 }throw Error("MASK_RATE_UNAVAILABLE");
}
async function main(){
 if(e.RAILWAY_SERVICE_NAME!=="model-media-worker"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY||process.argv[2]!==tag||e.VERCEL_ENV==="production")throw Error("MASK_SCOPE_REQUIRED");
 if(Date.now()>Date.parse("2026-12-11T19:00:00Z"))throw Error("MASK_APPROVAL_EXPIRED");
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),j=checked(await db.from("studio_special_edit_attempts").select("user_id,project_id").eq("operation","object").eq("state","completed_review").single(),"MASK_FIXTURE"),u=checked(await db.auth.admin.getUserById(j.user_id),"MASK_OWNER").user;
 if(!u.email?.endsWith("@example.com")||!u.app_metadata?.crelavo_fixture)throw Error("MASK_OWNER_SCOPE");
 const bucket=checked(await db.storage.getBucket("studio-private"),"MASK_BUCKET");if(bucket.public!==false)throw Error("MASK_PRIVATE");
 const store=db.storage.from("studio-private"),base=j.user_id+"/"+j.project_id+"/fixtures/"+tag+"/";
 const upload=async(name,bytes,mime)=>{checked(await store.upload(base+name,bytes,{contentType:mime,upsert:false}),"MASK_IMMUTABLE_WRITE");const copy=Buffer.from(await checked(await store.download(base+name),"MASK_READBACK").arrayBuffer());if(sha(copy)!==sha(bytes))throw Error("MASK_HASH");};
 const rate=await price();if(rate*5>cap)throw Error("MASK_CAP");
 const dir=await mkdtemp(join(tmpdir(),"mask-pilot-"));
 try{
  const input=join(dir,"source.mp4"),mask=join(dir,"mask.mp4"),out=join(dir,"result.mp4");
  const args=["-hide_banner","-nostdin","-v","error","-f","lavfi"];
  await exec("ffmpeg",[...args,"-i","color=c=blue:s=640x360:r=24:d=2","-f","lavfi","-i","sine=frequency=440:sample_rate=48000:duration=2","-vf","drawbox=x=250:y=110:w=140:h=140:color=red:t=fill","-t","2","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart",input],{timeout:30000});
  await exec("ffmpeg",[...args,"-i","color=c=black:s=640x360:r=24:d=2","-vf","drawbox=x=245:y=105:w=150:h=150:color=white:t=fill","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-movflags","+faststart",mask],{timeout:30000});
  const source=await readFile(input),maskBytes=await readFile(mask),p=await verifyVideoEditSource(source,{includeMediaDetails:true,requireAudio:true});
  if(p.width!==640||p.height!==360||p.duration_ms>2100||p.duration_ms<1900)throw Error("MASK_SOURCE");
  // Durable, exclusive marker before any provider submission. A redeploy cannot send a second request.
  await upload("one-shot-claim.json",Buffer.from(JSON.stringify({model,cap,rate,sourceSha:sha(source),maskSha:sha(maskBytes),createdAt:new Date().toISOString()})),"application/json");
  await upload("source.mp4",source,"video/mp4");await upload("mask.mp4",maskBytes,"video/mp4");
  const sign=async(name)=>{const x=checked(await store.createSignedUrl(base+name,1200),"MASK_SIGN"),u=new URL(x.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/studio-private/"+base+name||!u.searchParams.get("token"))throw Error("MASK_SIGN_SCOPE");return x.signedUrl};
  const created=new Date().toISOString(),r=await request("https://queue.fal.run/"+model,e.FAL_KEY,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({video_url:await sign("source.mp4"),mask_video_url:await sign("mask.mp4"),auto_trim:false,preserve_audio:true,output_container_and_codec:"mp4_h264"})});
  if(!r.ok)throw Error("MASK_SUBMISSION_UNKNOWN_NO_RETRY");
  const d=await r.json(),task=d.request_id,root="https://queue.fal.run/bria/bria_video_eraser/requests/"+task;
  if(!/^[a-f0-9-]{36}$/i.test(task)||d.status_url!==root+"/status"||d.response_url!==root)throw Error("MASK_TASK_SCOPE_NO_RETRY");
  await upload("task.json",Buffer.from(JSON.stringify({task,created,cap,model})),"application/json");console.log(JSON.stringify({state:"mask_alternative_submitted",capMicroUSD:cap,providerRequests:1}));
  let status;
  for(let i=0;i<48;i++){const r=await request(root+"/status",e.FAL_KEY);if(!r.ok)throw Error("MASK_STATUS_REVIEW");status=await r.json();if(status.request_id!==task)throw Error("MASK_TASK_MISMATCH");if(status.status==="COMPLETED")break;await sleep(5000);}
  if(status?.status!=="COMPLETED"||status.error)throw Error("MASK_RESULT_REVIEW_NO_RETRY");
  const rr=await request(root,e.FAL_KEY);if(!rr.ok)throw Error("MASK_RESULT_REVIEW");const data=await rr.json(),url=new URL(data.video?.url??"");
  if(data.warning||url.protocol!=="https:"||url.username||url.password||url.port||url.hash||!["fal.media","v3.fal.media","v3b.fal.media","temp.bria.ai","bria-datasets.s3.us-east-1.amazonaws.com"].includes(url.hostname))throw Error("MASK_OUTPUT_SCOPE");
  const res=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(30000)});if(!res.ok||!res.body)throw Error("MASK_DOWNLOAD");
  const reader=res.body.getReader(),parts=[];let n=0;try{for(;;){const v=await reader.read();if(v.done)break;n+=v.value.length;if(n>50000000)throw Error("MASK_OUTPUT_SIZE");parts.push(v.value)}}finally{await reader.cancel().catch(()=>{})}
  const output=Buffer.concat(parts);await upload("result.mp4",output,"video/mp4");await writeFile(out,output,{mode:0o600});
  const q=await verifyVideoEditSource(output,{includeMediaDetails:true});
  const geometry=q.width===p.width&&q.height===p.height&&Math.abs(q.duration_ms-p.duration_ms)<=200,audio=!!q.hasAudio;
  const pixels=join(dir,"rgb.raw");
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-i",out,"-vf","fps=2,scale=64:36","-frames:v","4","-f","rawvideo","-pix_fmt","rgb24",pixels],{timeout:30000});
  const rgb=await readFile(pixels);let red=0,inside=0,blue=0,outside=0;const frame=64*36*3,frames=Math.floor(rgb.length/frame);
  for(let k=0;k<frames;k++)for(let y=0;y<36;y++)for(let x=0;x<64;x++){const i=k*frame+(y*64+x)*3,r=rgb[i],g=rgb[i+1],b=rgb[i+2];if(x>=26&&x<38&&y>=12&&y<24){inside++;if(r>g+50&&r>b+50)red++;}if(x<18||x>46){outside++;if(b>r+40&&b>g+40)blue++;}}
  const semantic=frames>=3&&inside>0&&red/inside<.05&&outside>0&&blue/outside>.9;
  let bill;
  for(let i=0;i<12;i++){const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",task);u.searchParams.set("endpoint_id",model);u.searchParams.set("start",new Date(Date.parse(created)-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");const r=await request(u,e.FAL_BILLING_KEY);if(r.ok){const z=await r.json(),x=z.billing_events?.[0];if(!z.has_more&&!z.next_cursor&&z.billing_events?.length===1&&x.request_id===task&&x.endpoint_id===model&&Number.isSafeInteger(x.cost_estimate_nano_usd)&&x.cost_estimate_nano_usd>0&&Math.abs(x.cost_total*1e9-x.cost_estimate_nano_usd)<=1){bill={actualMicroUSD:Math.ceil(x.cost_estimate_nano_usd/1000),receiptSha:sha(JSON.stringify(x))};break;}}await sleep(5000);}
  const evidence={state:geometry&&audio&&semantic&&bill&&bill.actualMicroUSD<=cap?"mask_alternative_verified":"mask_alternative_review",geometry,audioPreserved:audio,semanticFixturePassed:semantic,frames,width:q.width,height:q.height,durationMs:q.duration_ms,bytes:output.length,outputSha:sha(output),bill,providerRequests:1};await upload("acceptance.json",Buffer.from(JSON.stringify(evidence)),"application/json");console.log(JSON.stringify(evidence));
 }finally{await rm(dir,{recursive:true,force:true})}
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"MASK_REVIEW_NO_RETRY");process.exitCode=1});
