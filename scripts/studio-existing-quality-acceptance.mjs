// Reuse completed synthetic production fixtures; no provider request or wallet write.
import {createClient} from "@supabase/supabase-js";
import {createHash} from "node:crypto";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
import {inspectEnhancementFidelity} from "./studio-special-quality-local.mjs";
const e=process.env,origin="https://yahegfagwxvixjnybkaw.supabase.co",fixture="four-edit-acceptance-20261211-v1",sha=b=>createHash("sha256").update(b).digest("hex");
const checked=(r,code)=>{if(r.error||!r.data)throw Error(code);return r.data};
async function main(){
 if(e.RAILWAY_SERVICE_NAME!=="model-media-worker"||e.LIVE_ACCEPTANCE_DATABASE_ORIGIN!==origin||!e.LIVE_ACCEPTANCE_SERVICE_KEY||process.argv[2]!=="quality-read-only")throw Error("QUALITY_SCOPE");
 const db=createClient(origin,e.LIVE_ACCEPTANCE_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const record=checked(await db.from("platform_configs").select("value").eq("key",fixture).single(),"QUALITY_BATCH");
 if(record.value?.state!=="completed"||record.value?.passed?.length!==4)throw Error("QUALITY_BATCH_SCOPE");
 const rows=checked(await db.from("studio_video_edit_reservations").select("id,user_id,project_id,source_sha256").eq("operation","enhance").eq("state","settled").order("created_at",{ascending:false}).limit(20),"QUALITY_ROWS");
 let r;
 for(const row of rows){const u=await db.auth.admin.getUserById(row.user_id);if(!u.error&&u.data.user?.email===fixture+"@example.com"&&u.data.user.app_metadata?.crelavo_fixture===fixture){if(r)throw Error("QUALITY_FIXTURE_MULTIPLE");r=row;}}
 if(!r)throw Error("QUALITY_FIXTURE_MISSING");
 const a=checked(await db.from("studio_video_edit_artifacts").select("sha256,bytes,object_path").eq("reservation_id",r.id).single(),"QUALITY_RESULT");
 const p=r.user_id+"/"+r.project_id+"/"+r.id+"/";
 if(a.object_path!==p.slice(0,-1)+".mp4")throw Error("QUALITY_PATH");
 const read=async(bucket,path)=>{const b=checked(await db.storage.getBucket(bucket),"QUALITY_BUCKET");if(b.public!==false)throw Error("QUALITY_PRIVATE");const blob=checked(await db.storage.from(bucket).download(path),"QUALITY_DOWNLOAD");if(blob.size>50000000||blob.size<32)throw Error("QUALITY_SIZE");return Buffer.from(await blob.arrayBuffer());};
 const source=await read("studio-video-edit-transfer",p+r.source_sha256+".mp4"),result=await read("studio-video-edit-special-results",a.object_path);
 if(sha(source)!==r.source_sha256||sha(result)!==a.sha256||result.length!==Number(a.bytes))throw Error("QUALITY_HASH");
 const x=await verifyVideoEditSource(source,{includeMediaDetails:true}),y=await verifyVideoEditSource(result,{includeMediaDetails:true});
 if(x.width!==y.width||x.height!==y.height||Math.abs(x.duration_ms-y.duration_ms)>150||x.hasAudio!==y.hasAudio)throw Error("QUALITY_GEOMETRY");
 const test=await inspectEnhancementFidelity(source,result,x);
 console.log(JSON.stringify({state:"quality_existing_fixture_readback",decision:test.decision,policy:test.policy,geometry:true,privateReadback:true,frames:test.frames?.length??0,audio:test.audio?.pass??null,reason:test.reason??null,measurements:test.frames?.map(f=>({ssim:f.ssim,mae:f.mae,sourceDetail:f.sourceDetail,detailRatio:f.detailRatio,colorMae:f.colorMae})),providerRequests:0,walletWrites:0}));
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"QUALITY_READ_ONLY_REVIEW");process.exitCode=1});
