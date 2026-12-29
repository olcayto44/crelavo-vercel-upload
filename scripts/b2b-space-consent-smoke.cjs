const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs"),{PGlite}=require("@electric-sql/pglite");
const company="TR:example.test",email="owner@example.test";
let owner=false,calls=0,dbResult=true;
const route=load("src/app/api/admin/b2b-space-consent/route.ts",{"@/lib/admin-guard":{requireAdminPermission:async()=>owner?{ok:true,context:{source:"env-session"}}:{ok:false}},"@/lib/supabase":{supabaseAdmin:()=>({rpc:(name,args)=>{calls++;assert(name==="record_b2b_space_consent"||name==="revoke_b2b_space_consent");assert.equal(args.p_company,company);assert.equal(args.p_email,email);return {data:dbResult,error:null}}})}});
async function main(){
 const previous=process.env.VERCEL_ENV;process.env.VERCEL_ENV="production";
 const url="https://www.crelavo.com/api/admin/b2b-space-consent",body={action:"record",company,email,confirmed:true,doubleOptInAttested:true,evidence:"fixture-proof",confirmedAt:"2020-01-01T00:00:00.000Z"};
 const post=(x,origin="https://www.crelavo.com")=>route.POST(new Request(url,{method:"POST",headers:{origin},body:JSON.stringify(x)}));
 try{
 assert.equal((await post(body)).status,403);assert.equal((await route.GET(new Request(url))).status,403);
 owner=true;assert.equal((await post(body,"https://example.test")).status,403);assert.equal((await post({...body,doubleOptInAttested:false})).status,400);assert.equal((await post({...body,evidence:""})).status,400);assert.equal(calls,0);
 assert.equal((await post(body)).status,200);dbResult=false;assert.equal((await post(body)).status,409);
 dbResult=true;assert.equal((await post({action:"revoke",company,email,confirmed:true})).status,200);
 }finally{if(previous===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=previous}
 const db=new PGlite();
 try{
 await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table public.b2b_sales_companies(company_key text primary key,stage text not null);create table public.b2b_email_consent(email text primary key,company_key text references public.b2b_sales_companies(company_key),revoked_at timestamptz);grant select on public.b2b_sales_companies,public.b2b_email_consent to service_role");
 await db.exec(fs.readFileSync("docs/sql/b2b-space-research-crm.sql","utf8"));
 await db.exec(fs.readFileSync("docs/sql/b2b-space-consent.sql","utf8"));
 await db.exec("insert into public.b2b_space_research_runs(research_day,market,segment,provider_category,suggested_service,requested) values('2026-01-01','TR','real-estate','real_estate_agency','staging',1000);insert into public.b2b_space_companies(company_key,name,domain,country,city,segment,suggested_service,research_day) values('TR:example.test','Example','example.test','TR','Istanbul','real-estate','staging','2026-01-01');insert into public.b2b_sales_companies values('TR:example.test','research');insert into public.b2b_email_consent values('blocked@example.test','TR:example.test',now())");
 await db.exec("set role anon");await assert.rejects(db.query("select * from public.b2b_space_consent_status"));await assert.rejects(db.query("select public.record_b2b_space_consent('TR:example.test','owner@example.test','x',now())"));
 await db.exec("reset role;set role service_role");
 const rec=async(e=email,c=company,proof="fixture-proof")=>(await db.query("select public.record_b2b_space_consent($1,$2,$3,now()) as ok",[c,e,proof])).rows[0].ok;
 assert.equal(await rec("blocked@example.test"),false);assert.equal(await rec(email,"TR:missing.test"),false);assert.equal(await rec(email,company,""),false);
 assert.equal(await rec(),true);assert.equal(await rec(),false);
 const status=async()=>(await db.query("select status from public.b2b_space_consent_status where email=$1",[email])).rows[0].status;
 assert.equal(await status(),"recorded");
 await db.exec("reset role;update public.b2b_sales_companies set stage='do_not_contact';set role service_role");
 assert.equal(await status(),"blocked");assert.equal(await rec("new@example.test"),false);
 assert.equal((await db.query("select public.revoke_b2b_space_consent($1,$2) as ok",[company,email])).rows[0].ok,true);
 await db.exec("reset role;update public.b2b_sales_companies set stage='research';set role service_role");
 assert.equal(await status(),"revoked");assert.equal(await rec(),false);
 assert.equal((await db.query("select permission from public.b2b_space_companies")).rows[0].permission,"not_established");
 }finally{await db.close();}
 assert(!/fetch\(|RESEND_API_KEY/.test(fs.readFileSync("src/app/api/admin/b2b-space-consent/route.ts","utf8")));
 console.log("PASS separate opt-in evidence, owner and origin gates, Business exclusions, revocation, no reactivation, RLS and no dispatch");
}
main().catch(e=>{console.error(e);process.exitCode=1});
