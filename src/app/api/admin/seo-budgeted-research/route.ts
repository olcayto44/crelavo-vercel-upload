import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {batchKey} from "@/lib/seo-budgeted-research";
import {recoveryKey} from "@/lib/seo-budgeted-recovery";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com")return reply({error:"Production owner session required."},403);
 const access=await requireAdminPermission(req,"owner");if(!access.ok)return access.response;if(access.context.source!=="env-session")return reply({error:"Owner browser session required."},403);
 try{const r=await supabaseAdmin().from("platform_configs").select("key,value").or("key.like."+batchKey+":%,key.like."+recoveryKey+":%").limit(100);if(r.error)return reply({error:"Research unavailable."},503);
 const all=r.data??[],first=all.find(x=>x.key===batchKey+":dispatch")?.value??null,second=all.find(x=>x.key===recoveryKey+":dispatch")?.value??null;const rows=new Map<string,Record<string,unknown>>();for(const prefix of [batchKey,recoveryKey])for(const x of all.filter(x=>x.key.startsWith(prefix+":")&&!x.key.endsWith(":dispatch")&&!x.key.includes(":conversion:"))){const value=x.value;if(prefix===batchKey&&value.kind==="serp"&&value.state==="complete"&&value.evidence?.top?.some((r:{url?:string})=>typeof r.url==="string"&&/^https:\/\/(?:www\.)?google\.com\/goto\?/.test(r.url)))rows.set(x.key.slice(prefix.length+1),{...value,state:"redirects_unresolved",evidence:{...value.evidence,top:[]}});else rows.set(x.key.slice(prefix.length+1),value);} const values=[...rows.values()];return reply({ok:true,summary:first?{state:values.length===first.taskCount&&values.every(x=>x.state==="complete")?"complete":"partial",taskCount:first.taskCount,completed:values.filter(x=>x.state==="complete").length,actualKnownMicroUSD:(first.actualKnownMicroUSD??0)+(second?.actualKnownMicroUSD??0),unknownCostCount:(first.unknownCostCount??0)+(second?.unknownCostCount??0)}:null,rows:values});}catch{return reply({error:"Research unavailable."},503)}
}
