// Disposable embedded PostgreSQL only; no real recipients, credentials or network.
const assert=require("node:assert/strict"),fs=require("node:fs"),{PGlite}=require("@electric-sql/pglite");
async function main(){
 const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table public.b2b_sales_companies(company_key text primary key,stage text not null,country text not null);create table public.b2b_research_runs(requested int);grant select on public.b2b_sales_companies to service_role;");
  for(const file of ["b2b-capacity.sql","b2b-business-delivery.sql"])await db.exec(fs.readFileSync("docs/sql/"+file,"utf8"));
  await db.exec("insert into public.b2b_sales_companies values('TR:fixture.test','research','TR');insert into public.b2b_email_consent(email,company_key,consent_at,evidence) values('a@fixture.test','TR:fixture.test',now()-interval '2 days','fixture');insert into public.b2b_email_queue(email,campaign,subject,body,approved_at,state,send_day,provider_id,accepted_at) values('a@fixture.test','fixture','Fixture','Fixture',now()-interval '1 day','accepted',(now() at time zone 'Europe/Istanbul')::date,'12345678-1234-1234-1234-123456789012',now()-interval '1 minute');set role service_role;");
  const provider="12345678-1234-1234-1234-123456789012",at=new Date().toISOString();
  const event=async(id,status,email="a@fixture.test",p=provider,time=at)=>(await db.query("select public.record_b2b_business_delivery($1,$2,$3,$4,$5) ok",[id,p,email,status,time])).rows[0].ok;
  assert.equal(await event("wrong","delivered","wrong@fixture.test"),false);assert.equal(await event("early","delivered","a@fixture.test","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),false);
  await assert.rejects(event("future","sent","a@fixture.test",provider,"2099-01-01T00:00:00Z"),/invalid event/);
  assert.equal(await event("delivery","delivered"),true);assert.equal(await event("delivery","delivered"),true);assert.equal(await event("delivery","bounced"),false);
  assert.equal(await event("late-sent","sent"),true);
  assert.equal((await db.query("select delivery_status from public.b2b_email_queue")).rows[0].delivery_status,"delivered");
  assert.equal(await event("complaint","complained"),true);assert.equal(await event("late-delivery","delivered"),true);
  assert.equal((await db.query("select delivery_status from public.b2b_email_queue")).rows[0].delivery_status,"complained");
  assert.equal((await db.query("select revoked_at is not null revoked from public.b2b_email_consent")).rows[0].revoked,true);
  assert.equal((await db.query("select count(*)::int n from public.b2b_business_delivery_events")).rows[0].n,4);
  await db.exec("reset role;set role anon");await assert.rejects(event("unauthorized","sent"));await assert.rejects(db.query("select * from public.b2b_business_delivery_events"));
  console.log("PASS Business SQL delivery matching, duplicate replay, event precedence, opt-out, and RLS grants; offline.");
 }finally{await db.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
