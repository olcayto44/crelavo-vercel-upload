// Disposable embedded PostgreSQL. No credentials, remote DB, provider or real recipient.
const assert=require("node:assert/strict"),fs=require("node:fs"),{performance}=require("node:perf_hooks"),{PGlite}=require("@electric-sql/pglite");
const files=["b2b-capacity.sql","b2b-space-research-crm.sql","b2b-space-consent.sql","b2b-shared-campaign-capacity.sql","b2b-space-dispatch.sql","b2b-space-delivery.sql"];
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
  const reserve=(category,start,end)=>{
   assert(["business","space"].includes(category));
   const table=category==="business"?"b2b_email_queue":"b2b_space_campaign_queue";
   return db.query("update public."+table+" set state='reserved',send_day=(now() at time zone 'Europe/Istanbul')::date where email in (select $1||'-'||i||'@fixture.test' from generate_series($2::int,$3::int) i) and send_day is null returning id",[category,start,end]);
  };
  await db.exec("set role service_role");
  assert.deepEqual(await usage(),{business_used:0,space_used:0});
  assert.equal((await db.query("select public.b2b_space_dispatch_ready() ready")).rows[0].ready,false);
  await assert.rejects(reserve("space",1,1),/daily capacity exhausted/);
  assert.equal(await ledger(),0);
  // A stale verified policy must still fall back to 500 Business / 0 Space.
  await db.exec("reset role;update public.b2b_growth_capacity_policy set business_limit=1000,space_limit=1000,provider_daily_limit=2100,transactional_reserve=100,verified_at=now()-interval '8 days';set role service_role");
  const start=performance.now();
  assert.equal((await reserve("business",1,500)).rows.length,500);
  await assert.rejects(reserve("business",501,501),/daily capacity exhausted/);
  await assert.rejects(reserve("space",1,1),/daily capacity exhausted/);
  assert.deepEqual(await usage(),{business_used:500,space_used:0});assert.equal(await ledger(),500);
  await db.exec("reset role");
  await assert.rejects(db.query("update public.b2b_growth_capacity_policy set provider_daily_limit=2099"),/check constraint/);
  await db.exec("update public.b2b_growth_capacity_policy set verified_at=now();set role service_role");
  // The same recipient cannot be reserved in the other category on the same day.
  await assert.rejects(db.query("update public.b2b_space_campaign_queue set state='reserved',send_day=(now() at time zone 'Europe/Istanbul')::date where email='business-1@fixture.test'"),/duplicate key/);
  assert.equal(await ledger(),500);
  // Alternating batches exercise both category counters and the shared day ledger.
  for(let i=501;i<=1000;i+=50){
   const s=(i-501)*2+1;
   if(i===951){
    assert.equal((await reserve("business",i,999)).rows.length,49);
    assert.equal((await reserve("space",s,999)).rows.length,99);
    assert.deepEqual(await usage(),{business_used:999,space_used:999});
    await assert.rejects(reserve("business",1000,1001),/daily capacity exhausted/);
    await assert.rejects(reserve("space",1000,1001),/daily capacity exhausted/);
    assert.deepEqual(await usage(),{business_used:999,space_used:999});
    assert.equal(await ledger(),1998);
    assert.equal((await reserve("business",1000,1000)).rows.length,1);
    assert.equal((await reserve("space",1000,1000)).rows.length,1);
   }else{
    assert.equal((await reserve("business",i,i+49)).rows.length,50);
    assert.equal((await reserve("space",s,s+99)).rows.length,100);
   }
   assert.equal(await ledger(),i+49+s+99);
  }
  assert.deepEqual(await usage(),{business_used:1000,space_used:1000});
  assert.equal(await ledger(),2000);
  // Failed and blocked attempts remain counted; ambiguous reserved records are not retried.
  await db.exec("update public.b2b_email_queue set state='failed' where email='business-1@fixture.test';update public.b2b_space_campaign_queue set state='blocked' where email='space-1@fixture.test'");
  await assert.rejects(reserve("business",1001,1002),/daily capacity exhausted/);
  await assert.rejects(reserve("space",1001,1002),/daily capacity exhausted/);
  await assert.rejects(db.query("update public.b2b_email_queue set send_day=null where email='business-1@fixture.test'"),/reservation immutable/);
  assert.deepEqual(await usage(),{business_used:1000,space_used:1000});
  assert.equal(await ledger(),2000);
  const counts=(await db.query("select category,count(*)::int n from public.b2b_growth_day_recipient group by category order by category")).rows;
  assert.deepEqual(counts,[{category:"business",n:1000},{category:"space",n:1000}]);
  assert.equal((await db.query("select count(*)::int n from public.b2b_growth_day_recipient where email like '%1001@fixture.test' or email like '%1002@fixture.test'")).rows[0].n,0);
  assert.equal((await db.query("select count(*)::int n from public.b2b_email_queue where send_day is not null")).rows[0].n,1000);
  assert.equal((await db.query("select count(*)::int n from public.b2b_space_campaign_queue where send_day is not null")).rows[0].n,1000);
  await db.exec("reset role;set role anon");await assert.rejects(db.query("select * from public.b2b_growth_day_recipient"));await assert.rejects(db.query("select * from public.b2b_growth_day_usage"));
  console.log("PASS shared capacity load: 1000 Business + 1000 Space = 2000 distinct real fixture reservations; stale cap 500/0, transactional reserve, cross-category dedupe, immutable failed/blocked slots and overflow rejection. Local elapsed "+Math.round(performance.now()-start)+"ms (not provider throughput).");
 }finally{await db.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
