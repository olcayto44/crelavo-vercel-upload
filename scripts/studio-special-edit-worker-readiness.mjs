// Read-only Railway preflight for the isolated special-edit adapter.
// Deliberately no provider calls, credit writes or automatic job approval.
import {createClient} from "@supabase/supabase-js";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {dispatchPreparedSpecialEdit,pollPreparedSpecialEdit} from "../src/lib/studio-video-edit-special-worker.ts";
const exec=promisify(execFile),e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
async function main(){
 if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.RAILWAY_SERVICE_NAME!=="model-media-worker"||!e.MODEL_MEDIA_TEST_SERVICE_KEY)throw Error("SPECIAL_RUNTIME_ISOLATED_SCOPE_REQUIRED");
 if(typeof dispatchPreparedSpecialEdit!=="function"||typeof pollPreparedSpecialEdit!=="function")throw Error("SPECIAL_RUNTIME_IMPORT_REQUIRED");
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 for(const [id,mimes] of [["studio-private",[]],["studio-video-edit-transfer",["video/mp4"]],["studio-video-edit-audio",["audio/wav"]],["studio-video-edit-results",["video/mp4","video/webm"]]]){
  const r=await db.storage.getBucket(id);if(r.error||r.data?.public!==false||!mimes.every(x=>r.data.allowed_mime_types?.includes(x)))throw Error("SPECIAL_RUNTIME_PRIVATE_STORAGE_REQUIRED");
 }
 const a=await db.from("studio_special_edit_attempts").select("id",{head:true,count:"exact"});
 const p=await db.from("studio_video_edit_proofs").select("asset_id",{head:true,count:"exact"});
 if(a.error||a.count!==0||p.error||!p.count)throw Error("SPECIAL_RUNTIME_EMPTY_QUEUE_OR_FIXTURE_REQUIRED");
 const claims=await db.rpc("studio_special_edit_claim",{p_id:"00000000-0000-4000-8000-000000000000",p_hash:"0".repeat(64)});
 if(claims.error||claims.data!==false)throw Error("SPECIAL_RUNTIME_CLAIM_FENCE_REQUIRED");
 await exec("ffmpeg",["-version"],{timeout:10000});await exec("ffprobe",["-version"],{timeout:10000});
 console.log(JSON.stringify({state:"special_edit_runtime_verified",adapterImported:true,privateBuckets:4,sourceProofs:p.count,queueRows:a.count,unapprovedClaimRejected:true,ffmpeg:true,providerCredentialsConfigured:!!e.FAL_KEY&&!!e.FAL_BILLING_KEY,providerRequests:0,walletWrites:0}));
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"SPECIAL_RUNTIME_REVIEW");process.exitCode=1;});
