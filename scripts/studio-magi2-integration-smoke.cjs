const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{load}=require("./studio-agent-test-loader.cjs");
const config=load("src/lib/studio-agent/customer-video-config.ts");
const base={VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://yahegfagwxvixjnybkaw.supabase.co",POYO_API_KEY:"fixture-only",CRELAVO_VIDEO_LIVE_RESULT_HOST:"media.example.test",CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED:"1",CRELAVO_VIDEO_CUSTOMER_DISPATCH_ENABLED:"1",CRELAVO_VIDEO_CUSTOMER_PUBLIC_ENABLED:"1",CRON_SECRET:"a".repeat(32)};
const id="11111111-1111-4111-8111-111111111111";
assert.equal(config.customerVideoUserAllowed(id,base),false);
assert.equal(config.customerVideoUserAllowed(id,{...base,CRELAVO_MAGI2_RELEASE_ACCEPTED:"1"}),false);
const ready={...base,CRELAVO_MAGI2_RELEASE_ACCEPTED:"1",CRELAVO_MAGI2_SCHEDULER_READY:"1"};
assert.equal(config.customerVideoUserAllowed(id,ready),true);
assert.equal(config.customerVideoUserAllowed(id,{...ready,VERCEL_ENV:"preview"}),false);
assert.equal(config.customerVideoUserAllowed(id,{...ready,CRON_SECRET:""}),false);
const route=fs.readFileSync("src/app/api/studio/video-live-reservation/route.ts","utf8"),worker=fs.readFileSync("src/lib/studio-agent/video-live-worker.ts","utf8"),delivery=fs.readFileSync("src/lib/studio-agent/video-live-delivery.ts","utf8");
assert(route.includes("confirmHold:z.literal(true)")&&route.includes("studio_video_live_enqueue")&&route.includes("customerVideoUserAllowed(c.owner)"));
assert(worker.indexOf("studio_video_live_claim")<worker.indexOf("studio_video_live_settle"));
assert(worker.indexOf("store.download")<worker.indexOf("studio_video_live_settle"));
assert(worker.includes("studio_video_live_release_failed")&&worker.includes("a.reported_credits===0"));
assert(delivery.includes('r.data?.state!=="settled"')&&delivery.includes("readback_unverified")&&delivery.includes("createSignedUrl(a.object_path,60"));
const client=fs.readFileSync("src/lib/studio-agent/conversation-client.ts","utf8"),editor=fs.readFileSync("src/components/studio/LocalVideoEditor.tsx","utf8");
const start=client.indexOf('String.raw`')+'String.raw`'.length;new vm.Script(client.slice(start,client.lastIndexOf('`;')));
assert(client.includes("confirmHold:true")&&client.includes("q.canRequestProduction===true")&&client.includes("privateReservationId="));
const {studioPrivateImportTarget}=load("src/lib/studio-private-video-import.ts");
assert.deepEqual(studioPrivateImportTarget(new URLSearchParams("privateReservationId="+id)),{kind:"video",id});
assert.equal(studioPrivateImportTarget(new URLSearchParams("privateReservationId="+id+"&assemblyBatchId="+id)),null);
assert(editor.includes("studioPrivateImportTarget(new URLSearchParams(window.location.search))")&&editor.includes("/api/studio/video-live-download?id=")&&editor.includes('verified.data.user?.id!==owner')&&editor.includes("await addFiles(transfer.files,()=>!controller.signal.aborted)")&&editor.includes("verifyPrivateVideoImportBytes(file,proof)"));
console.log("PASS MAGI-2 integration guard, queue and settlement contract, private delivery and editor wiring; no provider calls.");

const schedule=JSON.parse(fs.readFileSync("vercel.json","utf8"));assert.equal(schedule.crons.filter(c=>c.path==="/api/studio/customer-video-worker").length,1);assert.equal(schedule.crons.find(c=>c.path==="/api/studio/customer-video-worker").schedule,"*/2 * * * *");
let databaseReady=true,databaseChecks=0;let ticks=0,runwayTicks=0,auditTicks=0,wanTicks=0,runwayCustomerTicks=0;const {GET}=load("src/app/api/studio/customer-video-worker/route.ts",{"@/lib/studio-agent/central-database-readiness":{checkCentralDatabase:async()=>{databaseChecks++;return databaseReady?{ok:true}:{ok:false,reason:"billing_or_quota"}}},"@/lib/studio-agent/server-scene-worker":{serverSceneTick:async()=>"disabled"},"@/lib/studio-agent/spoken-customer":{spokenCustomerTick:async()=>"disabled"},"@/lib/studio-agent/music-customer":{musicCustomerTick:async()=>"disabled"},"@/lib/studio-agent/flux-customer":{fluxCustomerTick:async()=>"disabled"},"@/lib/studio-agent/runway-tagged-acceptance":{runwayTaggedAcceptance:async()=>"disabled"},"@/lib/studio-agent/runway-customer":{runwayCustomerTick:async()=>{runwayCustomerTicks++;return "disabled"}},"@/lib/studio-agent/wan-customer":{wanCustomerTick:async()=>{wanTicks++;return "disabled"}},"@/lib/studio-agent/runway-once-acceptance":{runwayOnceAcceptance:async()=>{runwayTicks++;return "disabled"}},"@/lib/studio-agent/provider-runtime-readiness":{recordStudioProviderReadiness:async()=>{}},"@/lib/studio-agent/magi2-runtime-readiness":{recordMagi2Readiness:async()=>{}},"@/lib/studio-agent/whop-historical-evidence":{recordWhopHistoricalEvidence:async()=>{auditTicks++}},"@/lib/studio-agent/video-live-worker":{videoLiveTick:async()=>{ticks++;return {state:"idle",processed:0}}}});
(async()=>{Object.assign(process.env,base);delete process.env.POYO_API_KEY;const run=async(url,secret)=>GET(new Request(url,{headers:{authorization:"Bearer "+secret}}));const url="https://www.crelavo.com/api/studio/customer-video-worker";assert.equal((await run(url,"wrong")).status,401);assert.equal((await run("https://example.test/api/studio/customer-video-worker",base.CRON_SECRET)).status,403);let r=await run(url,base.CRON_SECRET);assert.equal(r.status,200);assert.equal((await r.json()).state,"disabled");assert.equal(ticks,0);assert.equal(wanTicks,1);assert.equal(runwayCustomerTicks,1);process.env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED="0";assert.equal((await run(url,base.CRON_SECRET)).status,200);assert.equal(wanTicks,1);assert.equal(runwayCustomerTicks,1);process.env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED="1";process.env.POYO_API_KEY="fixture-only";r=await run(url,base.CRON_SECRET);assert.equal(r.status,200);assert.equal(ticks,1);process.env.VERCEL_URL="fixture-production.vercel.app";process.env.VERCEL_PROJECT_PRODUCTION_URL="fixture-alias.vercel.app";assert.equal((await run("https://fixture-production.vercel.app/api/studio/customer-video-worker",base.CRON_SECRET)).status,200);assert.equal((await run("https://fixture-alias.vercel.app/api/studio/customer-video-worker",base.CRON_SECRET)).status,200);assert.equal((await run("https://unrelated.vercel.app/api/studio/customer-video-worker",base.CRON_SECRET)).status,403);assert.equal((await run("https://fixture-production.vercel.app/api/studio/customer-video-worker","wrong")).status,401);process.env.VERCEL_ENV="preview";assert.equal((await run("https://fixture-production.vercel.app/api/studio/customer-video-worker",base.CRON_SECRET)).status,403);assert.equal(ticks,3);assert.equal(runwayTicks,3);assert.equal(auditTicks,5);assert.equal(wanTicks,4);assert.equal(runwayCustomerTicks,4);assert.equal(databaseChecks,5);process.env.VERCEL_ENV="production";databaseReady=false;const unavailable=await run(url,base.CRON_SECRET);assert.equal(unavailable.status,503);assert.deepEqual(await unavailable.json(),{ok:false,state:"database_unavailable",reason:"billing_or_quota",processed:0,paidDispatch:false});assert.equal(databaseChecks,6);assert.equal(ticks,3);assert.equal(auditTicks,5);assert.equal(wanTicks,4);assert.equal(runwayCustomerTicks,4);assert.equal(runwayTicks,3);console.log("PASS scheduler authentication, disabled safe response and simulated worker invocation.");})().catch(e=>{console.error(e);process.exitCode=1;});

require("node:child_process").execFileSync(process.execPath,["scripts/studio-core-readiness-smoke.cjs"],{stdio:"inherit"});

require("node:child_process").execFileSync(process.execPath,["scripts/studio-reference-runtime-smoke.cjs"],{stdio:"inherit"});

const {orderedVideoLanes,tickVideoLanes}=load("src/lib/studio-agent/video-lane-scheduler.ts");
(async()=>{
 assert.deepEqual(orderedVideoLanes(0),["magi","wan","runway","flux","music","spoken"]);
 assert.deepEqual(orderedVideoLanes(120000),["wan","runway","flux","music","spoken","magi"]);
 assert.deepEqual(orderedVideoLanes(240000),["runway","flux","music","spoken","magi","wan"]);
 const calls=[],busy={magi:async()=>{calls.push("magi");return {state:"processing",processed:1}},wan:async()=>{calls.push("wan");return {state:"billing_pending",processed:0}},runway:async()=>{calls.push("runway");return {state:"submitted",processed:1}},flux:async()=>{calls.push("flux");return {state:"processing",processed:1}},music:async()=>{calls.push("music");return {state:"processing",processed:1}},spoken:async()=>{calls.push("spoken");return {state:"processing",processed:1}}};
 for(let slot=0;slot<12;slot++){const result=await tickVideoLanes(busy,slot*120000);assert.equal(result.active,orderedVideoLanes(slot*120000)[0]);}
 assert.deepEqual(calls,["magi","wan","runway","flux","music","spoken","magi","wan","runway","flux","music","spoken"]);
 calls.length=0;
 const unknown=await tickVideoLanes({...busy,magi:async()=>{calls.push("magi");throw Error("ambiguous")}},0);
 assert.equal(unknown.ok,false);assert.deepEqual(calls,["magi"]);
 calls.length=0;
 const other=await tickVideoLanes(busy,120000);assert.equal(other.active,"wan");assert.deepEqual(calls,["wan"]);
 const allIdle=await tickVideoLanes({magi:async()=>({state:"disabled",processed:0}),wan:async()=>({state:"idle",processed:0}),runway:async()=>({state:"idle",processed:0}),flux:async()=>({state:"idle",processed:0}),music:async()=>({state:"idle",processed:0}),spoken:async()=>({state:"idle",processed:0})},0);
 assert.equal(allIdle.active,null);assert.equal(allIdle.state,"disabled");
 console.log("PASS rotating scheduler: all three provider lanes get priority even with a pending receipt; ambiguous attempts stop the current tick without fallback.");
})().catch(e=>{console.error(e);process.exitCode=1});
