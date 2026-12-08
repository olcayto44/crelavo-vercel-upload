import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {noStoreJson} from "@/lib/security";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const auth=await requireAdminPermission(req,"growth");if(!auth.ok)return auth.response;
 const since=new Date(Date.now()-86400000*7).toISOString();
 const r=await supabaseAdmin().from("analytics_events").select("path,occurred_at,metadata").eq("event_name","page_not_found").gte("occurred_at",since).order("occurred_at",{ascending:false}).limit(1001);
 if(r.error)return noStoreJson({ok:false,error:"404 report unavailable"},{status:503});
 const rows=r.data??[],group=new Map<string,{path:string;views:number;lastSeen:string;sources:string[]}>();
 for(const v of rows.slice(0,1000)){if(v.metadata?.kind!=="client_not_found"||typeof v.path!=="string")continue;const item=group.get(v.path)||{path:v.path,views:0,lastSeen:v.occurred_at,sources:[] as string[]};item.views++;const s=v.metadata?.source;if(typeof s==="string"&&/^[a-z0-9.-]{1,253}$/.test(s)&&item.sources.length<8&&!item.sources.includes(s))item.sources.push(s);group.set(v.path,item)}
 return noStoreJson({ok:true,days:7,truncated:rows.length>1000,rows:[...group.values()].sort((a,b)=>b.views-a.views).slice(0,100)});
}