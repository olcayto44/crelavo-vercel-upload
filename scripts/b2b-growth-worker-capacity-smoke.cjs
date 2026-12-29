// Disposable embedded PostgreSQL. No credentials, remote DB, provider or real recipient.
const assert=require("node:assert/strict"),fs=require("node:fs"),{performance}=require("node:perf_hooks"),{PGlite}=require("@electric-sql/pglite");
const files=["b2b-capacity.sql","b2b-space-research-crm.sql","b2b-space-consent.sql","b2b-shared-campaign-capacity.sql","b2b-space-dispatch.sql","b2b-space-delivery.sql","b2b-growth-worker-capacity.sql"];
async function main(){
 const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table public.b2b_sales_companies(company_key text primary key,stage text not null,country text not null);create table public.b2b_research_runs(requested int);grant select on public.b2b_sales_companies to service_role;");
  for(const file of files)await db.exec(fs.readFileSync("docs/sql/"+file,"utf8"));
  await db.exec("insert into public.b2b_sales_companies values('TR:fixture.test','research','TR');insert into public.b2b_space_research_runs(research_day,market,segment,provider_category,suggested_service,requested) values('2026-01-01','TR','real-estate','real_estate_agency','staging',1000);insert into public.b2b_space_companies(company_key,name,domain,country,city,segment,suggested_service,research_day) values('TR:fixture.test','Fixture','fixture.test','TR','Istanbul','real-estate','staging','2026-01-01');");
  // All addresses are reserved .test fixtures. Generate complete real ledger/queue rows; do not seed counters.
  await db.exec("insert into public.b2b_email_consent(email,company_key,consent_at,evidence) select 'business-'||i||'@fixture.test','TR:fixture.test',now()-interval '2 days','synthetic fixture' from generate_series(1,1002) i;insert into public.b2b_space_email_consent(email,company_key,evidence_ref,confirmed_at) select 'space-'||i||'@fixture.test','TR:fixture.test','synthetic fixture',now()-interval '2 days' from generate_series(1,1002) i;insert into public.b2b_space_email_consent(email,company_key,evidence_ref,confirmed_at) values('business-1@fixture.test','TR:fixture.test','synthetic cross-category fixture',now()-interval '2 days');");
  await db.exec("insert into public.b2b_email_queue(email,campaign,subject,body,approved_at) select email,'load','Fixture','Fixture',now()-interval '1 day' from public.b2b_email_consent;insert into public.b2b_space_campaign_queue(email,campaign,market,subject,body,approved_at) select email,'load','TR','Fixture','Fixture',now()-interval '1 day' from public.b2b_space_email_consent;");
  const usage=async()=> (await db.query("select business_used,space_used from public.b2b_growth_capacity_today")).rows[0];
  const ledger=async()=> (await db.query("select count(*)::int n from public.b2b_growth_day_recipient")).rows[0].n;
  // Fix only the test's wall-clock lookup to local business hours; actual DST/window code is unchanged and separately tested.
  await db.exec("alter function public.b2b_email_eligible(timestamptz) rename to fixture_b2b_email_eligible;create function public.b2b_email_eligible(at_time timestamptz) returns table(job uuid,recipient text,mail_subject text,mail_body text,token uuid) language sql stable security invoker set search_path='' as $$ select * from public.fixture_b2b_email_eligible((date_trunc('day',now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')+interval '10 hours') $$;revoke all on function public.b2b_email_eligible(timestamptz) from public,anon,authenticated;grant execute on function public.b2b_email_eligible(timestamptz) to service_role;create or replace function public.b2b_space_window(p_market text,p_approved timestamptz) returns boolean language sql stable security invoker set search_path='' as $$ select public.b2b_space_window_at(p_market,p_approved,(date_trunc('day',now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')+interval '10 hours') $$;");
  // Add a Business candidate that will already have been reserved by Space.
  await db.exec("insert into public.b2b_email_consent(email,company_key,consent_at,evidence) values('space-1@fixture.test','TR:fixture.test',now()-interval '2 days','synthetic fixture');insert into public.b2b_email_queue(email,campaign,subject,body,approved_at) values('space-1@fixture.test','load','Fixture','Fixture',now()-interval '1 day');update public.b2b_space_campaign_queue set approved_at=now()-interval '2 days' where email='space-1@fixture.test';");
  // Keep the consent timestamp before the artificial earlier approval.
  await db.exec("update public.b2b_space_email_consent set confirmed_at=now()-interval '3 days' where email='space-1@fixture.test'");
  await db.exec("set role service_role");
  const business=async(n=10)=>(await db.query("select * from public.claim_b2b_growth_business($1)",[n])).rows;
  const space=async()=>(await db.query("select * from public.claim_b2b_growth_space()")).rows;
  assert.equal((await business()).length,0);assert.equal((await space()).length,0);
  await assert.rejects(business(11),/invalid batch size/);
  await assert.rejects(db.query("update public.b2b_growth_worker_settings set enabled=true"));
  await db.exec("reset role;update public.b2b_growth_worker_settings set enabled=true;update public.b2b_space_dispatch_settings set enabled=true;update public.b2b_growth_capacity_policy set business_limit=1000,space_limit=1000,provider_daily_limit=2100,transactional_reserve=100,verified_at=now()-interval '8 days';set role service_role");
  assert.equal((await business()).length,0);assert.equal((await space()).length,0);
  await db.exec("reset role;update public.b2b_growth_capacity_policy set verified_at=now();set role service_role");
  const start=performance.now();
  assert.equal((await space()).length,1);
  assert.equal((await db.query("select email from public.b2b_growth_day_recipient where category='space'")).rows[0].email,"space-1@fixture.test");
  // Check actual RPC batches, not direct queue updates. They share the trigger-backed ledger.
  for(let i=0;i<100;i++)assert.equal((await business()).length,10);
  assert.equal((await business()).length,0);
  // Business's 1000th reservation stays within the verified category cap.
  assert.equal((await db.query("select count(*)::int n from public.b2b_email_queue where email='space-1@fixture.test' and send_day is not null")).rows[0].n,0);
  for(let i=1;i<1000;i++)assert.equal((await space()).length,1);
  assert.equal((await space()).length,0);
  assert.deepEqual(await usage(),{business_used:1000,space_used:1000});assert.equal(await ledger(),2000);
  // Any ledger inconsistency and stale policy disable expanded workers even before claims.
  await db.exec("reset role;update public.b2b_growth_day_usage set space_used=space_used-1;set role service_role");
  assert.equal((await db.query("select public.b2b_growth_worker_remaining('space') n")).rows[0].n,0);
  await db.exec("reset role;set role anon");await assert.rejects(db.query("select public.claim_b2b_growth_business(10)"));await assert.rejects(db.query("select public.claim_b2b_growth_space()"));
  console.log("PASS shared worker claim RPCs: 1000 Business + 1000 Space, disabled/stale gates, cross-category exclusion and ledger drift protection. Offline "+Math.round(performance.now()-start)+"ms, not live throughput.");
 }finally{await db.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
