// Explicit read-only command. Never prints credentials or enables inference.
import {preflightFalVideoEdit} from "../src/lib/studio-video-edit-fal-preflight.ts";
const e=process.env;
if(e.MODEL_MEDIA_TEST_DATABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==e.MODEL_MEDIA_TEST_DATABASE_URL||e.STUDIO_REUSE_REHEARSAL_MP4_FIXTURE!=="1"||e.VERCEL_ENV==="production")throw Error("ISOLATED_REHEARSAL_REQUIRED");
try{
 const result=await preflightFalVideoEdit(e.FAL_KEY||"",e.FAL_BILLING_KEY||"",fetch,{...e,SUPABASE_URL:e.MODEL_MEDIA_TEST_DATABASE_URL});
 console.log(JSON.stringify(result));
}catch(error){console.error("Fal preflight: "+(/^[A-Z_0-9]+$/.test(error.message)?error.message:"REVIEW_REQUIRED"));process.exitCode=1;}
