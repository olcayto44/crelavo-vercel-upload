import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {z} from "zod";
const presentation=z.object({brandName:z.string().max(100),logoId:z.string().regex(/^[a-f0-9]{64}$/).optional(),sourceJobIds:z.array(z.string().uuid()).min(1).max(24),language:z.enum(["en","tr","de","fr","es","ar","zh"])}).strict();
const animation=z.object({duration:z.union([z.literal(5),z.literal(10),z.literal(15)])}).strict();
const transition=z.object({direction:z.enum(["left","right"])}).strict();
export async function readSpaceExportOptions(userId:string,jobId:string){
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("action,state").eq("id",jobId).eq("user_id",userId).single();
 if(job.error||job.data?.state!=="claimed")throw Error("export_not_claimed");
 const result=await db.from("space_design_export_options").select("options").eq("job_id",jobId).single();
 if(result.error||!result.data)throw Error("export_options_unavailable");
 if(job.data.action==="presentation")return {action:"presentation" as const,options:presentation.parse(result.data.options)};
 if(job.data.action==="transition")return {action:"transition" as const,options:transition.parse(result.data.options)};
 if(job.data.action==="animation")return {action:"animation" as const,options:animation.parse(result.data.options)};
 throw Error("unsupported_export");
}
// No defaults or mutable client parameters are accepted after reservation.
