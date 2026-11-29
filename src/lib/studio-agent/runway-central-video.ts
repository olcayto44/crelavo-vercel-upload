import {z} from "zod";
const uuid=z.string().uuid();
export const RunwayVideoInput=z.strictObject({model:z.literal("gen4.5"),prompt:z.string().trim().min(1).max(1000),duration:z.number().int().min(2).max(10),aspect:z.enum(["16:9","9:16"])});
export type RunwayVideoInput=z.infer<typeof RunwayVideoInput>;
export function runwayPayload(raw:unknown){const v=RunwayVideoInput.parse(raw);return {model:v.model,promptText:v.prompt,duration:v.duration,ratio:v.aspect==="16:9"?"1280:720":"720:1280"};}
const base="https://api.dev.runwayml.com/v1";
async function json(response:Response){
 const reader=response.body?.getReader();if(!reader)throw Error("empty_response");let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>65536)throw Error("provider_response_limit");chunks.push(r.value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function headers(key:string){if(!key.trim())throw Error("provider_key_required");return {"Authorization":"Bearer "+key,"X-Runway-Version":"2024-11-06","Content-Type":"application/json"};}
export async function submitRunwayVideo(raw:unknown,key:string,jobId:string,transport:typeof fetch=fetch){
 const payload=runwayPayload(raw);uuid.parse(jobId);
 // Never retry POST, even for timeouts or unparseable responses. The caller
 // must have persisted the claim before entering this function.
 const response=await transport(base+"/text_to_video",{method:"POST",headers:{...headers(key),"X-Runway-Tags":"crelavo-central-video"},redirect:"error",signal:AbortSignal.timeout(25000),body:JSON.stringify(payload)});
 if(!response.ok)throw Error("runway_submission_unconfirmed");
 const data=z.object({id:uuid}).parse(await json(response));
 return {provider:"runway" as const,model:"gen4.5" as const,taskId:data.id};
}
export async function pollRunwayVideo(rawId:string,key:string,transport:typeof fetch=fetch){
 const id=uuid.parse(rawId);
 const response=await transport(base+"/tasks/"+id,{method:"GET",headers:headers(key),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("runway_status_unconfirmed");
 const data=z.object({id:uuid,status:z.string(),output:z.array(z.string().max(4096)).max(8).optional()}).parse(await json(response));
 if(data.id!==id)throw Error("runway_task_mismatch");
 if(["PENDING","RUNNING","THROTTLED"].includes(data.status))return {state:"pending" as const};
 if(data.status==="SUCCEEDED"&&data.output?.length===1)return {state:"output" as const,url:data.output[0]};
 return {state:"review" as const};
}
