const assert=require("node:assert/strict");
const {load}=require("./studio-agent-test-loader.cjs");
const research=load("src/lib/b2b-research.ts");
const companies=new Map(),calls=[];
let run,legacy=false;
const db={
 from(table){
   if(table==="b2b_sales_companies")return {upsert(rows,opts){
     assert.deepEqual(opts,{onConflict:"company_key",ignoreDuplicates:true});
     const data=rows.filter(r=>!companies.has(r.company_key));
     data.forEach(r=>companies.set(r.company_key,r));
     return {select:()=>({data})};
   }};
   assert.equal(table,"b2b_research_runs");
   return {
     insert(row){
       if(legacy&&row.requested>250)return {error:{code:"23514",message:"b2b_research_runs_requested_check"}};
       if(run)return {error:{code:"23505"}};
       run=row;return {};
     },
     update(row){Object.assign(run,row);return this},
     eq(){return this},select(){return this},single(){return {data:run}},maybeSingle(){return {data:run}}
   };
 }
};
const mocks={"@/lib/supabase":{supabaseAdmin:()=>db},"@/lib/providers/dataforseo":{
 getBusinessListings({coordinate,category,limit}){
   calls.push(limit);
   const items=Array.from({length:limit},(_,i)=>({type:"business_listing",title:"Company "+i,place_id:String(i),
     category:"Cosmetics store",category_ids:[category],address_info:{country_code:"TR"},url:"https://example"+(i%900)+".test"}));
   return {status_code:20000,tasks:[{status_code:20000,data:{location_coordinate:coordinate,categories:[category],limit},result:[{items}]}]};
 }
}};
const {runBusinessResearch}=load("src/lib/b2b-scheduled-research.ts",mocks);
const {importBusinessResearchReport}=load("src/lib/b2b-sales-import.ts",mocks);
async function test(){
 const input={day:"2026-12-16",market:research.b2bMarkets[0].id,sector:"cosmetics_store",limit:1000};
 assert.equal((await runBusinessResearch(input)).result.rows.length,1000);
 assert.equal((await runBusinessResearch(input)).status,409);
 assert.equal((await importBusinessResearchReport(input.day)).added,900);
 assert.equal((await importBusinessResearchReport(input.day)).added,0);
 run=null;legacy=true;
 assert.equal((await runBusinessResearch(input)).result.requested,250);
 assert.deepEqual(calls,[1000,250]);
 console.log("PASS 1000 listings, 900 unique CRM rows, duplicate run and repeat import, legacy DB fallback");
 let consent=true,stored;
 const mailDb={
   rpc(name){return {data:name==="claim_b2b_email"?[{job:"test"}]:consent?[{recipient:"buyer@example.test",token:"fixture",mail_subject:"Test",mail_body:"fixture"}]:[]}},
   from(){return {update(row){stored=row;return this},eq(){return this},select(){return this},single(){return {}}}}
 };
 const {GET}=load("src/app/api/internal/b2b-email/route.ts",{"@/lib/supabase":{supabaseAdmin:()=>mailDb},"@/lib/providers/env":{optionalProviderEnv:()=>"fixture"}});
 const secret=require("node:crypto").randomUUID();
 Object.assign(process.env,{VERCEL_ENV:"production",CRON_SECRET:secret,B2B_EMAIL_ENABLED:"false"});
 const request=()=>GET(new Request("https://www.crelavo.com/api/internal/b2b-email",{headers:{Authorization:"Bearer "+secret}}));
 let sent=0;
 global.fetch=async(url,opts)=>{
   assert.equal(url,"https://api.resend.com/emails");
   const body=JSON.parse(opts.body);
   assert.deepEqual(body.to,["buyer@example.test"]);
   assert.match(body.headers["List-Unsubscribe"],/unsubscribe/);
   assert.equal(opts.headers["Idempotency-Key"],"b2b-test");
   sent++;return Response.json({id:"accepted-test"});
 };
 assert.equal((await (await request()).json()).skipped,"disabled");
 process.env.B2B_EMAIL_ENABLED="true";
 assert.equal((await request()).status,200);assert.equal(stored.state,"accepted");
 consent=false;await request();assert.equal(stored.state,"blocked");assert.equal(sent,1);
 console.log("PASS mocked Resend, opt-out recheck, idempotency and disabled guard");
}
test().catch(e=>{console.error(e);process.exitCode=1});
