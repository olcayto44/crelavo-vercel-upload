import {verifyOwnedVideoEditAsset} from "./studio-video-edit-source-proof.mjs";
export async function runUpscaleSourceQueue(db){
 const r=await db.rpc("studio_upscale_source_claim");if(r.error||!r.data)throw Error("SOURCE_QUEUE_READ");
 const j=r.data;if(j.state==="closed"||j.state==="idle")return j.state;
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(j.state!=="claimed"||![j.id,j.owner,j.project,j.asset,j.token].every(x=>typeof x==="string"&&uuid.test(x)))throw Error("SOURCE_QUEUE_SCOPE");
 let proof=null;
 try{proof=await verifyOwnedVideoEditAsset(db,j.owner,j.project,j.asset,{ffmpeg:process.env.FFMPEG_PATH,ffprobe:process.env.FFPROBE_PATH});if(proof.duration_ms>5000)proof=null;}catch{}
 const settle=async(p)=>db.rpc("studio_upscale_source_finish",{p_id:j.id,p_token:j.token,p_proof:p});
 const f=await settle(proof);if(f.error)throw Error("SOURCE_FINISH_FAILED");
 if(f.data!==true){const denied=await settle(null);if(denied.error||denied.data!==true)throw Error("SOURCE_REVIEW_REQUIRED");return "rejected";}
 return proof?"verified":"rejected";
}
