const assert=require("node:assert/strict");
const {load}=require("./studio-agent-test-loader.cjs");
let authorized=false,blocked=false,queued=0,inserted=0;
const filters=[];
const db={
  from(table){
    return {
      select(){return this},
      eq(...args){filters.push(args);return this},
      neq(...args){filters.push(args);return this},
      is(...args){filters.push(args);return this},
      lte(key){assert.equal(key,"consent_at");return this},
      order(key){assert.equal(key,"email");return this},
      limit(n){
        assert.equal(table,"b2b_email_consent");assert.equal(n,501);
        return {data:Array.from({length:n},(_,i)=>({email:i+"@example.test",company_key:"private"}))};
      },
      single(){return {data:{stage:blocked?"do_not_contact":"research"}}},
      insert(row){assert.equal(table,"b2b_email_consent");assert.equal(row.email,"buyer@example.test");inserted++;return {}}
    };
  },
  rpc(name,args){
    assert.equal(name,"queue_b2b_campaign");
    assert.deepEqual(args.addresses,["buyer@example.test"]);
    queued++;return {data:1};
  }
};
const api=load("src/app/api/admin/b2b-mail/route.ts",{
 "@/lib/admin-guard":{requireAdminPermission:()=>({ok:authorized,context:{source:"env-session"}})},
 "@/lib/supabase":{supabaseAdmin:()=>db},
 "@/lib/providers/env":{},
 "@/lib/b2b-scheduled-research":{researchDay:()=>"2026-01-10"}
});
process.env.VERCEL_ENV="production";
const post=async(data,origin="https://www.crelavo.com")=>(await api.POST(new Request("https://www.crelavo.com/api/admin/b2b-mail",{method:"POST",headers:{origin},body:JSON.stringify(data)}))).status;
async function test(){
 const consent={action:"consent",confirmed:true,email:"Buyer@example.test",company:"TR:example.test",time:"2020-01-01T00:00:00Z",evidence:"fixture"};
 assert.equal(await post(consent),403);
 const preview=(market="TR",day="2026-01-09")=>api.GET(new Request("https://www.crelavo.com/api/admin/b2b-mail?recipients=1&market="+market+"&day="+day));
 assert.equal((await preview()).status,403);
 authorized=true;
 assert.equal((await preview("XX")).status,400);
 assert.equal((await preview("TR","2025-02-30")).status,400);
 const list=await (await preview()).json();
 assert.equal(list.more,true);assert.equal(list.emails.length,500);
 assert.equal(list.emails[0],"0@example.test");
 assert.deepEqual(filters,[["revoked_at",null],["b2b_sales_companies.country","TR"],["b2b_sales_companies.stage","do_not_contact"],["b2b_sales_companies.research_day","2026-01-09"]]);
 assert.equal(queued,0);
 console.log("PASS owner-only recipient preview, research date, consent filters, limit and no enqueue");
 assert.equal(await post(consent,"https://example.test"),403);
 assert.equal(await post({...consent,confirmed:false}),400);
 assert.equal(await post({...consent,evidence:""}),400);
 assert.equal(await post({...consent,time:"2999-01-01"}),400);
 blocked=true;assert.equal(await post(consent),409);
 blocked=false;assert.equal(await post(consent),200);
 assert.equal(inserted,1);
 const campaign={action:"queue",confirmed:true,emails:"Buyer@example.test\nbuyer@example.test",subject:"test",body:"example",country:"TR",campaign:"fixture"};
 assert.equal(await post({...campaign,subject:"example\nBcc: bad"}),400);
 assert.equal(await post({...campaign,emails:Array.from({length:501},(_,i)=>i+"@example.test").join("\n")}),400);
 assert.equal(await post(campaign),200);
 assert.equal(queued,1);
 assert.equal(await post({...campaign,reminder:"on",reminderBody:"follow"}),400);
 assert.equal(await post({...campaign,reminder:"on",reminderSubject:"x\nBcc: bad",reminderBody:"follow"}),400);
 assert.equal(queued,1);

 delete require.cache[require.resolve("./studio-agent-test-loader.cjs")];
 const readApi=require("./studio-agent-test-loader.cjs").load("src/app/api/admin/b2b-mail/route.ts",{
 "@/lib/admin-guard":{requireAdminPermission:()=>({ok:authorized,context:{source:"env-session"}})},
 "@/lib/supabase":{supabaseAdmin:()=>({rpc(name){assert.equal(name,"b2b_campaign_metrics");return {data:[{campaign_name:"fixture",accepted:1}]};},from(table){
   return {select(){return this},eq(){return this},is(){return this},lte(){return this},
     then(resolve){resolve({count:table==="b2b_email_consent"?0:2,error:null})}};
 }})},
 "@/lib/providers/env":{optionalProviderEnv:()=>undefined},
 "@/lib/b2b-scheduled-research":{researchDay:()=>"2026-12-21"}
 });
 const get=()=>readApi.GET(new Request("https://www.crelavo.com/api/admin/b2b-mail"));
 authorized=false;assert.equal((await get()).status,403);
 authorized=true;const stats=await get();assert.equal(stats.status,200);const result=await stats.json();
 assert.equal(result.campaigns[0].accepted,1);assert.equal(result.consented,0);assert.equal(result.dailyLimit,500);assert.equal(result.pending,2);
 console.log("PASS owner-only consent, evidence, suppression, origin, campaign validation and address deduplication");
}
test().catch(e=>{console.error(e);process.exitCode=1});
