import {z} from "zod";
export type WebsiteUsageJournal=(operation:string,action:"start"|"metered"|"uncertain",ceiling:number,receipt?:Record<string,unknown>)=>Promise<void>;
export function createWebsiteUsageJournal(identity:{userId:string;productionId:string;planHash:string},rpc:(name:string,args:Record<string,unknown>)=>Promise<{data:unknown;error:unknown}>):WebsiteUsageJournal{
 const who=z.strictObject({userId:z.string().uuid(),productionId:z.string().uuid(),planHash:z.string().regex(/^[a-f0-9]{64}$/)}).parse(identity);
 return async(operation,action,ceiling,receipt={})=>{
 const result=await rpc("website_provider_usage_record",{p_user:who.userId,p_production:who.productionId,p_hash:who.planHash,p_operation:z.string().regex(/^(text-[12]|image-[a-z][a-z0-9-]{0,48})$/).parse(operation),p_action:action,p_ceiling:z.number().int().min(1).max(50000).parse(ceiling),p_receipt:receipt});
 if(result.error||result.data!==true)throw Error("website_usage_journal_unconfirmed");
 };
}
export async function withWebsiteUsage<T>(journal:WebsiteUsageJournal|undefined,operation:string,ceiling:number,invoke:()=>Promise<T>,receipt:(value:T)=>Record<string,unknown>){
 await journal?.(operation,"start",ceiling);
 try{
 const result=await invoke();
 const evidence=receipt(result);
 await journal?.(operation,"metered",ceiling,evidence);
 return result;
 }catch(error){
 try{await journal?.(operation,"uncertain",ceiling);}catch{/* retain claimed record if storage is unavailable */}
 throw error;
 }
}
