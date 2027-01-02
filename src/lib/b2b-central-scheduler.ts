import {timingSafeEqual} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";

export const SCHEDULER_HEADER="x-crelavo-growth-lease";
const MARKETS=new Set(["TR","US","GB","DE","AE","QA","SG","CA"]);
export const isLeaseId=(value:unknown):value is string=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function schedulerAuthorized(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"",want="Bearer "+secret;
 return !!secret&&secret.length>=24&&Buffer.byteLength(want)===Buffer.byteLength(actual)&&timingSafeEqual(Buffer.from(want),Buffer.from(actual));
}
export function schedulerProduction(req:Request){
 if(process.env.VERCEL_ENV!=="production")return false;
 const origins=new Set(["https://www.crelavo.com","https://crelavo.com"]);
 for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL])if(host&&/^[a-z0-9.-]+\.vercel\.app$/i.test(host))origins.add("https://"+host.toLowerCase());
 return origins.has(new URL(req.url).origin);
}
// Legacy callers are unchanged while the central flag is off. When on, even a valid
// cron secret cannot bypass the central DB lease via either individual worker route.
export async function centralWorkerAllowed(req:Request){
 if(process.env.B2B_CENTRAL_SCHEDULER_ENABLED!=="true")return true;
 if(process.env.B2B_SHARED_CAPACITY_ENABLED!=="true"||!schedulerProduction(req))return false;
 const token=req.headers.get(SCHEDULER_HEADER);
 if(!isLeaseId(token))return false;
 const result=await supabaseAdmin().rpc("b2b_central_scheduler_lease_valid",{p_token:token});
 return !result.error&&result.data===true;
}
export function schedulerPlan(rows:unknown){
 if(!Array.isArray(rows)||rows.length!==MARKETS.size)throw Error("Incomplete schedule");
 const seen=new Set<string>();
 let open=0,space=0;
 for(const row of rows){
  if(!row||!MARKETS.has(row.market)||seen.has(row.market)||typeof row.window_open!=="boolean"||
    !Number.isSafeInteger(row.business_candidates)||row.business_candidates<0||
    !Number.isSafeInteger(row.space_candidates)||row.space_candidates<0)throw Error("Invalid schedule");
  seen.add(row.market);
  if(row.window_open){open++;space+=row.space_candidates;if(!Number.isSafeInteger(space))throw Error("Invalid count");}
 }
 // Business prepares eligible reminders inside its worker, so an open window alone
 // is sufficient to check it. Space requires an observed candidate; the worker
 // rechecks every candidate, quota, consent and opening before any real dispatch.
 return {openMarkets:open,business:open>0,space:space>0};
}

