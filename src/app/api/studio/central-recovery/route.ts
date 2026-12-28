import {checkCentralDatabase} from "@/lib/studio-agent/central-database-readiness";
import {recoveryAuthorized,runCentralRecovery} from "@/lib/studio-agent/central-recovery-contract";
import {supabaseAdmin} from "@/lib/supabase";
import {runApprovedUpscaleStorageSetup} from "@/lib/studio-agent/upscale-storage-setup";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co"||new URL(request.url).origin!=="https://www.crelavo.com")return reply({ok:false},403);
 if(!recoveryAuthorized(request.headers.get("authorization"),process.env.CRELAVO_CENTRAL_RECOVERY_HASH))return reply({ok:false},401);
 try{const started=Date.now(),db=supabaseAdmin();const database=await checkCentralDatabase(db);
 if(!database.ok)return reply({ok:false,state:"database_unavailable",reason:database.reason,processed:0,paidDispatch:false,creditsChanged:false},503);
 if(new URL(request.url).searchParams.get("check")==="connection")return reply({ok:true,state:"connection_verified",databaseVerified:true,paidDispatch:false,creditsChanged:false});
 const result=await runCentralRecovery(db);if(result.ok&&Date.now()-started<10000){try{await runApprovedUpscaleStorageSetup(db)}catch{console.warn("upscale_storage_setup_review_required")}}return reply(result,result.ok?200:503)}catch{return reply({ok:false,code:"unconfirmed",paidDispatch:false},503)}
}
