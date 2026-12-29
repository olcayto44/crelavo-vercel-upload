import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {optionalProviderEnv} from "@/lib/providers/env";
import {researchDay} from "@/lib/b2b-calendar";
import {growthCapacity,totalEmailTarget,capacityForDays} from "@/lib/b2b-growth-plan";

export const runtime="nodejs",dynamic="force-dynamic",maxDuration=30;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
type CountResult={count:number|null;error:unknown};
async function count(read:()=>PromiseLike<CountResult>):Promise<number|null>{
 try{const r=await read();return !r.error&&typeof r.count==="number"&&Number.isSafeInteger(r.count)&&r.count>=0?r.count:null;}catch{return null;}
}
async function record<T>(read:()=>PromiseLike<{data:T|null;error:unknown}>):Promise<{verified:boolean;data:T|null}>{
 try{const r=await read();return {verified:!r.error,data:r.error?null:r.data};}catch{return {verified:false,data:null};}
}
export async function GET(req:Request){
 const auth=await requireAdminPermission(req,"owner");
 if(!auth.ok||auth.context.source!=="env-session")return reply({error:"Sahip oturumu gerekli."},403);
 const day=researchDay(),days=new Date(Date.UTC(Number(day.slice(0,4)),Number(day.slice(5,7)),0)).getUTCDate();
 const db=(()=>{try{return supabaseAdmin()}catch{return null}})();
 // Independent read-only probes: an unavailable Space table must not hide Business.
 const [businessRun,spaceRun,businessCrm,spaceCrm,spaceConsented,consented,automation,used,accepted,failed,blocked,reserved,pending]=await Promise.all([
  record(()=>db!.from("b2b_research_runs").select("status,requested").eq("research_day",day).maybeSingle()),
  record(()=>db!.from("b2b_space_research_runs").select("status,requested,received,qualified,added").eq("research_day",day).maybeSingle()),
  count(()=>db!.from("b2b_sales_companies").select("company_key",{count:"exact",head:true})),
  count(()=>db!.from("b2b_space_companies").select("company_key",{count:"exact",head:true})),
  count(()=>db!.from("b2b_space_consent_status").select("email",{count:"exact",head:true}).eq("status","recorded")),
  count(()=>db!.from("b2b_email_consent").select("email,b2b_sales_companies!inner(stage)",{count:"exact",head:true}).is("revoked_at",null).lte("consent_at",new Date().toISOString()).neq("b2b_sales_companies.stage","do_not_contact")),
  record<{enabled:boolean}>(()=>db!.from("b2b_research_automation").select("enabled").eq("id",1).maybeSingle()),
  ...(["all","accepted","failed","blocked","reserved","pending"] as const).map(state=>count(()=>{
   const q=db!.from("b2b_email_queue").select("id",{count:"exact",head:true});
   if(state!=="pending")q.eq("send_day",day);
   if(state!=="all")q.eq("state",state);
   return q;
  }))
 ]);
 const businessLimit=500; // Existing claim_b2b_email SQL contract, not a verified Resend quota.
 return reply({day,target:totalEmailTarget,monthDays:days,monthTarget:capacityForDays(days).email,
  provider:{keyConfigured:Boolean(optionalProviderEnv("resend")),quotaVerified:false,cronConfigured:(process.env.CRON_SECRET?.trim().length??0)>=24},
  business:{target:growthCapacity.business,research:businessRun,crm:businessCrm,consented,automation:automation.data?.enabled??null,
   mail:{enabled:process.env.B2B_EMAIL_ENABLED==="true",codeLimit:businessLimit,used,accepted,failed,blocked,reserved,pending,
    remainingCodeSlots:typeof used==="number"?Math.max(0,businessLimit-used):null}},
  space:{target:growthCapacity.space,research:spaceRun,crm:spaceCrm,automation:process.env.B2B_SPACE_RESEARCH_ENABLED==="true",
   mail:{implemented:false,enabled:false,codeLimit:0,consented:spaceConsented}},
  sharedDispatchImplemented:false
 });
}
