// Isolated synthetic fixtures only. No inference or customer credit mutation.
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {prepareTranscriptHighlights,validateTranscriptHighlights}=load("src/lib/studio-clipping-transcript-plan.ts");
const {planSmartVerticalFraming}=load("src/lib/studio-clipping-smart-framing.ts");
const {clippingVideoArgs}=load("src/lib/studio-clipping-scene-plan.ts");
const {signVerifiedStudioVideo}=load("src/lib/studio-agent/video-live-delivery.ts");
const {createHash}=require("node:crypto"),{mkdtemp,readFile,writeFile,rm}=require("node:fs/promises"),{tmpdir}=require("node:os"),{join}=require("node:path"),exec=require("node:util").promisify(require("node:child_process").execFile);
const assert=require("node:assert/strict"),sha=b=>createHash("sha256").update(b).digest("hex"),check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data};
const env=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",log=(phase,data={})=>console.log("GROUP1_MEDIA "+JSON.stringify({phase,...data}));
async function ff(args,options={}){return exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-y",...args],{timeout:180000,maxBuffer:4000000,...options})}
function clock(t){const h=Math.floor(t/3600000),m=Math.floor(t/60000)%60,s=Math.floor(t/1000)%60,ms=t%1000;return [h,m,s].map(v=>String(v).padStart(2,"0")).join(":")+","+String(ms).padStart(3,"0")}
function parseSrt(bytes){return bytes.toString("utf8").trim().split(/\r?\n\r?\n/).map((block,i)=>{const [n,t,...lines]=block.split(/\r?\n/);if(Number(n)!==i+1)throw Error("SRT_INDEX");const m=t.match(/^(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})$/);if(!m)throw Error("SRT_CLOCK");const at=j=>Number(m[j])*3600000+Number(m[j+1])*60000+Number(m[j+2])*1000+Number(m[j+3]);return {startMs:at(1),endMs:at(5),text:lines.join(" ").trim()}})}
async function main(){
 const e=isolatedCustomerVideoEnvironment();if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="group1-local-media-only")throw Error("GUARD");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);if(slots.length!==2||slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const owner=slots[0].user_id,u=check(await db.auth.admin.getUserById(owner),"IDENTITY").user;if(u?.email!=="magi2-customer-acceptance-1@example.com"||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1)throw Error("IDENTITY");
 const policy=check(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"POLICY");if(policy.enabled)throw Error("POLICY");
 const tariffs=check(await db.from("studio_video_edit_tariffs").select("enabled"),"TARIFFS");if(tariffs.some(t=>t.enabled))throw Error("TARIFFS");
 const bria=check(await db.from("studio_video_special_bria_pilot").select("*").eq("id","bria-v3-fixture-1").eq("user_id",owner).single(),"BRIA");
 const row=check(await db.from("studio_video_scribe_long_pilot").select("*").eq("id","scribe-v2-long-fixture-1").eq("user_id",owner).single(),"SCRIBE");
 const project=row.project_id,p=check(await db.from("studio_projects").select("settings").eq("id",project).eq("user_id",owner).single(),"PROJECT");
 if(p.settings?.fixture!=="magi2-isolated-edit-source-v1"||row.state!=="verified_technical"||row.duration_ms!==65000||row.output_proof?.cueCount!==17||row.receipt?.actualMicroUSD!==16000||bria.state!=="verified_technical"||bria.receipt?.actualMicroUSD!==212000)throw Error("FIXTURE_SCOPE");
 const get=async(bucket,path,digest,limit)=>{if(check(await db.storage.getBucket(bucket),"BUCKET").public!==false)throw Error("PUBLIC");const blob=check(await db.storage.from(bucket).download(path),"DOWNLOAD");if(blob.size>limit)throw Error("SIZE");const bytes=Buffer.from(await blob.arrayBuffer());if(sha(bytes)!==digest)throw Error("HASH");return bytes};
 const save=async(name,bytes,mime)=>{const hash=sha(bytes),object=owner+"/"+project+"/group1-media-acceptance/"+name+"-"+hash+(mime==="video/mp4"?".mp4":mime==="image/jpeg"?".jpg":mime==="application/json"?".json":".srt"),store=db.storage.from("studio-private");if(check(await db.storage.getBucket("studio-private"),"BUCKET").public!==false)throw Error("BUCKET");await store.upload(object,bytes,{contentType:mime,cacheControl:"0",upsert:false});const copied=await get("studio-private",object,hash,50000000);assert.equal(copied.length,bytes.length);const signed=check(await store.createSignedUrl(object,60),"SIGNED"),url=new URL(signed.signedUrl);if(url.origin!==origin||url.pathname!=="/storage/v1/object/sign/studio-private/"+object||!url.searchParams.get("token"))throw Error("SIGN_SCOPE");const r=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(20000)});if(!r.ok||sha(Buffer.from(await r.arrayBuffer()))!==hash)throw Error("SIGN_HASH");return {objectPath:object,sha256:hash,bytes:bytes.length,private:true,sha256Verified:true}};
 const dir=await mkdtemp(join(tmpdir(),"crelavo-group1-"));
 try{
  const audio=await get("studio-video-edit-audio",owner+"/"+project+"/scribe-v2-long-fixture/"+row.source_sha256+".wav",row.source_sha256,2200000);
  const srt=await get("studio-private",owner+"/"+project+"/scribe-v2-long-fixture-"+row.output_proof.sha256+".srt",row.output_proof.sha256,50000);
  const cues=parseSrt(srt);assert.equal(cues.length,17);
  const wav=join(dir,"speech.wav"),source=join(dir,"speech.mp4");await writeFile(wav,audio,{mode:0o600});
  await ff(["-f","lavfi","-i","color=c=blue:s=640x360:r=20:d=65","-f","lavfi","-i","color=c=red:s=80x100:r=20:d=65","-i",wav,"-filter_complex_threads","1","-filter_complex","[0:v][1:v]overlay=x='280+80*sin(2*PI*t/8)':y=130:shortest=1[v]","-map","[v]","-map","2:a:0","-t","65","-c:v","libx264","-threads","1","-preset","ultrafast","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart",source]);
  const sourceBytes=await readFile(source);if(sourceBytes.length>20000000)throw Error("SOURCE_SIZE");
  const info=JSON.parse((await exec("ffprobe",["-v","error","-show_entries","format=duration:stream=width,height,codec_type","-of","json",source],{timeout:15000,maxBuffer:100000})).stdout);if(Math.abs(Number(info.format.duration)-65)>.1||!info.streams.some(s=>s.codec_type==="audio"))throw Error("SOURCE_PROOF");
  // A controlled selector fixture, NOT a real model-generated semantic decision.
  const scope={sourceSha256:sha(sourceBytes),transcriptSha256:sha(srt),durationMs:65000,cues,requested:2,minDurationMs:3500,maxDurationMs:12000},plan=prepareTranscriptHighlights(scope),candidates=[];
  for(let a=0;a<cues.length;a++)for(let b=a;b<cues.length;b++){const h={firstCue:a,lastCue:b,relevance:.5,reason:"demonstration"};try{const w=validateTranscriptHighlights(scope,{requestHash:plan.requestHash,highlights:[h]}).windows[0];if(w.durationMs>=5000)candidates.push({h,w})}catch{}}
  const first=candidates[0],second=candidates.find(x=>first&&x.w.startMs>=first.w.endMs+500);if(!first||!second)throw Error("CANDIDATES");
  const selected=validateTranscriptHighlights(scope,{requestHash:plan.requestHash,highlights:[first.h,second.h]}).windows,clips=[];
  const {verifyVideoEditSource}=await import("./studio-video-edit-source-proof.mjs");
  for(let i=0;i<selected.length;i++){
   const w=selected[i],file=join(dir,"clip-"+i+".mp4"),captionFile=join(dir,"clip-"+i+".srt");
   const caption=Buffer.from(cues.slice(w.firstCue,w.lastCue+1).map((c,n)=>String(n+1)+"\n"+clock(c.startMs-w.startMs)+" --> "+clock(c.endMs-w.startMs)+"\n"+c.text).join("\n\n")+"\n");await writeFile(captionFile,caption,{mode:0o600});
   // Real transcript-based captions; no placeholder scene titles. Attach separately for editing.
   await ff(["-threads","1","-ss",String(w.startMs/1000),"-i",source,"-t",String(w.durationMs/1000),...clippingVideoArgs(true),"-c:v","libx264","-threads","1","-preset","veryfast","-crf","22","-c:a","aac","-pix_fmt","yuv420p","-movflags","+faststart",file]);
   const body=await readFile(file),proof=await verifyVideoEditSource(body,{includeMediaDetails:true,requireAudio:true});if(proof.width!==720||proof.height!==1280||Math.abs(proof.duration_ms-w.durationMs)>200)throw Error("CLIP_QC");
   clips.push({startMs:w.startMs,durationMs:proof.duration_ms,captionCount:w.lastCue-w.firstCue+1,video:await save("speech-clip-"+i,body,"video/mp4"),captions:await save("speech-caption-"+i,caption,"text/plain")});
  }
  log("speech_clips",{sourceDurationMs:65000,clips:clips.map(({startMs,durationMs,captionCount})=>({startMs,durationMs,captionCount})),vertical:true,realTranscript:true,sourceAudioVerified:true,private:true,semanticAI:false,paidRequests:0});
  // Detect the actual red object from decoded pixels. Do not feed invented bounding boxes.
  const moving=join(dir,"moving.mp4"),tracked=join(dir,"tracked.mp4");await ff(["-ss","0","-i",source,"-t","4","-map","0:v:0","-map","0:a:0","-c:v","libx264","-threads","1","-preset","ultrafast","-c:a","aac","-movflags","+faststart",moving]);
  const movingBytes=await readFile(moving),samples=[];
  const frame=async(file,at,w,h,alpha=false)=>(await ff([...(alpha?["-c:v","libvpx-vp9"]:[]),"-ss",String(at),"-i",file,"-map","0:v:0","-frames:v","1","-vf","scale="+w+":"+h,"-pix_fmt",alpha?"rgba":"rgb24","-threads","1","-f","rawvideo","pipe:1"],{encoding:"buffer",timeout:20000})).stdout;
  function bounds(buf,w,h){if(buf.length!==w*h*3)throw Error("FRAME_BYTES");let left=w,top=h,right=0,bottom=0,count=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y*w+x)*3,r=buf[k],g=buf[k+1],b=buf[k+2];if(r>110&&r>g*1.5&&r>b*1.5){left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);count++}}if(count<100)throw Error("TRACK_DETECTION");return{left,top,right,bottom,count}}
  for(let ms=0;ms<4000;ms+=250){const b=bounds(await frame(moving,ms/1000,320,180),320,180);samples.push({atMs:ms,left:b.left*2,top:b.top*2,right:b.right*2,bottom:b.bottom*2})}
  const track=planSmartVerticalFraming({sourceSha256:sha(movingBytes),width:640,height:360,durationMs:4000,samples});if(track.mode!=="tracked_crop")throw Error("TRACK_PLAN");
  const expr=axis=>{let out=String(track.points.at(-1)[axis]);for(let i=track.points.length-2;i>=0;i--){const a=track.points[i],b=track.points[i+1],start=a.atMs/1000,end=b.atMs/1000;out="if(lt(t,"+end+"),"+a[axis]+"+("+ (b[axis]-a[axis]) +")*max(0,t-"+start+")/"+(end-start)+","+out+")"}return out};
  await ff(["-i",moving,"-vf","crop="+track.width+":"+track.height+":x='"+expr("x")+"':y='"+expr("y")+"',scale=720:1280,setsar=1","-map","0:v:0","-map","0:a:0","-c:v","libx264","-threads","1","-preset","veryfast","-crf","21","-c:a","aac","-pix_fmt","yuv420p","-movflags","+faststart",tracked]);
  const trackedBytes=await readFile(tracked),tp=await verifyVideoEditSource(trackedBytes,{includeMediaDetails:true,requireAudio:true});
  if(tp.width!==720||tp.height!==1280||Math.abs(tp.duration_ms-4000)>150)throw Error("TRACK_QC");
  let subjectFrames=0;for(let ms=0;ms<4000;ms+=250){const b=bounds(await frame(tracked,ms/1000,180,320),180,320);if(b.left<5||b.right>175||b.top<5||b.bottom>315||(b.left+b.right)/2<55||(b.left+b.right)/2>125)throw Error("TRACK_COVERAGE");subjectFrames++}
  const trackProof=await save("tracked-vertical",trackedBytes,"video/mp4");log("tracked_crop",{subjectFrames,width:tp.width,height:tp.height,durationMs:tp.duration_ms,syntheticColorTracking:true,private:true,paidRequests:0});
  // Bria contact sheet, exact synthetic MAGI-2 source and exact verified alpha artifact.
  const srcProof=check(await db.from("studio_video_edit_proofs").select("*").eq("asset_id",bria.asset_id).eq("user_id",owner).single(),"BRIA_SOURCE");
  if(srcProof.bytes!==1859199||srcProof.duration_ms!==4240||srcProof.sha256!==bria.source_sha256||srcProof.project_id!==project)throw Error("BRIA_SOURCE_SCOPE");
  const link=await signVerifiedStudioVideo(db,owner,slots[0].reservation_id,"magi2-customer-v1","download",origin),resp=await fetch(link.url,{redirect:"error",signal:AbortSignal.timeout(20000)});if(!resp.ok)throw Error("BRIA_SOURCE_DOWNLOAD");
  const original=Buffer.from(await resp.arrayBuffer());if(original.length!==1859199||sha(original)!==srcProof.sha256)throw Error("BRIA_SOURCE_HASH");
  const webm=await get("studio-video-edit-results",owner+"/"+project+"/bria-v3-fixture-1.webm",bria.output_proof.sha256,2000000),a=join(dir,"bria-source.mp4"),b=join(dir,"bria-output.webm");await writeFile(a,original,{mode:0o600});await writeFile(b,webm,{mode:0o600});
  const W=192,H=108,sheet=Buffer.alloc(W*3*H*3*3);
  for(let i=0;i<3;i++){
   const at=[.7,2.1,3.5][i],rgb=await frame(a,at,W,H),rgba=await frame(b,at,W,H,true);if(rgb.length!==W*H*3||rgba.length!==W*H*4)throw Error("ALPHA_FRAME");
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){const s=(y*W+x),alpha=rgba[s*4+3]/255,bg=((Math.floor(x/12)+Math.floor(y/12))%2)?200:100;
    for(let c=0;c<3;c++){sheet[((i*H+y)*W*3+x)*3+c]=rgb[s*3+c];sheet[((i*H+y)*W*3+W+x)*3+c]=Math.round(rgba[s*4+c]*alpha+bg*(1-alpha));sheet[((i*H+y)*W*3+W*2+x)*3+c]=Math.round(alpha*255);}
   }
  }
  const raw=join(dir,"contact.rgb"),jpg=join(dir,"contact.jpg");await writeFile(raw,sheet,{mode:0o600});await ff(["-f","rawvideo","-pixel_format","rgb24","-video_size",String(W*3)+"x"+String(H*3),"-i",raw,"-frames:v","1","-q:v","4","-threads","1",jpg]);const jpgBytes=await readFile(jpg);if(jpgBytes.length>100000)throw Error("REVIEW_SIZE");
  const briaReview=await save("bria-review",jpgBytes,"image/jpeg");
  // Only this explicitly generated, non-customer fixture is emitted as low-resolution review evidence.
  const encoded=jpgBytes.toString("base64"),parts=encoded.match(/.{1,3000}/g);for(const [i,part] of parts.entries())console.log("GROUP1_REVIEW_JPEG "+JSON.stringify({i,total:parts.length,part}));
  const receipt=await save("receipt",Buffer.from(JSON.stringify({version:1,sourceSha256:scope.sourceSha256,transcriptSha256:scope.transcriptSha256,clips,trackProof,subjectFrames,briaReview,semanticAI:false,semanticReviewRequired:true,paidRequests:0})),"application/json");
  log("complete",{clips:clips.length,subjectFrames,reviewSheet:true,receiptSha256:receipt.sha256,private:true,paidRequests:0,commercialReady:false});
 }finally{await rm(dir,{recursive:true,force:true})}
}
main().catch(e=>{console.error("GROUP1_MEDIA "+(/^[A-Z_]+$/.test(e.message)?e.message:e.code==="ERR_ASSERTION"?"ASSERTION":"REVIEW_REQUIRED"));process.exitCode=1});
