const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {handleProductionDispatch}=load("src/lib/studio-agent/production-dispatch.ts");
const userId="11111111-1111-4111-8111-111111111111",projectId="22222222-2222-4222-8222-222222222222",productionId="33333333-3333-4333-8333-333333333333",planHash="a".repeat(64);
const {websiteProductionQuote,selectProductionRoute}=load("src/lib/studio-agent/production-routing.ts");
const quote=websiteProductionQuote({userId,projectId,productionId,planHash,packId:"landing_page",storedCredits:500,estimatedCredits:500});
const input={categoryId:"website",projectId,planHash,action:"dispatch",confirmProduction:true,quoteHash:quote.quoteHash,approvedCredits:500};
const studio={id:projectId,user_id:userId,category_id:"website",production_id:productionId};
const website={id:productionId,user_id:userId,production_type:"website",status:"pending",estimated_credits:500,output_json:{websiteAssistant:{phase:"approved",planHash,approvedHash:planHash,packId:"landing_page",credits:500}}};
let calls=0;
const deps={authenticate:async()=>userId,loadStudio:async(u,p)=>{assert.equal(u,userId);assert.equal(p,projectId);return studio;},loadWebsite:async(u,p)=>{assert.equal(u,userId);assert.equal(p,productionId);return website;},adapter:{enabled:()=>true,execute:async(raw,actor)=>{calls++;assert.deepEqual(raw,{productionId,planHash});assert.deepEqual(actor,{id:userId});return {status:200,payload:{ok:true,state:"ready",productionId,charged:500,previewUrl:"/api/productions/"+productionId+"/delivery?file=preview",deliveryZipUrl:"/api/productions/"+productionId+"/delivery?file=zip"}};}}};
const run=(body=input,d=deps)=>handleProductionDispatch(new Request("https://example.test/api/studio/production",{method:"POST",body:JSON.stringify(body)}),d);
(async()=>{
 for(const [body,d,status] of [
 [input,{...deps,authenticate:async()=>null},401],
 [input,{...deps,adapter:{...deps.adapter,enabled:()=>false}},503],
 [{...input,confirmProduction:false},deps,400],
 [{...input,categoryId:"video"},deps,400],
 [{...input,userId},deps,400],
 [{...input,productionId},deps,400],
 [input,{...deps,loadStudio:async()=>({...studio,user_id:productionId})},404],
 [input,{...deps,loadStudio:async()=>({...studio,production_id:null})},404],
 [input,{...deps,loadWebsite:async()=>({...website,user_id:productionId})},404],
 [input,{...deps,loadWebsite:async()=>({...website,output_json:{websiteAssistant:{phase:"mock_approved",planHash,approvedHash:planHash,packId:"landing_page",credits:500}}})},409],
 [{...input,planHash:"b".repeat(64)},deps,409],
 [{...input,approvedCredits:1},deps,409],
 [{...input,quoteHash:"b".repeat(64)},deps,409],
 [input,{...deps,loadWebsite:async()=>({...website,estimated_credits:499})},409],
 [input,{...deps,loadStudio:async()=>{throw Error("offline")}},503]
 ]){const r=await run(body,d);assert.equal(r.status,status);assert.equal((await r.json()).ok,false);}
 assert.equal(calls,0);
 const large=await handleProductionDispatch(new Request("https://example.test/api/studio/production",{method:"POST",body:JSON.stringify({padding:"x".repeat(5000)})}),deps);
 assert.equal(large.status,413);assert.equal((await large.json()).code,"request_too_large");assert.equal(calls,0);
 const estimate=await run({categoryId:"website",projectId,planHash,action:"quote"},{...deps,adapter:{...deps.adapter,enabled:()=>false}});
 assert.equal(estimate.status,200);const priced=await estimate.json();assert.equal(priced.credits,500);assert.equal(priced.quoteHash,quote.quoteHash);assert.equal(priced.dispatchEnabled,false);assert.equal(priced.route.realAI,true);assert.equal(priced.platformOperatingCostMicroUSD,null);assert.equal(calls,0);
 assert.equal(selectProductionRoute("video","image_generate"),null);assert.equal(selectProductionRoute("image","image_generate").remoteProviderCostMicroUSD,null);
 const adminQuote=websiteProductionQuote({userId,projectId,productionId,planHash,packId:"website_basic_admin",storedCredits:3500,estimatedCredits:3500});
 assert.equal(adminQuote.credits,3500);assert.equal(adminQuote.executionReady,false);
 assert.throws(()=>websiteProductionQuote({userId,projectId,productionId,planHash,packId:"website_basic_admin",storedCredits:3499,estimatedCredits:3499}));
 const ready=await run();assert.equal(ready.status,200);assert.equal((await ready.json()).chargedCredits,500);assert.equal(calls,1);
 const unknown=await run(input,{...deps,adapter:{...deps.adapter,execute:async()=>{calls++;throw Error("timeout");}}});
 assert.equal(unknown.status,409);assert.equal((await unknown.json()).state,"reconciliation_required");assert.equal(calls,2);
 for(const phase of ["reserved","awaiting_payment"]){
  const recovered={...website,output_json:{websiteAssistant:{...website.output_json.websiteAssistant,phase}}};
  const d={...deps,loadWebsite:async()=>recovered};
  const q=await run({categoryId:"website",projectId,planHash,action:"quote"},d);assert.equal(q.status,200);assert.equal(calls,2);
  const resumed=await run(input,{...d,adapter:{...deps.adapter,execute:async(raw,actor)=>{assert.deepEqual(raw,{productionId,planHash});assert.deepEqual(actor,{id:userId});return {status:200,payload:{ok:true,state:"already_ready",productionId,charged:0}};}}});
  assert.equal(resumed.status,200);assert.equal((await resumed.json()).chargedCredits,0);
 }
 for(const phase of ["generating","generation_failed","draft"]){
  const r=await run(input,{...deps,loadWebsite:async()=>({...website,output_json:{websiteAssistant:{...website.output_json.websiteAssistant,phase}}})});
  assert.equal(r.status,409);assert.equal(calls,2);
 }
 const direct={categoryId:"website",projectId:productionId,projectSource:"website_production",planHash};
 const directDeps={...deps,loadStudio:async()=>{throw Error("must not query pilot table");}};
 const directQuote=await run({...direct,action:"quote"},directDeps);
 assert.equal(directQuote.status,200);const dq=await directQuote.json();assert.equal(dq.credits,500);assert.equal(calls,2);
 const directDispatch={...direct,action:"dispatch",confirmProduction:true,quoteHash:dq.quoteHash,approvedCredits:500};
 for(const [body,d,status] of [
  [directDispatch,{...directDeps,loadWebsite:async()=>({...website,user_id:projectId})},404],
  [directDispatch,{...directDeps,loadWebsite:async()=>({...website,id:projectId})},404],
  [directDispatch,{...directDeps,loadWebsite:async()=>({...website,production_type:"video"})},404],
  [{...directDispatch,quoteHash:quote.quoteHash},directDeps,409],
  [{...directDispatch,projectSource:"bad"},directDeps,400],
  [directDispatch,{...directDeps,adapter:{...deps.adapter,enabled:()=>false}},503]
 ])assert.equal((await run(body,d)).status,status);
 assert.equal(calls,2);
 const directReady=await run(directDispatch,directDeps);assert.equal(directReady.status,200);assert.equal((await directReady.json()).chargedCredits,500);assert.equal(calls,3);
 let queued=0,cancelled=0;
 const queueDeps={...directDeps,enqueue:async(u,p,h,c)=>{assert.deepEqual([u,p,h,c],[userId,productionId,planHash,500]);queued++;return "queued";},cancelQueue:async(u,p,h)=>{assert.deepEqual([u,p,h],[userId,productionId,planHash]);cancelled++;return true;}};
 const requestQueue={...directDispatch,deferUntilCredits:true};
 assert.equal((await run(requestQueue,directDeps)).status,503);
 assert.equal((await run({...requestQueue,confirmProduction:false},queueDeps)).status,400);
 assert.equal((await run({...requestQueue,approvedCredits:1},queueDeps)).status,409);
 assert.equal(queued,0);
 const qres=await run(requestQueue,queueDeps);assert.equal(qres.status,202);const qout=await qres.json();assert.equal(qout.state,"queued");assert.equal(qout.chargedCredits,0);assert.equal(queued,1);assert.equal(calls,3);
 const cancel={...direct,action:"cancel_queue"};
 assert.equal((await run(cancel,{...queueDeps,loadWebsite:async()=>({...website,user_id:projectId})})).status,404);assert.equal(cancelled,0);
 assert.equal((await run(cancel,queueDeps)).status,200);assert.equal(cancelled,1);assert.equal(calls,3);
 console.log("PASS normal Website project dispatch: no pilot table lookup, owner and category fences, exact quote, one dispatch");
 console.log("studio-production-dispatch-smoke ok: verified owner, persisted approval, explicit confirmation, disabled gates, one dispatch, no retry (offline)");
})().catch(e=>{console.error(e);process.exitCode=1;});
