// Reuse only the two settled MAGI-2 test fixtures, without provider calls or credit changes.
const {createHash}=require("node:crypto"),assert=require("node:assert/strict"),{load:loadTs}=require("./studio-agent-test-loader.cjs");
const load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {signVerifiedStudioVideo}=load("src/lib/studio-agent/video-live-delivery.ts");
const {clippingVideoArgs}=load("src/lib/studio-clipping-scene-plan.ts");
const {mkdtemp,writeFile,readFile,rm}=require("node:fs/promises"),{tmpdir}=require("node:os"),{join}=require("node:path"),{promisify}=require("node:util"),exec=promisify(require("node:child_process").execFile);
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",tag="magi2-isolated-edit-source-v1";
const checked=(r,code)=>{if(r.error||r.data==null)throw Error(code);return r.data;};
const id=(reservation,suffix)=>{const h=createHash("sha256").update(tag+":"+reservation+":"+suffix).digest("hex");return h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-a"+h.slice(17,20)+"-"+h.slice(20,32)};
async function main(){
 const e=isolatedCustomerVideoEnvironment();
 if(!e||process.env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||process.env.CRELAVO_VIDEO_ISOLATED_EDIT_SOURCE_TEST!=="1")throw Error("fixture_guard");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);
 if(slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("fixture_gate");
 const p=checked(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"policy");
 if(p.enabled)throw Error("policy");
 const b=checked(await db.storage.getBucket("studio-private"),"bucket");if(b.public!==false)throw Error("bucket");
 const {verifyVideoEditSource,verifyOwnedVideoEditAsset}=await import("./studio-video-edit-source-proof.mjs");
 for(const s of slots){
  const owner=s.user_id,auth=await db.auth.admin.getUserById(owner);
  if(auth.error||auth.data.user?.email!=="magi2-customer-acceptance-"+s.slot+"@example.com"||!auth.data.user.email_confirmed_at||auth.data.user.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||auth.data.user.app_metadata?.fixture_slot!==s.slot)throw Error("fixture_identity");
  const a=checked(await db.from("studio_video_live_artifacts").select("sha256,byte_length").eq("reservation_id",s.reservation_id).eq("user_id",owner).single(),"artifact");
  const signed=await signVerifiedStudioVideo(db,owner,s.reservation_id,"magi2-customer-v1","download",origin);
  const response=await fetch(signed.url,{redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!response.ok||response.headers.get("content-type")?.split(";")[0]!=="video/mp4")throw Error("read");
  const bytes=Buffer.from(await response.arrayBuffer());
  const proof=await verifyVideoEditSource(bytes,{includeMediaDetails:true,requireAudio:true});
  if(proof.sha256!==a.sha256||proof.bytes!==a.byte_length)throw Error("source_identity");
  const project=id(s.reservation_id,"project"),asset=id(s.reservation_id,"asset"),object=owner+"/"+project+"/"+proof.sha256+".mp4";
  const existing=await db.from("studio_projects").select("user_id,category,settings").eq("id",project).maybeSingle();
  if(existing.error)throw Error("project_read");
  if(existing.data){if(existing.data.user_id!==owner||existing.data.category!=="video_tools"||existing.data.settings?.fixture!==tag)throw Error("project_conflict");}
  else checked(await db.from("studio_projects").insert({id:project,user_id:owner,category:"video_tools",title:"Isolated MAGI-2 editing source",status:"draft",settings:{fixture:tag}}).select("id").single(),"project_insert");
  const row=await db.from("studio_assets").select("user_id,project_id,object_path,byte_size,metadata").eq("id",asset).maybeSingle();
  if(row.error)throw Error("asset_read");
  if(row.data&&(row.data.user_id!==owner||row.data.project_id!==project||row.data.object_path!==object||Number(row.data.byte_size)!==proof.bytes||row.data.metadata?.fixture!==tag))throw Error("asset_conflict");
  const store=db.storage.from("studio-private");
  await store.upload(object,bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"});
  const readback=checked(await store.download(object),"readback");if(readback.size!==proof.bytes||createHash("sha256").update(Buffer.from(await readback.arrayBuffer())).digest("hex")!==proof.sha256)throw Error("readback");
  if(!row.data)checked(await db.from("studio_assets").insert({id:asset,user_id:owner,project_id:project,kind:"video",label:"Verified MAGI-2 MP4",bucket_id:"studio-private",object_path:object,content_type:"video/mp4",byte_size:proof.bytes,metadata:{fixture:tag}}).select("id").single(),"asset_insert");
  const saved=await verifyOwnedVideoEditAsset(db,owner,project,asset);
  assert.equal(saved.sha256,proof.sha256);
  checked(await db.from("studio_video_edit_proofs").upsert(saved,{onConflict:"asset_id"}).select("asset_id").single(),"proof_write");
  const dir=await mkdtemp(join(tmpdir(),"crelavo-short-fixture-"));
  try{
   const input=join(dir,"input.mp4"),output=join(dir,"short.mp4");
   await writeFile(input,bytes,{mode:0o600});
   await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-protocol_whitelist","file,pipe","-f","mov","-i",input,...clippingVideoArgs(true),"-c:v","libx264","-threads","1","-preset","veryfast","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart",output],{timeout:90000,maxBuffer:1000000});
   const short=await verifyVideoEditSource(await readFile(output),{requireAudio:true});
   assert.equal(short.width,720);assert.equal(short.height,1280);assert(Math.abs(short.duration_ms-proof.duration_ms)<=500);
   console.log("ISOLATED_EDIT_SOURCE "+JSON.stringify({slot:s.slot,privateSource:true,proofSaved:true,width:proof.width,height:proof.height,durationMs:proof.duration_ms,sourceBytes:proof.bytes,verticalClipWidth:short.width,verticalClipHeight:short.height,verticalAudio:true,paidRequests:0}));
  }finally{await rm(dir,{recursive:true,force:true})}
 }
}
main().catch(e=>{console.error("ISOLATED_EDIT_SOURCE "+(/^[a-z_]+$/.test(e.message)?e.message:"review_required"));process.exitCode=1});
