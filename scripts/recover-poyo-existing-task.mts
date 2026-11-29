import {createClient} from "@supabase/supabase-js";
import ffmpeg from "ffmpeg-static";
import {pollPoyoMagi} from "../src/lib/studio-agent/poyo-magi-central-video.ts";
import {preparePoyoMagiDelivery} from "../src/lib/studio-agent/poyo-magi-delivery.ts";
import {centralVideoPrivateStore} from "../src/lib/studio-agent/central-video-private-store.ts";
async function main(){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128"||process.env.STUDIO_POYO_TEST_ENABLED!=="true")return;
 const dbUrl="https://bwzxdxqgrgbsvndinmrv.supabase.co",job="5c85c1f7-9f88-4f68-b681-70f028a98ce3",task="499KC31YGKAMPVW0";
 const owner=process.env.STUDIO_POYO_TEST_USER_ID,key=process.env.POYO_API_KEY,dbKey=process.env.STUDIO_AGENT_TEST_SERVICE_KEY;
 if(process.env.STUDIO_POYO_TEST_DATABASE_URL!==dbUrl||process.env.STUDIO_POYO_TEST_JOB_ID!==job||!owner||!key||!dbKey||!ffmpeg)throw Error("recovery_configuration");
 const db=createClient(dbUrl,dbKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const q=await db.from("central_poyo_runs").select("task_id,state,proof").eq("job_id",job).eq("user_id",owner).eq("ordinal",0).maybeSingle();
 if(q.error)throw Error("recovery_journal");
 if(q.data?.state==="ready"&&q.data.task_id===task){console.log("POYO RECOVERY ALREADY READY");return;}
 if(q.data?.state!=="review"||q.data.task_id!==task||q.data.proof!==null)return;
 const result=await pollPoyoMagi(task,key,64);
 if(result.state!=="output")throw Error("recovery_provider_not_finished");
 const url=new URL(result.url);
 // Origin observed in the authenticated response for THIS task and also used on PoYo's official site.
 // No wildcard, no credential forwarding, no redirects; never allow user-supplied URL.
 if(url.origin!=="https://cdn.doculator.org"||url.username||url.password||url.hash||url.port)throw Error("recovery_origin_mismatch");
 const store=await centralVideoPrivateStore(db,50_000_000);
 console.log("POYO RECOVERY: existing task and provider receipt verified; checking video");
 const proof=await preparePoyoMagiDelivery({owner,job,ordinal:0},url.href,["https://cdn.doculator.org"],ffmpeg,store);
 console.log("POYO RECOVERY: decoded MP4 and private storage verified",JSON.stringify({width:proof.width,height:proof.height,duration:proof.durationSeconds,bytes:proof.byteLength,audio:proof.audioVerified}));
 const settled=await db.rpc("central_poyo_recover_verified",{p_user:owner,p_job:job,p_task:task,p_proof:{...proof,providerCredits:result.providerCredits}});
 if(settled.error)throw Error("recovery_settlement_unconfirmed");
 console.log("POYO RECOVERY RESULT",JSON.stringify({state:settled.data?.state,spent:settled.data?.spent}));
}
main().catch(e=>{const m=e instanceof Error?e.message:"";const safe=/^[a-z0-9_]{1,100}$/.test(m)?m:"delivery_verification_failed";console.log("POYO RECOVERY BLOCKED",safe);});
