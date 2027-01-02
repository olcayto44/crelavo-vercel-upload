const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const markets=["TR","US","GB","DE","AE","QA","SG","CA"];
let rows=markets.map(market=>({market,window_open:false,business_candidates:0,space_candidates:0}));
let calls=[],active=null,ready=false,failWorker=false,dbFail=false,quotaLow=false,quotaError=false,usageCalls=0;
const db={from(table){assert.equal(table,"b2b_growth_capacity_policy");return {select(){return this},eq(){return this},maybeSingle(){return {data:{transactional_reserve:100}}}}},rpc:async(name,args)=>{
 if(dbFail)throw Error("fixture DB unavailable");
 if(name==="b2b_central_scheduler_acquire"){if(!ready||active)return {data:false};active=args.p_token;return {data:true};}
 if(name==="b2b_central_scheduler_lease_valid")return {data:ready&&active===args.p_token};
 if(name==="b2b_central_scheduler_release"){if(active===args.p_token){active=null;return {data:true}}return {data:false}}
 if(name==="b2b_growth_schedule_snapshot")return {data:rows};
 throw Error(name);
}};
const mock={"@/lib/supabase":{supabaseAdmin:()=>db}};
const helper=load("src/lib/b2b-central-scheduler.ts",mock);
const worker=name=>async req=>{
 assert.equal(await helper.centralWorkerAllowed(req),true);
 calls.push(name);
 return new Response(null,{status:failWorker?503:200});
};
const route=load("src/app/api/internal/b2b-central-scheduler/route.ts",{...mock,"@/lib/b2b-central-scheduler":helper,"../b2b-email/route":{GET:worker("business")},"../b2b-space-email/route":{GET:worker("space")}});
async function main(){
 const vars={VERCEL_ENV:"production",VERCEL_URL:"fixture-production.vercel.app",VERCEL_PROJECT_PRODUCTION_URL:"fixture-main.vercel.app",RESEND_B2B_READ_API_KEY:"fixture-usage-key",CRON_SECRET:"fixture-only-not-a-real-secret",B2B_CENTRAL_SCHEDULER_ENABLED:"false",B2B_SHARED_CAPACITY_ENABLED:"true",B2B_EMAIL_ENABLED:"true",B2B_SPACE_EMAIL_ENABLED:"true"};
 const old={...process.env},previousFetch=global.fetch;Object.assign(process.env,vars);global.fetch=async(url,init)=>{usageCalls++;assert.equal(url,"https://api.resend.com/usage");assert.equal(init.method,"GET");assert.equal(init.headers.Authorization,"Bearer fixture-usage-key");if(quotaError)return new Response(null,{status:403});const resets_at=new Date(Date.now()+86400000).toISOString();return Response.json({object:"usage",emails:{daily:{used:0,limit:quotaLow?100:null,sent:0,received:0,resets_at},monthly:{used:1,limit:50000,sent:1,received:0,resets_at}},contacts:{used:0,limit:1000}})};
 const req=(host="www.crelavo.com",secret=vars.CRON_SECRET)=>new Request("https://"+host+"/api/internal/b2b-central-scheduler",{headers:{authorization:"Bearer "+secret}});
 const invoke=async()=>{let r=await route.GET(req());return {status:r.status,body:await r.json()}};
 try{
  assert.equal((await route.GET(req(undefined,"wrong"))).status,401);
  assert.equal((await route.GET(req("preview.vercel.app"))).status,403);assert.equal((await route.GET(req("fixture-production.vercel.app"))).status,200);assert.equal((await route.GET(req("fixture-main.vercel.app"))).status,200);
  assert.equal((await invoke()).body.skipped,"disabled");
  assert.equal(await helper.centralWorkerAllowed(req()),true);
  process.env.B2B_CENTRAL_SCHEDULER_ENABLED="true";
  assert.equal(await helper.centralWorkerAllowed(req()),false);
  assert.equal((await invoke()).body.skipped,"lease_or_database_disabled");assert.deepEqual(calls,[]);
  ready=true;
  assert.deepEqual((await invoke()).body.ran,[]);assert.equal(active,null);
  rows[0]={...rows[0],window_open:true,space_candidates:1};
  quotaLow=true;assert.equal((await invoke()).body.reason,"provider_quota_unconfirmed_or_low");assert.deepEqual(calls,[]);assert.equal(active,null);
  quotaLow=false;quotaError=true;assert.equal((await invoke()).status,503);assert.deepEqual(calls,[]);assert.equal(active,null);quotaError=false;
  assert.deepEqual((await invoke()).body.ran,["business","space"]);assert.deepEqual(calls,["business","space"]);assert.equal(active,null);
  calls=[];let results=await Promise.all([invoke(),invoke()]);
  assert.equal(results.filter(x=>x.body.skipped==="lease_or_database_disabled").length,1);
  assert.deepEqual(calls,["business","space"]);
  calls=[];failWorker=true;assert.equal((await invoke()).status,503);assert.deepEqual(calls,["business"]);assert.equal(active,null);
  failWorker=false;calls=[];rows=[...rows.slice(0,7),rows[0]];
  assert.equal((await invoke()).status,503);assert.deepEqual(calls,[]);assert.equal(active,null);
  dbFail=true;assert.equal((await invoke()).status,503);
  assert.deepEqual(calls,[]);assert(usageCalls>0);
 }finally{global.fetch=previousFetch;for(const k of Object.keys(vars)){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]}}
 console.log("PASS central scheduler: authentication, default-off, valid lease, local windows, duplicate tick, stop on worker error, malformed/failed DB; mocked workers only");
}
main().catch(e=>{console.error(e);process.exitCode=1});

