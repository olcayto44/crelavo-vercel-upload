// No provider network calls; restore timing only when exact frame counts agree.
const assert=require("node:assert/strict"),{createHash}=require("node:crypto"),{mkdtemp,writeFile,readFile,rm}=require("node:fs/promises"),{tmpdir}=require("node:os"),{join}=require("node:path"),exec=require("node:util").promisify(require("node:child_process").execFile);
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const sha=b=>createHash("sha256").update(b).digest("hex"),check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data};
const env=process.env;
async function main(){
 const e=isolatedCustomerVideoEnvironment();if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="void-auto-local-review-only")throw Error("GUARD");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);if(slots.length!==2||slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const owner=slots[0].user_id,u=check(await db.auth.admin.getUserById(owner),"IDENTITY").user;if(u?.email!=="magi2-customer-acceptance-1@example.com"||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1)throw Error("IDENTITY");
 const row=check(await db.from("studio_video_void_auto_pilot").select("*").eq("id","void-auto-fixture-1").eq("user_id",owner).single(),"PILOT");
 if(row.state!=="technical_review"||row.receipt?.actualMicroUSD!==100000||row.duration_ms!==4250||row.output_proof?.durationMs!==7084||row.output_proof?.geometryMatch!==false||!row.output_proof.sha256Verified)throw Error("PILOT_SCOPE");
 const project=row.project_id,object=owner+"/"+project+"/void-auto-fixture-1.mp4";if(row.output_proof.objectPath!==object)throw Error("PATH");
 const get=async(bucket,path,digest)=>{if(check(await db.storage.getBucket(bucket),"BUCKET").public!==false)throw Error("PUBLIC");const b=check(await db.storage.from(bucket).download(path),"DOWNLOAD");if(b.size>50000000)throw Error("SIZE");const bytes=Buffer.from(await b.arrayBuffer());if(sha(bytes)!==digest)throw Error("HASH");return bytes};
 const original=await get("studio-private",owner+"/"+project+"/void-auto-fixture/source-"+row.source_sha256+".mp4",row.source_sha256);
 const raw=await get("studio-video-edit-results",object,row.output_proof.sha256);
 const dir=await mkdtemp(join(tmpdir(),"crelavo-void-review-"));
 try{
  const a=join(dir,"source.mp4"),b=join(dir,"raw.mp4"),out=join(dir,"retimed.mp4");await writeFile(a,original,{mode:0o600});await writeFile(b,raw,{mode:0o600});
  const probe=async p=>JSON.parse((await exec("ffprobe",["-v","error","-count_frames","-select_streams","v:0","-show_entries","stream=width,height,nb_read_frames,avg_frame_rate,r_frame_rate,duration","-of","json",p],{timeout:45000,maxBuffer:100000})).stdout).streams[0];
  const x=await probe(a),y=await probe(b);console.log("VOID_AUTO_CLOCK "+JSON.stringify({source:x,provider:y}));
  if(x.width!==640||x.height!==384||y.width!==640||y.height!==384||Number(x.nb_read_frames)!==85||Number(y.nb_read_frames)!==85||x.avg_frame_rate!=="20/1"||Math.abs(Number(y.duration)-85/12)>.02)throw Error("FRAME_MAPPING_REVIEW");
  // Preserve each decoded frame, map N to the original 20fps clock.
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-i",b,"-map","0:v:0","-an","-vf","settb=1/20,setpts=N","-r","20","-fps_mode","cfr","-frames:v","85","-c:v","libx264","-threads","1","-crf","16","-pix_fmt","yuv420p","-movflags","+faststart",out],{timeout:90000,maxBuffer:100000});
  const z=await probe(out);if(Number(z.nb_read_frames)!==85||z.avg_frame_rate!=="20/1"||Math.abs(Number(z.duration)-4.25)>.02)throw Error("RETIME_REVIEW");
  const {verifyVideoEditSource}=await import("./studio-video-edit-source-proof.mjs"),{extractObjectReviewPairs}=await import("./studio-video-edit-special-media.mjs"),fixed=await readFile(out),proof=await verifyVideoEditSource(fixed,{expectedFps:20});if(proof.width!==640||proof.height!==384||Math.abs(proof.duration_ms-4250)>50)throw Error("PROOF");
  const pairs=await extractObjectReviewPairs(original,fixed,async()=>{});assert.equal(pairs.reviewedFramePairs,5);
  // Synthetic fixture objective check, not general semantic quality: sample red fraction in target and blue fraction outside.
  const sample=async(file,at)=>{
   const data=(await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-threads","1","-ss",String(at),"-i",file,"-map","0:v:0","-frames:v","1","-vf","scale=160:96","-pix_fmt","rgb24","-f","rawvideo","pipe:1"],{encoding:"buffer",timeout:20000,maxBuffer:100000})).stdout;
   if(data.length!==160*96*3)throw Error("SAMPLE");
   let red=0,blue=0,inside=0,outside=0;
   for(let j=0;j<96;j++)for(let i=0;i<160;i++){const k=(j*160+i)*3,r=data[k],g=data[k+1],b=data[k+2];if(i>=60&&i<100&&j>=28&&j<68){inside++;if(r>120&&r>g*1.5&&r>b*1.5)red++;}else{outside++;if(b>100&&b>r*1.3&&b>g*1.3)blue++;}}
   return {redFraction:red/inside,blueOutside:blue/outside};
  };
  const checks=[];for(const t of [.425,1.275,2.125,2.975,3.825]){const src=await sample(a,t),dst=await sample(out,t);checks.push({sourceRed:src.redFraction,resultRed:dst.redFraction,backgroundBlue:dst.blueOutside});}
  const syntheticColorCheck=checks.every(c=>c.sourceRed>.9&&c.resultRed<.1&&c.backgroundBlue>.8);
  const name=owner+"/"+project+"/void-auto-fixture-1-retimed-"+proof.sha256+".mp4",store=db.storage.from("studio-video-edit-results");await store.upload(name,fixed,{contentType:"video/mp4",upsert:false,cacheControl:"0"});
  const saved=await get("studio-video-edit-results",name,proof.sha256);if(saved.length!==fixed.length)throw Error("READBACK");
  const signed=check(await store.createSignedUrl(name,60),"SIGNED"),url=new URL(signed.signedUrl);if(url.origin!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||url.pathname!=="/storage/v1/object/sign/studio-video-edit-results/"+name||!url.searchParams.get("token"))throw Error("SIGNED_SCOPE");
  const resp=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(20000)});if(!resp.ok||sha(Buffer.from(await resp.arrayBuffer()))!==proof.sha256)throw Error("DELIVERY");
  const retimed={objectPath:name,sha256:proof.sha256,bytes:proof.bytes,durationMs:proof.duration_ms,width:proof.width,height:proof.height,frameCount:85,fps:20,rawPreserved:true,reviewPairs:5,syntheticColorCheck,checks,private:true,sha256Verified:true,semanticReviewRequired:true};
  check(await db.from("studio_video_void_auto_pilot").update({output_proof:{...row.output_proof,retimed},updated_at:new Date().toISOString()}).eq("id",row.id).eq("state","technical_review").select("id").single(),"SAVE");
  console.log("VOID_AUTO_RETIME "+JSON.stringify({durationMs:proof.duration_ms,frameCount:85,fps:20,private:true,sha256Verified:true,syntheticColorCheck,checks,semanticReviewRequired:true,paidRequests:0}));
 }finally{await rm(dir,{recursive:true,force:true})}
}
main().catch(e=>{console.error("VOID_AUTO_RETIME "+(/^[A-Z_]+$/.test(e.message)?e.message:e.code==="ERR_ASSERTION"?"ASSERTION":"REVIEW_REQUIRED"));process.exitCode=1});
