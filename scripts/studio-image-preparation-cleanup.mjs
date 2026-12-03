// Explicit owner/id cleanup only. No broad sweep; never process a prepared or active job.
import assert from "node:assert/strict";
import {createClient} from "@supabase/supabase-js";
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const owner=e.MODEL_MEDIA_PILOT_USER_ID||"",id=e.STUDIO_IMAGE_CLEANUP_PREPARATION_ID||"";
assert(e.VERCEL_ENV!=="production"&&e.MODEL_MEDIA_TEST_DATABASE_URL===origin&&e.MODEL_MEDIA_TEST_DATABASE_ORIGIN===origin&&e.STUDIO_IMAGE_CLEANUP_CONFIRMED==="1"&&uuid.test(owner)&&uuid.test(id)&&e.MODEL_MEDIA_TEST_SERVICE_KEY);
const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),bucket="studio-image-reference-prepared";
const info=await db.storage.getBucket(bucket);assert(!info.error&&info.data?.public===false);
const claim=await db.rpc("studio_image_preparation_cleanup_claim",{p_owner:owner,p_id:id});
if(claim.error)throw Error("CLEANUP_CLAIM_UNCONFIRMED");
if(!claim.data){console.log("No eligible failed preparation; nothing removed.");process.exit(0);}
const p=claim.data,source=owner+"/"+id+"/source.png",mask=owner+"/"+id+"/mask.png";
assert(p.owner===owner&&p.id===id&&p.sourcePath===source&&p.maskPath===mask);
const removed=await db.storage.from(bucket).remove([source,mask]);if(removed.error)throw Error("CLEANUP_REMOVE_UNCONFIRMED");
const finish=await db.rpc("studio_image_preparation_cleanup_finish",{p_owner:owner,p_id:id});assert(!finish.error&&finish.data===true,"CLEANUP_FINISH_UNCONFIRMED");
console.log("PASS exact failed preparation cleanup; no other files removed.");
