const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
let auth=false,spaceError=true,reads=0,policy=null,settings=null;
const day="2026-12-30";
const db={from(table){reads++; const q={state:"all",select(){return q},eq(k,v){if(k==="state")q.state=v;if(k==="send_day"||k==="research_day")assert.equal(v,day);return q},is(){return q},lte(){return q},neq(){return q},maybeSingle(){return Promise.resolve(table==="b2b_space_research_runs"&&spaceError?{error:{code:"42P01"},data:null}:{error:null,data:table==="b2b_research_automation"?{enabled:false}:table==="b2b_research_runs"?{status:"completed",requested:250}:table==="b2b_growth_capacity_policy"?policy:table.endsWith("_settings")?settings:null})},then(resolve){const count=(table==="b2b_space_companies"||table==="b2b_space_consent_status")&&spaceError?null:table==="b2b_email_queue"?({all:21,accepted:10,failed:2,blocked:3,reserved:6,pending:19}[q.state]):table==="b2b_email_consent"?12:4;return Promise.resolve({count,error:count===null?{code:"42P01"}:null}).then(resolve)}}; return q}};
const route=load("src/app/api/admin/b2b-capacity/route.ts",{
 "@/lib/b2b-resend-usage":{readResendUsage:async()=>({daily:{used:0,limit:100},monthly:{used:1,limit:3000},contacts:{used:0,limit:1000}})},
 "@/lib/admin-guard":{requireAdminPermission:async()=>auth?{ok:true,context:{source:"env-session"}}:{ok:false}},
 "@/lib/supabase":{supabaseAdmin:()=>db},
 "@/lib/providers/env":{optionalProviderEnv:()=>null},
 "@/lib/b2b-calendar":{researchDay:()=>day}
});
async function main(){
 const req=new Request("https://www.crelavo.com/api/admin/b2b-capacity");
 assert.equal((await route.GET(req)).status,403);assert.equal(reads,0);
 auth=true;
 let response=await route.GET(req),r=await response.json();
 assert.equal(response.headers.get("cache-control"),"private, no-store");
 assert.equal(r.target,2000);assert.equal(r.monthTarget,62000);
 assert.equal(r.business.mail.codeLimit,500);assert.equal(r.business.mail.remainingCodeSlots,479);
 assert.equal(r.business.mail.accepted,10);assert.equal(r.business.consented,12);assert.equal(r.business.research.data.requested,250);
 assert.equal(r.space.crm,null);assert.equal(r.space.research.verified,false);
 assert.equal(r.space.mail.implemented,false);assert.equal(r.space.mail.consented,null);
 assert.equal(r.provider.quotaVerified,false);assert.equal(r.provider.liveUsage.daily.limit,100);assert.equal(r.sharedDispatchImplemented,false);
 spaceError=false;r=await (await route.GET(req)).json();
 assert.equal(r.space.crm,4);assert.equal(r.space.mail.consented,4);assert.equal(r.space.research.verified,true);assert.equal(r.space.research.data,null);
 policy={business_limit:500,space_limit:0,provider_daily_limit:null,transactional_reserve:0,verified_at:null};settings={enabled:false};
 r=await (await route.GET(req)).json();assert.equal(r.sharedDispatchImplemented,true);assert.equal(r.provider.quotaVerified,false);assert.equal(r.space.mail.implemented,true);assert.equal(r.space.mail.enabled,false);
 const prev={...process.env};try{
 Object.assign(process.env,{B2B_SHARED_CAPACITY_ENABLED:"true",B2B_CENTRAL_SCHEDULER_ENABLED:"true",B2B_SPACE_EMAIL_ENABLED:"true"});
 policy={business_limit:1000,space_limit:1000,provider_daily_limit:2100,transactional_reserve:100,verified_at:new Date().toISOString()};settings={enabled:true};
 r=await (await route.GET(req)).json();assert.equal(r.provider.quotaVerified,true);assert.equal(r.business.mail.codeLimit,1000);assert.equal(r.space.mail.codeLimit,1000);assert.equal(r.centralReady,true);
 policy.verified_at=new Date(Date.now()-8*86400000).toISOString();r=await (await route.GET(req)).json();assert.equal(r.provider.quotaVerified,false);assert.equal(r.business.mail.codeLimit,0);assert.equal(r.space.mail.codeLimit,0);
 }finally{for(const k of ["B2B_SHARED_CAPACITY_ENABLED","B2B_CENTRAL_SCHEDULER_ENABLED","B2B_SPACE_EMAIL_ENABLED"]){if(prev[k]===undefined)delete process.env[k];else process.env[k]=prev[k]}}
 const source=fs.readFileSync("src/app/api/admin/b2b-capacity/route.ts","utf8");
 assert(!/export async function POST|\.insert\(|\.update\(|\.rpc\(|fetch\(/.test(source));
 const ui=fs.readFileSync("src/components/B2bWorkspace.tsx","utf8");
 assert(ui.includes("<B2bCapacityPanel"));
 console.log("PASS capacity targets, owner gate, read-only counters, partial failure and unverified quota");
}
main().catch(e=>{console.error(e);process.exitCode=1});


