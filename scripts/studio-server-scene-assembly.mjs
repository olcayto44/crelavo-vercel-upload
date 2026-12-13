import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {storedPlan,capFor} from "../src/lib/studio-agent/server-scene-contract.ts";
const exec=promisify(execFile),bucket="studio-video-live-private",table="studio_server_scene_batches",max=52428800;
const origin="https://yahegfagwxvixjnybkaw.supabase.co",sha=b=>createHash("sha256").update(b).digest("hex");
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const ok=r=>{if(r.error||r.data==null)throw Error("ASSEMBLY_PROOF_UNCONFIRMED");return r.data};
const seconds=s=>s.model==="magi"?4:5;
const aspect=s=>s==="9:16"?[720,1280]:s==="1:1"?[720,720]:[1280,720];
const ff=process.env.FFMPEG_PATH||"ffmpeg",fp=process.env.FFPROBE_PATH||"ffprobe";
const base=["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe"];
async function probe(file){
 const {stdout}=await exec(fp,["-v","error","-protocol_whitelist","file,pipe","-f","mov","-show_entries","format=duration:stream=codec_type,codec_name,width,height,sample_rate,channels","-of","json",file],{timeout:10000,maxBuffer:64000});
 const p=JSON.parse(stdout),duration=Number(p.format?.duration),videos=p.streams?.filter(s=>s.codec_type==="video"),audios=p.streams?.filter(s=>s.codec_type==="audio");
 if(!Number.isFinite(duration)||duration<=0||videos?.length!==1||!Array.isArray(audios)||audios.length>1||videos[0].width*videos[0].height>8294400)throw Error("ASSEMBLY_MEDIA_INVALID");
 return {duration,video:videos[0],audio:audios[0]};
}
async function source(db,owner,s,store){
 let proof;
 if(s.model==="magi"){
  const [r,a,c,k]=await Promise.all([
   db.from("studio_video_live_reservations").select("state,credits,duration,aspect,prompt,audio_reference_id").eq("id",s.jobId).eq("user_id",owner).eq("tariff_version","magi2-customer-v1").single(),
   db.from("studio_video_live_artifacts").select("task_id,sha256,byte_length,object_path").eq("reservation_id",s.jobId).eq("user_id",owner).single(),
   db.from("studio_video_live_cost_proofs").select("task_id,actual_micro_usd,provider_credits").eq("reservation_id",s.jobId).single(),
   db.from("studio_video_live_attempts").select("task_id,state,reported_credits").eq("reservation_id",s.jobId).eq("user_id",owner).single()]);
  const j=ok(r),v=ok(a),cost=ok(c),attempt=ok(k);
  if(j.state!=="settled"||j.credits!==600||j.duration!==4||j.aspect!==s.aspect||j.prompt!==s.prompt||j.audio_reference_id!==null||cost.task_id!==v.task_id||attempt.task_id!==v.task_id||attempt.state!=="finished_review"||![56,64].includes(Number(cost.provider_credits))||Number(cost.actual_micro_usd)!==Number(cost.provider_credits)*5000||Number(attempt.reported_credits)!==Number(cost.provider_credits))throw Error("ASSEMBLY_SETTLEMENT_UNVERIFIED");
  proof={sha:v.sha256,bytes:v.byte_length,path:v.object_path};
 }else{
  const runway=s.model==="runway",j=ok(await db.from(runway?"studio_runway_customer_jobs":"studio_wan_customer_jobs").select("state,credits,prompt,cap_micro_usd,actual_micro_usd,receipt_hash,artifact_sha,artifact_bytes,artifact_path,request_id").eq("id",s.jobId).eq("user_id",owner).single());
  const cap=runway?600000:100000;
  if(j.state!=="settled"||j.credits!==(runway?1200:200)||j.prompt!==s.prompt||j.cap_micro_usd!==cap||!uuid.test(j.request_id)||!Number.isSafeInteger(j.actual_micro_usd)||j.actual_micro_usd<1||j.actual_micro_usd>cap||!/^[a-f0-9]{64}$/.test(j.receipt_hash))throw Error("ASSEMBLY_SETTLEMENT_UNVERIFIED");
  proof={sha:j.artifact_sha,bytes:j.artifact_bytes,path:j.artifact_path};
 }
 if(!/^[a-f0-9]{64}$/.test(proof.sha)||!Number.isSafeInteger(proof.bytes)||proof.bytes<1024||proof.bytes>max||proof.path!==owner+"/"+s.jobId+"/"+proof.sha+".mp4")throw Error("ASSEMBLY_ARTIFACT_UNVERIFIED");
 const obj=ok(await store.download(proof.path));
 if(obj.size!==proof.bytes||obj.type.split(";")[0]!=="video/mp4")throw Error("ASSEMBLY_ARTIFACT_UNVERIFIED");
 const bytes=Buffer.from(await obj.arrayBuffer());
 if(sha(bytes)!==proof.sha||bytes.subarray(4,8).toString("ascii")!=="ftyp")throw Error("ASSEMBLY_ARTIFACT_UNVERIFIED");
 return bytes;
}
// Only reads confirmed private scene inputs. Native audio is preserved; silent clips
// receive silence. No provider invocation, music creation or additional credit spend.
export async function renderSceneFilm(plan,load,deadline=Date.now()+210000){
 const rows=storedPlan.parse(plan),[w,h]=aspect(rows[0].aspect),dir=await mkdtemp(join(tmpdir(),"studio-scene-film-")),names=[];
 try{
  for(let i=0;i<rows.length;i++){
   if(Date.now()>=deadline)throw Error("ASSEMBLY_TIME_LIMIT");
   const s=rows[i],n=seconds(s),input=join(dir,"input.mp4"),name="s"+String(i).padStart(2,"0")+".mp4",out=join(dir,name),bytes=await load(s);
   if(!Buffer.isBuffer(bytes)||bytes.length<1024||bytes.length>max||bytes.subarray(4,8).toString("ascii")!=="ftyp")throw Error("ASSEMBLY_INPUT_INVALID");
   await writeFile(input,bytes,{mode:0o600});const meta=await probe(input);
   if(Math.abs(meta.duration-n)>.75||meta.video.width<64||meta.video.height<64)throw Error("ASSEMBLY_DURATION_UNVERIFIED");
   // Encode video alone; AAC priming across separately encoded segments can
   // produce overlapping DTS. Concatenate exact-length PCM then encode AAC once.
   await exec(ff,[...base,"-f","mov","-i",input,"-map","0:v:0","-an","-sn","-dn","-vf","scale="+w+":"+h+":force_original_aspect_ratio=decrease:force_divisible_by=2,pad="+w+":"+h+":(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=25,format=yuv420p,tpad=stop_mode=clone:stop_duration=1","-frames:v",String(n*25),"-c:v","libx264","-preset","veryfast","-crf","23","-maxrate","1500k","-bufsize","3000k","-g","50","-keyint_min","50","-sc_threshold","0","-threads","1","-movflags","+faststart","-y",out],{timeout:Math.min(45000,Math.max(1000,deadline-Date.now())),maxBuffer:100000});
   const expected=n*48000*2*2,pcm=meta.audio?(await exec(ff,[...base,"-f","mov","-i",input,"-map","0:a:0","-vn","-sn","-dn","-af","aresample=48000,apad","-t",String(n),"-ac","2","-ar","48000","-c:a","pcm_s16le","-f","s16le","pipe:1"],{encoding:"buffer",timeout:Math.min(15000,Math.max(1000,deadline-Date.now())),maxBuffer:expected+65536})).stdout:Buffer.alloc(expected);
   if(pcm.length!==expected)throw Error("ASSEMBLY_AUDIO_LENGTH");
   await writeFile(join(dir,"audio.pcm"),pcm,{flag:"a",mode:0o600});
   await rm(input,{force:true});names.push(name);
  }
  const list=join(dir,"concat.txt"),out=join(dir,"film.mp4");
  await writeFile(list,names.map(n=>"file '"+n+"'").join("\n")+"\n",{mode:0o600});
  await exec(ff,["-hide_banner","-nostdin","-v","error","-xerror","-protocol_whitelist","file,pipe","-f","concat","-safe","1","-i",list,"-f","s16le","-ar","48000","-ac","2","-i",join(dir,"audio.pcm"),"-map","0:v:0","-map","1:a:0","-c:v","copy","-c:a","aac","-b:a","96k","-ar","48000","-ac","2","-movflags","+faststart","-y",out],{timeout:Math.min(15000,Math.max(1000,deadline-Date.now())),maxBuffer:100000});
  const meta=await probe(out),duration=rows.reduce((v,s)=>v+seconds(s),0);
  if(Math.abs(meta.duration-duration)>.85||meta.video.width!==w||meta.video.height!==h||meta.video.codec_name!=="h264"||meta.audio?.codec_name!=="aac"||meta.audio.channels!==2||meta.audio.sample_rate!=="48000")throw Error("ASSEMBLY_RESULT_INVALID");
  await exec(ff,[...base,"-f","mov","-i",out,"-map","0:v:0","-map","0:a:0","-f","null","-"],{timeout:Math.min(45000,Math.max(1000,deadline-Date.now())),maxBuffer:100000});
  const bytes=await readFile(out);if(bytes.length<1024||bytes.length>max||bytes.subarray(4,8).toString("ascii")!=="ftyp")throw Error("ASSEMBLY_RESULT_SIZE");
  return {bytes,sha256:sha(bytes),seconds:duration,width:w,height:h};
 }finally{await rm(dir,{recursive:true,force:true})}
}
export async function runServerSceneAssembly(db){
 const r=await db.from(table).select("*").eq("state","completed").in("assembly_state",["queued","rendering"]).order("assembly_updated_at",{ascending:true}).limit(1);
 if(r.error)throw Error("ASSEMBLY_QUEUE_UNCONFIRMED");const b=r.data?.[0];if(!b)return "idle";
 const change=async(from,fields)=>{const x=await db.from(table).update({...fields,assembly_updated_at:new Date().toISOString()}).eq("id",b.id).eq("user_id",b.user_id).eq("state","completed").eq("assembly_state",from).eq("assembly_updated_at",b.assembly_updated_at).select("*").maybeSingle();if(x.error)throw Error("ASSEMBLY_STATE_UNCONFIRMED");if(x.data)b.assembly_updated_at=x.data.assembly_updated_at;return x.data;};
 if(b.assembly_state==="rendering"){
  if(Date.now()-Date.parse(b.assembly_updated_at)>900000){await change("rendering",{assembly_state:"review"});return "review"}return "busy";
 }
 const plan=storedPlan.safeParse(b.scenes);
 if(!uuid.test(b.id)||!uuid.test(b.user_id)||!plan.success||capFor(plan.data)!==b.cap_credits||b.next_index!==plan.data.length){await change("queued",{assembly_state:"review"});return "review"}
 if(!await change("queued",{assembly_state:"rendering"}))return "claim_lost";
 try{
  const meta=ok(await db.storage.getBucket(bucket));if(meta.public!==false||Number(meta.file_size_limit)!==max||meta.allowed_mime_types?.join(",")!=="video/mp4")throw Error("ASSEMBLY_PRIVATE_BUCKET_REQUIRED");
  const store=db.storage.from(bucket),film=await renderSceneFilm(plan.data,s=>source(db,b.user_id,s,store));
  const path=b.user_id+"/"+b.id+"/"+film.sha256+".mp4";
  const uploaded=await store.upload(path,film.bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"});if(uploaded.error)throw Error("ASSEMBLY_UPLOAD_UNCONFIRMED");
  const result=ok(await store.download(path));if(result.size!==film.bytes.length||result.type.split(";")[0]!=="video/mp4"||sha(Buffer.from(await result.arrayBuffer()))!==film.sha256)throw Error("ASSEMBLY_READBACK_UNCONFIRMED");
  if(!await change("rendering",{assembly_state:"ready",assembly_path:path,assembly_sha:film.sha256,assembly_bytes:film.bytes.length,assembly_seconds:film.seconds,assembly_width:film.width,assembly_height:film.height}))return "review";
  return "ready";
 }catch{await change("rendering",{assembly_state:"review"});return "review"}
}
