const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const token="12345678-1234-1234-1234-123456789012",jobs=[1,2,3,4].map(i=>"12345678-1234-1234-1234-12345678901"+i),email="fixture@example.test",mail={recipient:email,mail_subject:"Fixture",mail_body:"Fixture",token};
let ready=false,consent=false,claims=0,legacy=0,sends=0,fail=false,updates=[];
const lib={uuid:v=>typeof v==="string"&&/^[a-f0-9-]{36}$/.test(v),validSpaceMail:v=>v===mail,readSpaceSuppressions:async()=>new Set(),spaceProviderConsent:async()=>consent,sendSpaceMail:async()=>{sends++;return fail?null:token}};
const db={rpc:async(name)=>{if(name==="b2b_space_dispatch_ready")return {data:true};if(name==="b2b_growth_worker_ready")return {data:ready};if(name==="prepare_b2b_reminders")return {data:0};if(name==="claim_b2b_email"){legacy++;return {data:[]}}if(name==="claim_b2b_growth_business"||name==="claim_b2b_growth_space"){const job=jobs[claims++];return {data:job?[{job}]:[]}}if(name==="read_b2b_email"||name==="read_b2b_space_email")return {data:[mail]};if(name==="b2b_reminder_gate")return {data:"original"};throw Error(name)},from:()=>({update(row){updates.push(row.state);return this},eq(){return this},select(){return this},single(){return {data:{id:token}}}})};
const mocks={"@/lib/supabase":{supabaseAdmin:()=>db},"@/lib/b2b-space-dispatch":lib,"@/lib/providers/env":{optionalProviderEnv:()=>"test-key",optionalEnv:()=>""},"@/lib/b2b-inbox":{businessInboxAddress:"business@crelavo.com"}};
const business=load("src/app/api/internal/b2b-email/route.ts",mocks),space=load("src/app/api/internal/b2b-space-email/route.ts",mocks);
async function main(){
 const vars={B2B_CENTRAL_SCHEDULER_ENABLED:"false",VERCEL_ENV:"production",CRON_SECRET:"fixture-secret-not-real-123456",B2B_EMAIL_ENABLED:"true",B2B_SPACE_EMAIL_ENABLED:"true",RESEND_B2B_READ_API_KEY:"test-read",RESEND_BUSINESS_TOPIC_ID:token,RESEND_SPACE_READ_API_KEY:"test-read",RESEND_SPACE_SEND_API_KEY:"test-send",RESEND_SPACE_TOPIC_ID:token,B2B_SPACE_FROM:"space@crelavo.com",B2B_SHARED_CAPACITY_ENABLED:"false"};
 const old={...process.env},previousFetch=global.fetch;Object.assign(process.env,vars);global.fetch=async()=>{throw Error("Network must not be used")};
 const req=(category)=>new Request("https://www.crelavo.com/api/internal/b2b-"+category,{headers:{authorization:"Bearer "+vars.CRON_SECRET}});
 try{
  assert.equal((await business.GET(req("email"))).status,200);assert.equal(legacy,1);assert.equal(claims,0);
  process.env.B2B_CENTRAL_SCHEDULER_ENABLED="true";
  assert.equal((await (await business.GET(req("email"))).json()).skipped,"central_scheduler_required");
  assert.equal((await (await space.GET(req("space-email"))).json()).skipped,"central_scheduler_required");assert.equal(legacy,1);assert.equal(claims,0);
  process.env.B2B_CENTRAL_SCHEDULER_ENABLED="false";
  process.env.B2B_SHARED_CAPACITY_ENABLED="true";
  assert.equal((await (await business.GET(req("email"))).json()).skipped,"shared_database_disabled");
  assert.equal((await (await space.GET(req("space-email"))).json()).skipped,"shared_database_disabled");assert.equal(claims,0);
  ready=true;assert.equal((await business.GET(req("email"))).status,200);assert.equal(claims,1);assert.deepEqual(updates,["blocked"]);assert.equal(sends,0);
  claims=0;updates=[];consent=true;
  const result=await (await space.GET(req("space-email"))).json();assert.equal(result.accepted,3);assert.equal(claims,3);assert.equal(sends,3);assert.deepEqual(updates,["accepted","accepted","accepted"]);
  claims=0;updates=[];fail=true;assert.equal((await space.GET(req("space-email"))).status,502);assert.equal(claims,1);assert.deepEqual(updates,["failed"]);
 }finally{global.fetch=previousFetch;for(const k of Object.keys(vars)){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]}}
 console.log("PASS worker route shared default-off, provider consent, bounded sequential claims and stop-on-error");
}
main().catch(e=>{console.error(e);process.exitCode=1});
