import {requireAdminPermission} from "@/lib/admin-guard";
import {noStoreJson} from "@/lib/security";
import {ga4Realtime,ga4History,GA4Error} from "@/lib/ga4-admin";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request){
 const auth=await requireAdminPermission(request,"owner");if(!auth.ok)return auth.response;
 const params=new URL(request.url).searchParams,mode=params.get("mode")??"live",day=params.get("days")??"7";
 if(!["live","history"].includes(mode)||!["1","7","30"].includes(day))return noStoreJson({error:"invalid_report_request"},{status:400});
 try{return noStoreJson(mode==="live"?await ga4Realtime():await ga4History(Number(day) as 1|7|30));}
 catch(e){return noStoreJson({source:"Google Analytics 4",error:e instanceof GA4Error?e.code:"report_unavailable"},{status:e instanceof GA4Error?e.status:503});}
}
