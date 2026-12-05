// Isolated proof only. No credit operations or provider dispatch.
import {createClient} from "@supabase/supabase-js";
import {verifySubtitleSource} from "./studio-subtitle-source-proof.mjs";
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const owner=e.STUDIO_VIDEO_EDIT_FIXTURE_OWNER_ID,[projectId,assetId]=process.argv.slice(2);
if(e.VERCEL_ENV==="production"||e.SUPABASE_URL!==origin||e.STUDIO_SUBTITLE_LONG_TEST_ENABLED!=="1"||![owner,projectId,assetId].every(x=>uuid.test(x||""))||!e.SUPABASE_SERVICE_ROLE_KEY)throw Error("ISOLATED_LONG_SUBTITLE_PROOF_REQUIRED");
const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const checked=(r,l)=>{if(r.error||r.data==null)throw Error(l);return r.data;};
const project=checked(await db.from("studio_projects").select("id").eq("id",projectId).eq("user_id",owner).in("category",["video_tools","video_clipping"]).single(),"PROJECT_SCOPE");
const assetQuery=()=>db.from("studio_assets").select("id,object_path,byte_size").eq("id",assetId).eq("project_id",project.id).eq("user_id",owner).eq("kind","video").eq("bucket_id","studio-private").eq("content_type","video/mp4");
const a=checked(await assetQuery().single(),"ASSET_SCOPE"),size=Number(a.byte_size);
if(!a.object_path.startsWith(owner+"/"+projectId+"/")||!Number.isSafeInteger(size)||size<32||size>90000000)throw Error("SOURCE_SCOPE");
if(checked(await db.storage.getBucket("studio-private"),"BUCKET").public!==false)throw Error("PRIVATE_BUCKET_REQUIRED");
const blob=checked(await db.storage.from("studio-private").download(a.object_path),"SOURCE_DOWNLOAD");
if(blob.size!==size)throw Error("SOURCE_SIZE_CHANGED");
const proof=await verifySubtitleSource(Buffer.from(await blob.arrayBuffer()),{ffmpeg:e.FFMPEG_PATH,ffprobe:e.FFPROBE_PATH});
if(proof.durationMs<=30500)throw Error("USE_SHORT_SOURCE_PROOF");
const current=checked(await assetQuery().eq("object_path",a.object_path).eq("byte_size",size).single(),"SOURCE_CHANGED");
const record={asset_id:current.id,user_id:owner,project_id:projectId,object_path:a.object_path,sha256:proof.sha256,bytes:proof.bytes,duration_ms:proof.durationMs,width:proof.width,height:proof.height,proof_version:1};
const saved=await db.from("studio_subtitle_source_proofs").insert(record);
if(saved.error){if(saved.error.code!=="23505")throw Error("PROOF_WRITE");const old=checked(await db.from("studio_subtitle_source_proofs").select("sha256,bytes,duration_ms,object_path").eq("asset_id",assetId).eq("user_id",owner).eq("project_id",projectId).single(),"PROOF_REVIEW");if(old.sha256!==record.sha256||Number(old.bytes)!==size||old.duration_ms!==record.duration_ms||old.object_path!==record.object_path)throw Error("PROOF_CHANGED_REVIEW");}
console.log(JSON.stringify({ok:true,durationMs:proof.durationMs,width:proof.width,height:proof.height,paidVideoEditEligible:false}));
