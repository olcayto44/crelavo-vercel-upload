const assert=require("node:assert/strict");
const fs=require("node:fs");
const {PGlite}=require("@electric-sql/pglite");
const {load}=require("./studio-agent-test-loader.cjs");
async function run(){
 const db=new PGlite();
 try{
 await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
 for(const file of ["research-foundation","sales-workspace","capacity","capacity"])
   await db.exec(fs.readFileSync("docs/sql/b2b-"+file+".sql","utf8"));
 const rows=async sql=>(await db.query(sql)).rows;
 await db.exec(`
 insert into b2b_research_runs(research_day,market,sector,requested) values(current_date,'TR','cosmetics_store',1000);
 insert into b2b_sales_companies(company_key,name,domain,country,sector,research_day,suggested_service)
 values('abc','Demo','example.test','US','cosmetics_store',current_date,'example');
 insert into b2b_email_consent(email,company_key,consent_at,evidence) values ('a@example.test','abc','2020-01-01','fixture');
 insert into b2b_email_queue(email,campaign,subject,body,approved_at) values ('a@example.test','one','hello','example','2021-01-01');`);
 await assert.rejects(db.exec("insert into b2b_research_runs(research_day,market,sector,requested) values(current_date+1,'TR','demo',1001)"));
 const queue=async (market,campaign)=>(await db.query("select queue_b2b_campaign($1,array['a@example.test','missing@example.test'],$2,'topic','content') as n",[market,campaign])).rows[0].n;
 await db.exec("set role anon");
 await assert.rejects(queue("US","anon"),/permission denied/);
 await db.exec("reset role; set role service_role");
 assert.equal(await queue("DE","wrong"),0);
 assert.equal(await queue("US","approved"),1);
 assert.equal(await queue("US","approved"),0);
 await db.exec("reset role; delete from b2b_email_queue where campaign='approved'");
 const eligible=async time=>(await rows("select * from b2b_email_eligible('"+time+"+00')")).length;
 const {packageMail}=load("src/lib/b2b-package-mail.ts");
 for(const [country,utc] of Object.entries({TR:6,US:13,GB:8,DE:7,AE:5,QA:6,SG:1,CA:13})){
   const draft=packageMail(country);
   assert.ok(draft.subject.length<=200 && !/[\r\n]/.test(draft.subject));
   for(const name of ["Starter","Growth","Premium","Agency & Enterprise","$99","$199","$349","5–10","10–15","15–20","$950.40","$1910.40","$2500.00"])assert.ok(draft.body.includes(name));
   await db.query("update b2b_sales_companies set country=$1",[country]);
   const time=(hour,minute)=>"2026-07-01 "+String(hour).padStart(2,"0")+":"+minute;
   assert.equal(await eligible(time(utc-1,"59")),0,country);
   assert.equal(await eligible(time(utc,"00")),1,country);
   assert.equal(await eligible(time(utc+8,"00")),0,country);
 }
 await db.exec("update b2b_sales_companies set country='US'; update b2b_email_queue set approved_at='2026-07-01 13:01+00'");
 assert.equal(await eligible("2026-07-01 14:00"),0);
 assert.equal(await eligible("2026-07-02 13:00"),1);
 await db.exec("update b2b_email_queue set approved_at='2021-01-01'");
 console.log("PASS eight local openings, late approval rollover and package drafts");
 assert.equal(await eligible("2026-01-01 13:00"),0);
 assert.equal(await eligible("2026-07-01 13:00"),1);
 assert.equal(await eligible("2026-07-01 21:00"),0);
 await db.exec("update b2b_sales_companies set stage='do_not_contact'");
 assert.equal(await eligible("2026-07-01 13:00"),0);
 assert.equal(await queue("US","suppressed"),0);
 await db.exec("update b2b_sales_companies set stage='research'; update b2b_email_consent set revoked_at=now()");
 assert.equal(await eligible("2026-07-01 13:00"),0);
 assert.equal(await queue("US","suppressed"),0);
 // Freeze the transaction clock at a local working hour for deterministic quota tests.
 const sql=fs.readFileSync("docs/sql/b2b-capacity.sql","utf8");
 await db.exec(sql.replaceAll("now()","timestamptz '2026-07-01 13:00+00'"));
 await db.exec(`
 insert into b2b_email_consent(email,company_key,consent_at,evidence)
 select i||'@example.test','abc','2020-01-01','fixture' from generate_series(1,510) i;
 insert into b2b_email_queue(email,campaign,subject,body,approved_at)
 select email,c,'hello','example','2021-01-01' from b2b_email_consent cross join unnest(array['two','three']) c;
 set role service_role;`);
 const claim=()=>rows("select * from claim_b2b_email()");
 const first=await claim();assert.equal(first.length,10);
 const read=()=>rows("select * from read_b2b_email('"+first[0].job+"')");
 const [mail]=await read();assert.ok(mail.recipient);
 await db.query("update b2b_email_consent set revoked_at=now() where email=$1",[mail.recipient]);
 assert.equal((await read()).length,0);
 for(let i=1;i<50;i++)assert.equal((await claim()).length,10);
 assert.equal((await claim()).length,0);
 assert.equal((await rows("select distinct email from b2b_email_queue where state='reserved'")).length,500);
 console.log("PASS migration, DST, opt-out, CRM suppression, recheck, unique recipients and 500 daily slots");
 }finally{await db.close()}
}
run().catch(e=>{console.error(e.message,e.stack);process.exitCode=1});
