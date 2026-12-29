const assert=require("node:assert/strict"),fs=require("node:fs"),{PGlite}=require("@electric-sql/pglite"),{load}=require("./studio-agent-test-loader.cjs");
const company="TR:example.test",email="owner@example.test";
let owner=false,calls=0;
const route=load("src/app/api/admin/b2b-space-campaign/route.ts",{"@/lib/admin-guard":{requireAdminPermission:async()=>owner?{ok:true,context:{source:"env-session"}}:{ok:false}},"@/lib/supabase":{supabaseAdmin:()=>({rpc:(name,args)=>{calls++;assert.equal(name,"stage_b2b_space_campaign");assert.deepEqual(args.p_addresses,[email]);return {data:1,error:null}}})}});
async function main(){
 const prev=process.env.VERCEL_ENV;process.env.VERCEL_ENV="production";
 const url="https://www.crelavo.com/api/admin/b2b-space-campaign",body={confirmed:true,action:"stage",campaign:"fixture",market:"TR",subject:"Fixture",body:"Fixture",addresses:email};
 const post=(x,origin="https://www.crelavo.com")=>route.POST(new Request(url,{method:"POST",headers:{origin},body:JSON.stringify(x)}));
 try{assert.equal((await post(body)).status,403);owner=true;assert.equal((await post(body,"https://example.test")).status,403);assert.equal((await post({...body,confirmed:false})).status,400);assert.equal((await post({...body,addresses:email+" "+email})).status,400);assert.equal(calls,0);assert.equal((await post(body)).status,200);}finally{if(prev===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=prev}
 const db=new PGlite();
 try{
 await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table public.b2b_sales_companies(company_key text primary key,stage text not null,country text not null);create table public.b2b_research_runs(requested int);grant select on public.b2b_sales_companies to service_role;");
 for(const f of ["b2b-capacity.sql","b2b-space-research-crm.sql","b2b-space-consent.sql"])await db.exec(fs.readFileSync("docs/sql/"+f,"utf8"));
 await db.exec("insert into public.b2b_sales_companies values('TR:example.test','research','TR');insert into public.b2b_space_research_runs(research_day,market,segment,provider_category,suggested_service,requested) values('2026-01-01','TR','real-estate','real_estate_agency','staging',1000);insert into public.b2b_space_companies(company_key,name,domain,country,city,segment,suggested_service,research_day) values('TR:example.test','Example','example.test','TR','Istanbul','real-estate','staging','2026-01-01');insert into public.b2b_email_consent(email,company_key,consent_at,evidence) values('owner@example.test','TR:example.test',now(),'proof');insert into public.b2b_email_queue(email,campaign,subject,body,approved_at,state,send_day) values('owner@example.test','legacy','Fixture','Fixture',now(),'reserved',(now() at time zone 'Europe/Istanbul')::date);insert into public.b2b_space_email_consent(email,company_key,evidence_ref,confirmed_at) values('owner@example.test','TR:example.test','proof',now()),('space@example.test','TR:example.test','proof',now())");
 await db.exec(fs.readFileSync("docs/sql/b2b-shared-campaign-capacity.sql","utf8"));
 await db.exec("set role anon");await assert.rejects(db.query("select * from public.b2b_growth_day_recipient"));await assert.rejects(db.query("select public.stage_b2b_space_campaign('x','TR',array['owner@example.test'],'x','x')"));
 await db.exec("reset role;set role service_role");
 const stage=(id,addresses)=>db.query("select public.stage_b2b_space_campaign($1,'TR',$2::text[],'Fixture','Fixture') as n",[id,addresses]);
 await assert.rejects(stage("invalid",[email,"missing@example.test"]));assert.equal((await db.query("select count(*)::int n from public.b2b_space_campaign_queue")).rows[0].n,0);
 await stage("fixture",[email,"space@example.test"]);await assert.rejects(stage("fixture",[email]));await stage("cancel",["space@example.test"]);
 assert.equal((await db.query("select public.cancel_b2b_space_campaign('cancel') n")).rows[0].n,1);
 const claim=(address)=>db.query("update public.b2b_space_campaign_queue set state='reserved',send_day=(now() at time zone 'Europe/Istanbul')::date where campaign='fixture' and email=$1",[address]);
 const usage=async()=>(await db.query("select business_used,space_used from public.b2b_growth_capacity_today")).rows[0];
 assert.deepEqual(await usage(),{business_used:1,space_used:0});await assert.rejects(claim("space@example.test"));
 await db.exec("reset role;update public.b2b_growth_capacity_policy set business_limit=1000,space_limit=1000,provider_daily_limit=2100,transactional_reserve=100,verified_at=now();set role service_role");
 await assert.rejects(claim(email));await claim("space@example.test");assert.deepEqual(await usage(),{business_used:1,space_used:1});
 await db.query("update public.b2b_space_campaign_queue set state='failed' where campaign='fixture' and email='space@example.test'");assert.deepEqual(await usage(),{business_used:1,space_used:1});
 // Synthetic boundary fixtures are inserted only in this disposable database.
 await db.exec("reset role;update public.b2b_growth_day_usage set business_used=1000,space_used=999;insert into public.b2b_space_email_consent(email,company_key,evidence_ref,confirmed_at) values('last@example.test','TR:example.test','proof',now()),('overflow@example.test','TR:example.test','proof',now());set role service_role");
 await stage("boundary",["last@example.test","overflow@example.test"]);
 const boundary=(e)=>db.query("update public.b2b_space_campaign_queue set state='reserved',send_day=(now() at time zone 'Europe/Istanbul')::date where campaign='boundary' and email=$1",[e]);
 await boundary("last@example.test");assert.deepEqual(await usage(),{business_used:1000,space_used:1000});await assert.rejects(boundary("overflow@example.test"));
 assert.equal((await db.query("select count(*)::int n from public.b2b_growth_day_recipient where email='overflow@example.test'")).rows[0].n,0);
 await db.exec("reset role");
 await db.exec(fs.readFileSync("docs/sql/b2b-space-dispatch.sql","utf8"));
 await db.exec("set role service_role");
 assert.equal((await db.query("select public.b2b_space_dispatch_ready() as ready")).rows[0].ready,false);
 assert.equal((await db.query("select * from public.claim_b2b_space_email()")).rows.length,0);
 await assert.rejects(db.query("update public.b2b_space_dispatch_settings set enabled=true"));
 const token=(await db.query("select unsubscribe_token from public.b2b_space_email_consent where email='space@example.test'")).rows[0].unsubscribe_token;
 await db.query("select public.unsubscribe_b2b_space($1::uuid)",[token]);
 await db.query("select public.unsubscribe_b2b_space($1::uuid)",[token]);
 assert.equal((await db.query("select status from public.b2b_space_consent_status where email='space@example.test'")).rows[0].status,"revoked");
 await db.exec("reset role;set role anon");await assert.rejects(db.query("select public.claim_b2b_space_email()"));await assert.rejects(db.query("select public.unsubscribe_b2b_space($1::uuid)",[token]));
 }finally{await db.close()}
 assert(!/fetch\(|RESEND_API_KEY/.test(fs.readFileSync("src/app/api/admin/b2b-space-campaign/route.ts","utf8")));
 console.log("PASS consent-only staging, cancellation, owner gate, shared recipient/day ledger, default-off Space, retained failed slot and 2000 boundary");
}
main().catch(e=>{console.error(e);process.exitCode=1});
