// Reuse the completed rehearsal service's existing test-only credentials.
import {spawnSync} from "node:child_process";
import {createClient} from "@supabase/supabase-js";
import {randomUUID} from "node:crypto";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const e=process.env;
if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||!uuid.test(e.MODEL_MEDIA_PILOT_USER_ID||"")||!e.MODEL_MEDIA_TEST_SERVICE_KEY||e.STUDIO_REUSE_REHEARSAL_MP4_FIXTURE!=="1")throw Error("ISOLATED_REHEARSAL_GUARD");
const env={PATH:e.PATH,HOME:e.HOME,NODE_ENV:"production",SUPABASE_URL:origin,SUPABASE_SERVICE_ROLE_KEY:e.MODEL_MEDIA_TEST_SERVICE_KEY,STUDIO_MP4_ISOLATED_FIXTURE:"1",STUDIO_MP4_FIXTURE_OWNER_ID:e.MODEL_MEDIA_PILOT_USER_ID};
const revision=e.RAILWAY_GIT_COMMIT_SHA||"";
if(!/^[a-f0-9]{40}$/.test(revision))throw Error("PINNED_REVISION_REQUIRED");
let delivery=null;
for(const script of ["scripts/studio-video-edit-source-proof-test.mjs","scripts/studio-mp4-runtime-test.mjs","scripts/studio-video-edit-special-media-test.mjs","scripts/studio-mp4-isolated-delivery-test.mjs"]){
 const result=spawnSync(process.execPath,[script],{env,encoding:"utf8",maxBuffer:2000000,timeout:240000});
 if(result.status!==0)throw Error("REHEARSAL_FIXTURE_FAILED:"+script);
 if(script.endsWith("isolated-delivery-test.mjs")){
  delivery=result.stdout.split("\n").map(line=>{try{return JSON.parse(line);}catch{return null;}}).find(x=>x?.mode==="isolated-fixture"&&x.pass===true&&x.signedDelivery===true);
  if(!delivery||!Number.isSafeInteger(delivery.sourceBytes)||!Number.isSafeInteger(delivery.outputBytes)||!Number.isFinite(delivery.duration))throw Error("FIXTURE_RESULT_MISSING");
 }
}
const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const result=await db.from("studio_media_fixture_receipts").insert({id:randomUUID(),revision,suite:"isolated-mp4-cloud-delivery-v1",source_bytes:delivery.sourceBytes,output_bytes:delivery.outputBytes,duration_ms:Math.round(delivery.duration*1000),signed_delivery:true,source_proof_passed:true,mp4_runtime_passed:true,special_media_passed:true,cleanup_passed:true}).select("id").single();
if(result.error||!result.data)throw Error("FIXTURE_RECEIPT_WRITE_FAILED");
console.log("PASS: isolated source, MP4, special media and private signed delivery fixture; receipt recorded; no paid provider or credit operation");
