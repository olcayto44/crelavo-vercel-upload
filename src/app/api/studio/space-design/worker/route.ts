import {timingSafeEqual,createHash} from "node:crypto";
import {consumeSpaceQueueOnce} from "@/lib/space-design-queue-consumer.server";
import {spaceLocalProducers} from "@/lib/space-design-local-producers.server";
import {produceSpaceDesign} from "@/lib/space-design-generate.server";
import {resumeSpaceAnimationsOnce} from "@/lib/space-design-animation-resume.server";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=300;
export async function POST(req:Request){
 const secret=process.env.SPACE_DESIGN_SCHEDULER_SECRET;
 const hash=(s:string)=>createHash("sha256").update(s).digest();
 if(!secret||secret.length<43||!timingSafeEqual(hash(req.headers.get("authorization")||""),hash("Bearer "+secret)))return Response.json({error:"unauthorized"},{status:401});
 if(process.env.SPACE_DESIGN_WORKER_ENABLED!=="true")return Response.json({state:"disabled"});
 try{
 const lane=new URL(req.url).searchParams.get("lane")||"local";
 if(lane!=="local"&&lane!=="animation")return Response.json({error:"invalid_lane"},{status:400});
 if(lane==="animation"){if(process.env.SPACE_DESIGN_ANIMATION_POLL_ENABLED!=="true")return Response.json({state:"disabled"},{headers:{"Cache-Control":"no-store"}});return Response.json(await resumeSpaceAnimationsOnce(),{headers:{"Cache-Control":"no-store"}});}

 const result=await consumeSpaceQueueOnce({...spaceLocalProducers,...(process.env.SPACE_DESIGN_GENERATE_ENABLED==="true"?{generate:(job:{userId:string;jobId:string})=>produceSpaceDesign(job.userId,job.jobId)}:{})});
 return Response.json(result,{headers:{"Cache-Control":"no-store"}});
 }catch{return Response.json({error:"worker_review_required"},{status:503});}
}
// Disabled by default. Scheduler must be configured only after RPC and runtime tests.
