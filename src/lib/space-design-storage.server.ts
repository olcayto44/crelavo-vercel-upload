import "server-only";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export async function storeSpaceArtifact(userId:string,jobId:string,bytes:Buffer){
 if(!uuid.test(userId)||!uuid.test(jobId)||bytes.length<16||bytes.length>100000000)throw Error("invalid_artifact");
 const db=supabaseAdmin();
 const {data:j,error}=await db.from("space_design_jobs").select("action,state,quality_approved").eq("id",jobId).eq("user_id",userId).maybeSingle();
 if(error||!j||j.state!=="claimed"||j.quality_approved!==true)throw Error("job_not_approved");
 const mime=j.action==="presentation"?"application/pdf":["transition","animation"].includes(j.action)?"video/mp4":["generate","hd","2k","4k"].includes(j.action)?"image/jpeg":null;
 if(!mime||!(mime==="application/pdf"?bytes.subarray(0,5).toString()==="%PDF-":mime==="video/mp4"?bytes.subarray(4,8).toString()==="ftyp":bytes[0]===255&&bytes[1]===216&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217))throw Error("artifact_format_mismatch");
 const bucket=await db.storage.getBucket("studio-final-private");
 if(bucket.error||bucket.data?.public!==false)throw Error("private_bucket_required");
 const sha=createHash("sha256").update(bytes).digest("hex"),path="space-design/"+userId+"/"+jobId+"/"+sha;
 const store=db.storage.from("studio-final-private");
 const uploaded=await store.upload(path,bytes,{contentType:mime,upsert:false,cacheControl:"0"});
 if(uploaded.error)throw Error("artifact_upload_failed");
 const readback=await store.download(path);
 if(readback.error||!readback.data||readback.data.size!==bytes.length||createHash("sha256").update(Buffer.from(await readback.data.arrayBuffer())).digest("hex")!==sha)throw Error("artifact_readback_failed");
 return {sha,path,mime,bytes:bytes.length};
}
// Internal worker helper. Upload does not capture credits or authorize delivery.
