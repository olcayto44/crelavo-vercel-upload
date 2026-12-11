// Synthetic-only media review, no credit changes or customer authorization.
import {createHash,randomBytes} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {parseVerifiedResultSrt} from "../src/lib/studio-video-result-library.ts";
import {verifyObjectMask} from "./studio-object-mask-proof.mjs";
import {speechWindow,timingEvidence,montage} from "./studio-independent-media-evidence.mjs";
const exec=promisify(execFile),e=process.env,sha=b=>createHash("sha256").update(b).digest("hex"),gate="special_independent_media_pilot_v1",policy="independent-media-shadow-v1",model="gpt-6-luna";
const fixtures={
 subtitles:{id:"cb673132-9b8a-4f6c-b159-9af4b52b641d",source:"d6bb6c2d5e2d842be4481aa3da2406a6c73bee46c70c81d63d6fb7e883071ccd",result:"5aded6bd9f7f4f08adac4904dcf4420a441dcbba1fe34e34bf5594b8ff4e8b35",title:"Synthetic four edit acceptance only",duration:3008},
 background:{id:"54048bee-5bda-441c-a8be-5406608acf04",source:"d6bb6c2d5e2d842be4481aa3da2406a6c73bee46c70c81d63d6fb7e883071ccd",result:"0c79bf40d13cd4840ed63e3c883e798f6578ff893210d3a709fbdf97f28e6c85",title:"Synthetic four edit acceptance only",duration:3008},
 object:{id:"f19d0877-266f-4121-977d-a80300dd2cc9",source:"215b2eecd69210d2e3d25c9d364cdd338abb4d710d0b178219e4cbef81fa18f3",result:"5f3e8058946a71eff3eedbbc8e6a150dd5a84a9f82e10539f5bb1f7b324af9a9",title:"Synthetic object mask acceptance only",duration:2000,mask:"d56b364e6768da887625c4cc367bf22fe0743558f434ed3acac0bb23e0d819dc"}
};
const ok=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data;};
async function read(db,b,p,h){const x=ok(await db.storage.from(b).download(p),"PILOT_MEDIA_READ");if(x.size<1||x.size>50000000)throw Error("PILOT_MEDIA_SIZE");const data=Buffer.from(await x.arrayBuffer());if(sha(data)!==h)throw Error("PILOT_MEDIA_HASH");return data;}
async function fixture(db,op){
 const f=fixtures[op],r=ok(await db.from("studio_video_edit_reservations").select("*").eq("id",f.id).single(),"PILOT_MEDIA_RESERVATION");
 const a=ok(await db.from("studio_video_edit_artifacts").select("*").eq("reservation_id",f.id).single(),"PILOT_MEDIA_ARTIFACT");
 const p=ok(await db.from("studio_projects").select("title,user_id").eq("id",r.project_id).single(),"PILOT_MEDIA_PROJECT");
 const v=ok(await db.from("studio_video_edit_delivery_reviews").select("*").eq("reservation_id",f.id).single(),"PILOT_MEDIA_PRIOR_REVIEW");
 if(r.state!=="settled"||r.operation!==op||p.title!==f.title||p.user_id!==r.user_id||r.source_sha256!==f.source||a.sha256!==f.result||a.duration_ms!==f.duration||a.width!==640||a.height!==360||v.semantic_verified!==true||v.result_sha256!==f.result||v.source_sha256!==f.source)throw Error("PILOT_MEDIA_FIXTURE");
 const prefix=r.user_id+"/"+r.project_id+"/"+r.id+"/";
 return {f,source:await read(db,"studio-video-edit-transfer",prefix+f.source+".mp4",f.source),result:await read(db,"studio-video-edit-special-results",a.object_path,f.result),mask:f.mask?await read(db,"studio-video-edit-transfer",prefix+"mask-"+f.mask+".mp4",f.mask):null};
}
const ff=e.FFMPEG_PATH||"ffmpeg",common=["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe"];
async function frame(path,at,alpha=false){
 const fmt=alpha?"rgba":"rgb24",n=320*180*(alpha?4:3);
 const {stdout}=await exec(ff,[...common,...(alpha?["-f","matroska","-c:v","libvpx-vp9"]:["-f","mov"]),"-ss",String(at),"-i",path,"-map","0:V:0","-vf","scale=320:180:flags=bilinear,format="+fmt,"-frames:v","1","-threads","1","-pix_fmt",fmt,"-f","rawvideo","pipe:1"],{encoding:"buffer",timeout:12000,maxBuffer:300000});
 if(stdout.length!==n)throw Error("PILOT_MEDIA_FRAME");return stdout;
}
function backgroundPanels(rgba){
 const composite=Buffer.alloc(320*180*3),mask=Buffer.alloc(composite.length);
 for(let i=0,j=0;i<rgba.length;i+=4,j+=3){const a=rgba[i+3]/255;composite[j]=Math.round(rgba[i]*a+255*(1-a));composite[j+1]=Math.round(rgba[i+1]*a);composite[j+2]=Math.round(rgba[i+2]*a+255*(1-a));mask[j]=mask[j+1]=mask[j+2]=rgba[i+3];}
 return [composite,mask];
}
async function picture(x,op,variant){
 const dir=await mkdtemp(join(tmpdir(),"crelavo-visual-pilot-"));
 try{
 const src=join(dir,"source.mp4"),out=join(dir,op==="background"?"result.webm":"result.mp4"),mask=join(dir,"mask.mp4"),raw=join(dir,"montage.rgb"),png=join(dir,"montage.png");
 await writeFile(src,x.source,{mode:0o600});await writeFile(out,x.result,{mode:0o600});
 if(op==="object"){await writeFile(mask,x.mask,{mode:0o600});const proof=await verifyObjectMask(x.source,x.mask,{ffmpeg:ff,ffprobe:e.FFPROBE_PATH});if(proof.sourceSha!==x.f.source||proof.maskSha!==x.f.mask)throw Error("PILOT_MEDIA_MASK");}
 const rows=[];
 for(let i=0;i<3;i++){
 const t=x.f.duration/1000*(i+.5)/3,original=await frame(src,t);
 if(op==="background"){const panels=variant==="negative"?[original,Buffer.alloc(320*180*3,255)]:backgroundPanels(await frame(out,t,true));rows.push([original,...panels]);}
 else rows.push([original,await frame(mask,t),variant==="negative"?original:await frame(out,t)]);
 }
 await writeFile(raw,montage(rows),{mode:0o600});await exec(ff,[...common,"-f","rawvideo","-pixel_format","rgb24","-video_size","960x540","-i",raw,"-frames:v","1","-threads","1","-c:v","png","-y",png],{timeout:10000,maxBuffer:100000});
 const b=await readFile(png);if(b.length<32||b.length>1800000||b.readUInt32BE(0)!==0x89504e47)throw Error("PILOT_MEDIA_PNG");return b;
 }finally{await rm(dir,{recursive:true,force:true})}
}
async function timing(db){
 const k=gate+":timing",prior=await db.from("platform_configs").select("key").eq("key",k).maybeSingle();if(prior.error)throw Error("PILOT_MEDIA_STATE");if(prior.data)return;
 const x=await fixture(db,"subtitles"),cues=parseVerifiedResultSrt(x.result.toString("utf8"),x.f.duration);
 const dir=await mkdtemp(join(tmpdir(),"crelavo-timing-pilot-"));let pcm;
 try{const path=join(dir,"source.mp4");await writeFile(path,x.source,{mode:0o600});pcm=(await exec(ff,[...common,"-f","mov","-i",path,"-map","0:a:0","-vn","-ac","1","-ar","16000","-t","5","-f","s16le","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:200000})).stdout;}finally{await rm(dir,{recursive:true,force:true});}
 const window=speechWindow(pcm),evidence=timingEvidence(cues,window,x.f.duration/1000);
 const negative=timingEvidence([{start:2.5,end:3,text:"Video captions are ready"}],window,x.f.duration/1000);
 ok(await db.from("platform_configs").insert({key:k,value:{state:"completed",policy,fixture:x.f.id,sourceSha:x.f.source,resultSha:x.f.result,evidence,window,negativeRejected:negative.decision==="manual_review",semanticApproval:false,providerRequests:0,observedAt:new Date().toISOString()},description:"Local synthetic speech activity alignment; not independent word timestamps"}).select("key").single(),"PILOT_MEDIA_TIMING_WRITE");
}
export async function runIndependentMediaPilot(db){
 const g=await db.from("platform_configs").select("value").eq("key",gate).maybeSingle();if(g.error)throw Error("PILOT_MEDIA_CONFIG");
 const cfg=g.data?.value;if(!cfg||cfg.enabled!==true||cfg.mode!=="synthetic_media_only"||cfg.policy!==policy||cfg.visionCapMicroUSD!==10000||!(Date.parse(cfg.expiresAt)>Date.now()))return;
 const t=ok(await db.from("platform_configs").select("value").eq("key","special_independent_review_openai_pilot_v1:cb673132-9b8a-4f6c-b159-9af4b52b641d:dispatch").single(),"PILOT_MEDIA_TEXT");
 if(t.value.state!=="completed"||t.value.evidence?.exactWordAgreement!==true||t.value.evidence?.negativeRejected!==true)throw Error("PILOT_MEDIA_TEXT");
 for(const b of ["studio-video-edit-transfer","studio-video-edit-special-results"]){if(ok(await db.storage.getBucket(b),"PILOT_MEDIA_BUCKET").public!==false)throw Error("PILOT_MEDIA_PRIVATE");}
 await timing(db);
 // Only one new vision request per cron; exact fixture variants and one-use claims.
 for(const op of ["background","object"])for(const variant of ["positive","negative"]){
 const k=gate+":"+op+":"+variant,prior=await db.from("platform_configs").select("key").eq("key",k).maybeSingle();if(prior.error)throw Error("PILOT_MEDIA_STATE");if(prior.data)continue;
 // No more paid dispatches if a previous request is unresolved.
 const all=ok(await db.from("platform_configs").select("key,value").like("key",gate+":%"),"PILOT_MEDIA_STATE");
 const claims=all.filter(y=>/^special_independent_media_pilot_v1:(background|object):(positive|negative)$/.test(y.key));
 if(claims.some(y=>!all.some(z=>z.key===y.key+":dispatch"&&z.value?.state==="completed"&&z.value?.estimatedMicroUSD!==null&&z.value?.estimatedMicroUSD<=10000)))return;
 if(claims.length>=4)return;
 const x=await fixture(db,op),png=await picture(x,op,variant),token=randomBytes(32).toString("hex");
 const c=await db.from("platform_configs").insert({key:k,value:{state:"claimed",policy,model,fixture:x.f.id,sourceSha:x.f.source,resultSha:x.f.result,variant,imageSha:sha(png),tokenHash:sha(token),capMicroUSD:10000,expiresAt:new Date(Math.min(Date.parse(cfg.expiresAt),Date.now()+180000)).toISOString()},description:"One-use synthetic visual reviewer claim; no raw secret"}).select("key").single();if(c.error)return;
 try{const res=await fetch("https://www.crelavo.com/api/internal/independent-visual-review-pilot",{method:"POST",redirect:"error",headers:{Authorization:"Bearer "+token,"Content-Type":"image/png","Content-Length":String(png.length),"x-review-operation":op,"x-review-variant":variant},body:png,signal:AbortSignal.timeout(65000)});console.log("INDEPENDENT_MEDIA_BRIDGE_STATUS "+res.status);}catch{console.log("INDEPENDENT_MEDIA_BRIDGE_UNKNOWN");}
 return;
 }
}
