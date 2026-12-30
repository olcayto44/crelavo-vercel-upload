// Independent real PostgreSQL sessions, disposable local CI database only.
const assert=require("node:assert/strict"),fs=require("node:fs"),{spawn}=require("node:child_process");
const files=["b2b-capacity.sql","b2b-space-research-crm.sql","b2b-space-consent.sql","b2b-shared-campaign-capacity.sql","b2b-space-dispatch.sql","b2b-space-delivery.sql","b2b-growth-worker-capacity.sql","b2b-growth-schedule.sql","b2b-central-scheduler.sql"];
if(process.env.GROWTH_FIXTURE_DB!=="1"||process.env.PGDATABASE!=="crelavo_growth_fixture"||process.env.PGHOST!=="127.0.0.1"||process.env.PGPORT!=="5432"||process.env.PGUSER!=="postgres")throw Error("Disposable fixture only");
const env={PATH:process.env.PATH,PGPASSWORD:"fixture-only-password",PGCONNECT_TIMEOUT:"5",PGOPTIONS:"-c statement_timeout=15000"};
function sql(query,role=false){
 return new Promise((resolve,reject)=>{
 const p=spawn("psql",["-X","-q","-A","-t","-v","ON_ERROR_STOP=1","-h","127.0.0.1","-p","5432","-U","postgres","-d","crelavo_growth_fixture"],{env});
 let out="",err="";p.stdout.on("data",d=>out+=d);p.stderr.on("data",d=>err+=d);p.on("error",reject);p.on("close",code=>code===0?resolve(out.trim()):reject(Error(err)));p.stdin.end((role?"set role service_role;":"")+query);
 });
}
async function main(){
 assert.equal(await sql("select current_database()"),"crelavo_growth_fixture");
  await sql("create role anon;create role authenticated;create role service_role bypassrls;create table public.b2b_sales_companies(company_key text primary key,stage text not null,country text not null);create table public.b2b_research_runs(requested int);grant select on public.b2b_sales_companies to service_role;");
  for(const file of files)await sql(fs.readFileSync("docs/sql/"+file,"utf8"));
  await sql("insert into public.b2b_sales_companies values('TR:fixture.test','research','TR');insert into public.b2b_space_research_runs(research_day,market,segment,provider_category,suggested_service,requested) values('2026-01-01','TR','real-estate','real_estate_agency','staging',1000);insert into public.b2b_space_companies(company_key,name,domain,country,city,segment,suggested_service,research_day) values('TR:fixture.test','Fixture','fixture.test','TR','Istanbul','real-estate','staging','2026-01-01');");
  await sql("insert into public.b2b_email_consent(email,company_key,consent_at,evidence) select 'business-'||i||'@fixture.test','TR:fixture.test',now()-interval '2 days','synthetic fixture' from generate_series(1,12) i;insert into public.b2b_space_email_consent(email,company_key,evidence_ref,confirmed_at) select 'space-'||i||'@fixture.test','TR:fixture.test','synthetic fixture',now()-interval '2 days' from generate_series(1,12) i;insert into public.b2b_space_email_consent(email,company_key,evidence_ref,confirmed_at) values('business-1@fixture.test','TR:fixture.test','synthetic cross-category fixture',now()-interval '2 days');");
  await sql("insert into public.b2b_email_queue(email,campaign,subject,body,approved_at) select email,'load','Fixture','Fixture',now()-interval '1 day' from public.b2b_email_consent;insert into public.b2b_space_campaign_queue(email,campaign,market,subject,body,approved_at) select email,'load','TR','Fixture','Fixture',now()-interval '1 day' from public.b2b_space_email_consent;");
  await sql("alter function public.b2b_email_eligible(timestamptz) rename to fixture_b2b_email_eligible;create function public.b2b_email_eligible(at_time timestamptz) returns table(job uuid,recipient text,mail_subject text,mail_body text,token uuid) language sql stable security invoker set search_path='' as $$ select * from public.fixture_b2b_email_eligible((date_trunc('day',now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')+interval '10 hours') $$;revoke all on function public.b2b_email_eligible(timestamptz) from public,anon,authenticated;grant execute on function public.b2b_email_eligible(timestamptz) to service_role;create or replace function public.b2b_space_window(p_market text,p_approved timestamptz) returns boolean language sql stable security invoker set search_path='' as $$ select public.b2b_space_window_at(p_market,p_approved,(date_trunc('day',now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')+interval '10 hours') $$;");
 // Put the shared address first in both queues; either category can win, never both.
 await sql("update public.b2b_email_queue set approved_at=now()-interval '36 hours' where email='business-1@fixture.test';update public.b2b_space_campaign_queue set approved_at=now()-interval '36 hours' where email='business-1@fixture.test'");
 assert.equal(await sql("select count(*) from public.b2b_growth_schedule_snapshot() where business_candidates<>0 or space_candidates<>0",true),"0");
 await sql("update public.b2b_growth_worker_settings set enabled=true;update public.b2b_space_dispatch_settings set enabled=true;update public.b2b_growth_capacity_policy set business_limit=10,space_limit=2,provider_daily_limit=20,transactional_reserve=8,verified_at=now()");
 assert.equal(await sql("select count(*) from public.b2b_growth_schedule_snapshot()",true),"8");
 const leaseA="11111111-1111-4111-8111-111111111111",leaseB="22222222-2222-4222-8222-222222222222";
 assert.equal(await sql("select public.b2b_central_scheduler_acquire('"+leaseA+"')",true),"f");
 await sql("update public.b2b_central_scheduler_settings set enabled=true");
 const leases=await Promise.all([leaseA,leaseB].map(t=>sql("select public.b2b_central_scheduler_acquire('"+t+"')",true)));
 assert.equal(leases.filter(x=>x==="t").length,1);
 const owner=leases[0]==="t"?leaseA:leaseB,other=owner===leaseA?leaseB:leaseA;
 assert.equal(await sql("select public.b2b_central_scheduler_lease_valid('"+owner+"')",true),"t");
 assert.equal(await sql("select public.b2b_central_scheduler_release('"+other+"')",true),"f");
 assert.equal(await sql("select public.b2b_central_scheduler_acquire('"+other+"')",true),"f");
 await sql("update public.b2b_central_scheduler_settings set lease_until=clock_timestamp()-interval '1 second'");
 assert.equal(await sql("select public.b2b_central_scheduler_acquire('"+other+"')",true),"t");
 assert.equal(await sql("select public.b2b_central_scheduler_release('"+owner+"')",true),"f");
 assert.equal(await sql("select public.b2b_central_scheduler_release('"+other+"')",true),"t");

 assert.equal(await sql("select count(*) from public.b2b_growth_day_recipient",true),"0");
 // DST and exact local boundary; no manipulation of calendar function.
 assert.equal(await sql("select window_open from public.b2b_growth_schedule_windows('2026-07-01 13:00Z') where market='US'",true),"t");
 assert.equal(await sql("select window_open from public.b2b_growth_schedule_windows('2026-01-01 13:00Z') where market='US'",true),"f");
 assert.equal(await sql("select window_open from public.b2b_growth_schedule_windows('2026-07-01 21:00Z') where market='US'",true),"f");
 assert.equal(await sql("select window_open from public.b2b_growth_schedule_windows('2026-07-01 01:00Z') where market='SG'",true),"t");
 // Independent psql sessions race both RPCs while a third session holds the actual shared lock.
 const holder=sql("begin;select pg_advisory_xact_lock(hashtext('crelavo-b2b-email'));select pg_sleep(2);commit");
 let locked=false;
 for(let i=0;i<30;i++){if(await sql("select count(*) from pg_locks where locktype='advisory' and granted")!=="0"){locked=true;break;}await new Promise(r=>setTimeout(r,25));}
 assert.equal(locked,true,"lock holder not observed");
 const calls=[...Array(3).fill("select count(*) from public.claim_b2b_growth_business(10)"),...Array(5).fill("select count(*) from public.claim_b2b_growth_space()")];
 const pending=Promise.all(calls.map(q=>sql(q,true)));
 let waiting=false;
 for(let i=0;i<30;i++){if(Number(await sql("select count(*) from pg_locks where locktype='advisory' and not granted"))>=2){waiting=true;break;}await new Promise(r=>setTimeout(r,25));}
 assert.equal(waiting,true,"concurrent advisory wait not observed");
 const [,results]=await Promise.all([holder,pending]);
 assert.equal(results.slice(0,3).reduce((a,b)=>a+Number(b),0),10);
 assert.equal(results.slice(3).reduce((a,b)=>a+Number(b),0),2);
 assert.equal(await sql("select business_used||':'||space_used from public.b2b_growth_capacity_today",true),"10:2");
 assert.equal(await sql("select count(*)||':'||count(distinct email) from public.b2b_growth_day_recipient",true),"12:12");
 assert.equal(await sql("select count(*) from public.b2b_growth_day_recipient where email='business-1@fixture.test'",true),"1");
 assert.equal(await sql("select count(*) from public.claim_b2b_growth_business(10)",true),"0");
 assert.equal(await sql("select count(*) from public.claim_b2b_growth_space()",true),"0");
 console.log("PASS native concurrent PostgreSQL: observed lock contention, 10+2 reservations, 12 unique recipients, shared duplicate once, local DST boundaries, exhausted quotas; no sends.");
}
main().catch(e=>{console.error(e);process.exitCode=1});
