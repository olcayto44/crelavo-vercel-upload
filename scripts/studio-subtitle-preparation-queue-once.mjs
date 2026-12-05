// Test-only bounded queue runner. No paid dispatch, no automatic retries.
import {createClient} from "@supabase/supabase-js";
import {spawnSync} from "node:child_process";
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const owner=e.STUDIO_VIDEO_EDIT_FIXTURE_OWNER_ID,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if(e.VERCEL_ENV==="production"||e.SUPABASE_URL!==origin||e.STUDIO_SUBTITLE_PREP_TEST_ENABLED!=="1"||e.STUDIO_SUBTITLE_QUEUE_TEST_ENABLED!=="1"||!uuid.test(owner||"")||!e.SUPABASE_SERVICE_ROLE_KEY)throw Error("ISOLATED_SUBTITLE_QUEUE_REQUIRED");
const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const checked=(r,label)=>{if(r.error)throw Error(label);return r.data;};
const pending=checked(await db.from("studio_subtitle_preparation_jobs").select("id").eq("user_id",owner).eq("state","preparing").limit(1),"QUEUE_REVIEW_UNAVAILABLE");
// Ambiguous or interrupted jobs need review. Do not clear claims or rerun them.
if(pending.length){console.log(JSON.stringify({state:"preparation_review_required",processed:0,paidDispatch:false}));process.exit(0);}
const jobs=checked(await db.from("studio_subtitle_preparation_jobs").select("id,project_id,asset_id,source_sha256,duration_ms").eq("user_id",owner).eq("state","queued").order("created_at",{ascending:true}).order("id",{ascending:true}).limit(1),"QUEUE_UNAVAILABLE");
if(!jobs.length){console.log(JSON.stringify({state:"idle",processed:0,paidDispatch:false}));process.exit(0);}
const j=jobs[0];
if(![j.id,j.project_id,j.asset_id].every(x=>uuid.test(x))||!Number.isSafeInteger(j.duration_ms)||j.duration_ms<1||j.duration_ms>(e.STUDIO_SUBTITLE_LONG_TEST_ENABLED==="1"?600000:30500)||!/^[a-f0-9]{64}$/.test(j.source_sha256))throw Error("QUEUE_INPUT_REVIEW");
const child=spawnSync(process.execPath,["scripts/studio-subtitle-preparation-worker.mjs"],{env:{PATH:e.PATH,HOME:e.HOME,NODE_ENV:"production",SUPABASE_URL:origin,SUPABASE_SERVICE_ROLE_KEY:e.SUPABASE_SERVICE_ROLE_KEY,STUDIO_SUBTITLE_PREP_TEST_ENABLED:"1",STUDIO_VIDEO_EDIT_FIXTURE_OWNER_ID:owner,STUDIO_SUBTITLE_PREPARATION_JOB_ID:j.id,...(e.STUDIO_SUBTITLE_LONG_TEST_ENABLED==="1"?{STUDIO_SUBTITLE_LONG_TEST_ENABLED:"1"}:{}),...(e.FFMPEG_PATH?{FFMPEG_PATH:e.FFMPEG_PATH}:{}),...(e.FFPROBE_PATH?{FFPROBE_PATH:e.FFPROBE_PATH}:{})},encoding:"utf8",timeout:j.duration_ms>30500?600000:180000,maxBuffer:200000});
const after=checked(await db.from("studio_subtitle_preparation_jobs").select("state").eq("id",j.id).eq("user_id",owner).single(),"QUEUE_RESULT_UNAVAILABLE");
if(child.status!==0||after.state!=="prepared"){console.log(JSON.stringify({state:"preparation_review_required",processed:0,observedState:after.state,paidDispatch:false}));process.exitCode=1;}
else console.log(JSON.stringify({state:"prepared",processed:1,paidDispatch:false}));
