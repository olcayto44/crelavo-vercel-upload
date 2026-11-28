const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {withWebsiteUsage,createWebsiteUsageJournal}=load("src/lib/assistant-work/website-usage-journal.ts");
const {summarizeWebsiteUsage}=load("src/lib/assistant-work/website-usage-finance.ts");
const userId="11111111-1111-4111-8111-111111111111",productionId="22222222-2222-4222-8222-222222222222",planHash="a".repeat(64);
(async()=>{
 let events=[],calls=0;
 const journal=createWebsiteUsageJournal({userId,productionId,planHash},async(name,args)=>{assert.equal(name,"website_provider_usage_record");assert.equal(args.p_user,userId);assert.equal(args.p_production,productionId);assert.equal(args.p_hash,planHash);events.push(args.p_action);return {data:true,error:null};});
 await withWebsiteUsage(journal,"text-1",10000,async()=>{calls++;return {receipt:{id:"sample"}}},r=>r.receipt);
 assert.deepEqual(events,["start","metered"]);assert.equal(calls,1);
 events=[];await assert.rejects(withWebsiteUsage(journal,"text-2",10000,async()=>{calls++;throw Error("timeout")},r=>r.receipt));assert.deepEqual(events,["start","uncertain"]);
 await assert.rejects(withWebsiteUsage(async()=>{throw Error("storage")},"text-1",10000,async()=>{calls++;},()=>({})));assert.equal(calls,2);
 const base={production_id:productionId,operation:"text-1",state:"metered",ceiling_micro_usd:10000,estimated_micro_usd:400,provider_request_id:"chatcmpl-example"};
 const unknown={...base,operation:"image-home",state:"uncertain",ceiling_micro_usd:40000,estimated_micro_usd:null,provider_request_id:null};
 const summary=summarizeWebsiteUsage([base,unknown],2);assert.deepEqual(summary,{jobs:1,metered:1,unconfirmed:1,estimatedMicroUSD:400,unconfirmedCeilingMicroUSD:40000,actualMicroUSD:null,netProfitMicroUSD:null});
 assert.equal(summarizeWebsiteUsage([base],2),null);assert.equal(summarizeWebsiteUsage([base,base],2),null);assert.equal(summarizeWebsiteUsage([{...base,estimated_micro_usd:10001}],1),null);assert.equal(summarizeWebsiteUsage([{...unknown,estimated_micro_usd:1}],1),null);assert.equal(summarizeWebsiteUsage(null,0),null);assert.equal(summarizeWebsiteUsage([],0).metered,0);
 console.log("PASS Website usage ledger: before-call claim, recorded receipt, uncertainty, no dispatch on failed claim, bounded reporting (offline)");
})().catch(e=>{console.error(e);process.exitCode=1;});
