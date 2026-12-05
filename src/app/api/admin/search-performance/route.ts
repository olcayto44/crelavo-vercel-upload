import {requireAdminPermission} from "@/lib/admin-guard";
import {noStoreJson} from "@/lib/security";
import {searchConsoleReport,searchCountryDetail,SearchReportError} from "@/lib/search-console-admin";
import {ga4PaidSearchTerms,ga4Marketing,GA4Error} from "@/lib/ga4-admin";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export async function GET(request:Request){
 const auth=await requireAdminPermission(request,"owner");if(!auth.ok)return auth.response;
 const p=new URL(request.url).searchParams,days=Number(p.get("days")??28),mode=p.get("mode")??"organic";
 if(![7,28,90].includes(days)||!["organic","paid","geo","cost","detail"].includes(mode))return noStoreJson({error:"invalid_report_request"},{status:400});
 try{return noStoreJson(mode==="detail"?await searchCountryDetail(days as 7|28|90,(p.get("country")??"").toLowerCase(),p.get("term")??""):mode==="geo"||mode==="cost"?await ga4Marketing(mode,days as 7|28|90):mode==="paid"?await ga4PaidSearchTerms(days as 7|28|90):await searchConsoleReport(days as 7|28|90))}
 catch(e){return noStoreJson({error:e instanceof SearchReportError||e instanceof GA4Error?e.code:"report_unavailable"},{status:e instanceof SearchReportError||e instanceof GA4Error?e.status:503})}
}
