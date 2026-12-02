// Reuse the completed rehearsal service's existing test-only credentials.
import {spawnSync} from "node:child_process";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const e=process.env;
if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||!uuid.test(e.MODEL_MEDIA_PILOT_USER_ID||"")||!e.MODEL_MEDIA_TEST_SERVICE_KEY||e.STUDIO_REUSE_REHEARSAL_MP4_FIXTURE!=="1")throw Error("ISOLATED_REHEARSAL_GUARD");
const env={PATH:e.PATH,HOME:e.HOME,NODE_ENV:"production",SUPABASE_URL:origin,SUPABASE_SERVICE_ROLE_KEY:e.MODEL_MEDIA_TEST_SERVICE_KEY,STUDIO_MP4_ISOLATED_FIXTURE:"1",STUDIO_MP4_FIXTURE_OWNER_ID:e.MODEL_MEDIA_PILOT_USER_ID};
for(const script of ["scripts/studio-video-edit-source-proof-test.mjs","scripts/studio-mp4-runtime-test.mjs","scripts/studio-mp4-isolated-delivery-test.mjs"]){
 const result=spawnSync(process.execPath,[script],{env,stdio:"inherit",timeout:240000});
 if(result.status!==0)throw Error("REHEARSAL_FIXTURE_FAILED:"+script);
}
console.log("PASS: isolated reused rehearsal service MP4 runtime and private signed delivery; no paid provider or credit operation");
