import {requireAdminPermission} from "@/lib/admin-guard";
import {noStoreJson} from "@/lib/security";
import {ga4Realtime,ga4History,ga4MinuteTrend,ga4Advanced,ga4Paths,ga4TrafficQuality,parseGA4Range,GA4Error} from "@/lib/ga4-admin";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request){
 const auth=await requireAdminPermission(request,"owner");if(!auth.ok)return auth.response;
 const params=new URL(request.url).searchParams,mode=params.get("mode")??"live",day=params.get("days")??"7";
 if(!["live","history","minute","advanced","paths","quality"].includes(mode)||!["1","7","30"].includes(day))return noStoreJson({error:"invalid_report_request"},{status:400});
 try{
 const range=parseGA4Range(params.get("start"),params.get("end")),days=Number(day) as 1|7|30;
 return noStoreJson(mode==="quality"?await ga4TrafficQuality(days,(params.get("country")??"").toUpperCase()):mode==="live"?await ga4Realtime():mode==="minute"?await ga4MinuteTrend():mode==="advanced"?await ga4Advanced(days,fetch,range):mode==="paths"?await ga4Paths(days,fetch,range):await ga4History(days,fetch,range));
 }catch(e){return noStoreJson({source:"Google Analytics 4",error:e instanceof GA4Error?e.code:"report_unavailable"},{status:e instanceof GA4Error?e.status:503});}
}
