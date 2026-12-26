import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {poyoStatusUrl,readPoyoVideoCandidate} from "./model-poyo-task-contract";
import {readSpaceExportOptions} from "./space-design-export-options.server";
import {validateSpaceAnimationVideo} from "./space-design-video-quality.server";
export async function readBoundAnimationResult(userId:string,jobId:string,apiKey:string){
 const db=supabaseAdmin();
 const options=await readSpaceExportOptions(userId,jobId);
 if(options.action!=="animation"||!apiKey)throw Error("animation_scope_denied");
 const task=await db.from("space_design_animation_tasks").select("provider_task_id").eq("job_id",jobId).single();
 if(task.error||!task.data?.provider_task_id)throw Error("task_missing");
 const id=task.data.provider_task_id;
 const status=await fetch(poyoStatusUrl(id),{headers:{Authorization:"Bearer "+apiKey},redirect:"error",signal:AbortSignal.timeout(30000),cache:"no-store"});
 if(!status.ok)throw Error("provider_status_unavailable");
 const candidate=readPoyoVideoCandidate(await status.json(),id);
 if(!candidate||candidate.reportedCredits===null)throw Error("terminal_result_unverified");
 const url=new URL(candidate.url);
 const hosts=(process.env.SPACE_DESIGN_POYO_RESULT_HOSTS||"").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);
 if(url.protocol!=="https:"||url.username||url.password||url.port||!hosts.includes(url.hostname.toLowerCase()))throw Error("result_host_not_approved");
 const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(90000),cache:"no-store"});
 if(!response.ok||!response.body)throw Error("result_download_failed");
 const reader=response.body.getReader(),chunks:Buffer[]=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>100000000)throw Error("result_too_large");chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 const bytes=Buffer.concat(chunks,total);
 const technical=await validateSpaceAnimationVideo(bytes,options.options.duration);
 return {bytes,technical,taskId:id,reportedCredits:candidate.reportedCredits};
}
// Only verified provider CDN hosts may be configured. No customer delivery or capture here;
// visual review, verified cost settlement and the worker's private artifact pipeline must pass.
