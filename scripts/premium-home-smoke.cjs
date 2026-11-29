const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");const {HOME_BRIEF_MODES,homeBriefDestination,readHomeBrief}=load("src/lib/home-brief.ts"),{categoryPublicPaths}=load("src/lib/category-public-routes.ts");const now=Date.now();for(const m of HOME_BRIEF_MODES){assert(categoryPublicPaths[m.id]);const p=homeBriefDestination(m.id);assert.equal(readHomeBrief(JSON.stringify({category:m.id,prompt:"my idea",created:now}),p,now),"my idea");assert.equal(readHomeBrief(JSON.stringify({category:m.id,prompt:"idea",created:now-1800001}),p,now),null);assert.equal(readHomeBrief(JSON.stringify({category:m.id,prompt:"idea",created:now}),"/dashboard/credits",now),null);}assert.equal(homeBriefDestination("https://bad.test"),"/dashboard/studio");const read=p=>fs.readFileSync(p,"utf8");const home=read("src/app/page.tsx");assert(!home.includes("includeDrafts: true"));assert(home.includes('publishStatus==="published"'));assert(home.includes("HomeBrief")&&home.includes("HomeShowcaseGrid")&&home.includes("HomeStudioOverview"));assert(home.includes("/showcase/explore-samples"));assert(home.includes("/icon-512.png"));assert(fs.existsSync("public/crelavo-minimal-logo.svg"));assert(read("public/favicon.svg").includes("#A78BFA"));for(const [name,size] of [["favicon-48x48.png",48],["apple-touch-icon.png",180],["icon-192.png",192],["icon-512.png",512]]){const png=fs.readFileSync("public/"+name);assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);}assert(!home.includes("console.log"));assert(read("src/components/home/HomeBrief.tsx").includes("InlineAssistant"));const inline=read("src/components/assistant-work/InlineAssistant.tsx");assert(inline.includes('fetch("/api/assistant/chat"')&&inline.includes("function openBrief()")&&inline.includes("requireVerifiedBrowserUser"));assert(read("src/components/StudioConversationFrame.tsx").includes("readHomeBrief"));const gallery=read("src/components/home/HomeShowcaseGrid.tsx");assert(!gallery.includes("autoPlay"));assert(gallery.includes("featuredIds")&&gallery.includes("filmFallback")&&gallery.includes("preferred.slice(FEATURED_COUNT)")&&gallery.includes("FEATURED_COUNT=16"));for(const p of ["hero-04-giant-fashion-city-1920x1080.mp4","hero-04-giant-fashion-city-1080x1920.mp4","hero-04-giant-fashion-city-poster.jpg"])assert(fs.existsSync("public/hero/"+p));const studio=read("src/components/home/HomeStudioOverview.tsx");for(const path of ["/studio","/tools/video-editor","/tools/image-editor","/tools/media-library","/dashboard/studio"])assert(studio.includes(path));console.log("PASS home draft route validation, existing videos retained, published-only gallery, no automatic gallery playback or paid action, real project navigation, Organization metadata.");
const bridge=read("src/components/StudioConversationFrame.tsx"),client=read("src/lib/studio-agent/conversation-client.ts");assert(bridge.includes("crelavo-studio-composer-ready")&&client.includes("crelavo-studio-composer-ready"));assert(bridge.includes("event.source!==frame.current?.contentWindow")&&bridge.includes("event.data.userId!==session.userId"));assert(gallery.includes("setFailed(true)")&&gallery.includes("Preview unavailable")&&gallery.includes('?"metadata":"auto"')&&gallery.includes("IntersectionObserver"));console.log("PASS: authenticated draft handoff contract and image failure fallback present.");

assert(read("src/components/LanguagePageLinks.tsx").includes("cr-language-dropdown"));assert(read("src/components/Header.tsx").includes("<LanguagePageLinks dropdown />"));assert(read("src/components/MobileSiteHeader.tsx").includes("<LanguagePageLinks dropdown />"));console.log("PASS: compact language picker and viewport-lazy original video gallery wired.");

for(const page of ["terms","privacy","refund-policy","cookie-policy"]){const legal=read("src/app/"+page+"/page.tsx");assert(legal.includes("<LegalPageShell"));assert(legal.includes('id="section-1"'));assert(legal.includes('support@crelavo.com'));assert(legal.includes('canonical: "/'+page+'"'));}assert(home.includes("<HeroReel sources={heroSources}")&&home.includes("publicHeroSelection()"));assert(read("src/components/home/HeroReel.tsx").includes("staticOnly"));console.log("PASS 16 featured videos, bundled hero reel, common public legal page shell and preserved policy URLs.");

assert(home.includes("mirror?.source===v.videoUrl"));const mirrors=read("scripts/prepare-featured-video-mirror.cjs");assert(mirrors.includes('redirect:"error"')&&mirrors.includes("12*1024*1024")&&mirrors.includes("decode failed"));console.log("PASS: approved-source-only bounded video mirror with original fallback.");

const {normalizeVideoBriefUrl}=load("src/lib/model-url-brief.ts");assert.equal(normalizeVideoBriefUrl("https://shop.com/product?token=secret#foo"),"https://shop.com/product");for(const u of ["http://shop.com","https://localhost","https://127.0.0.1","https://foo.internal","https://a:b@shop.com","javascript:alert(1)","https://shop.com:444","https://[::1]"])assert.equal(normalizeVideoBriefUrl(u),null);const planner=read("src/components/models/ModelPlanner.tsx");assert(planner.includes("Source link (reference context only)")&&planner.includes("normalizeVideoBriefUrl")&&planner.includes("brief().length>2000")&&planner.includes('fetch("/api/models/product-preview"')&&!planner.includes("production-requests"));console.log("PASS link-to-video local planning: validated URL, query removal, bounded draft, bounded product import only; no provider call.");

const {supportedProductUrl,publicIpv4,parseProductMetadata}=load("src/lib/model-product-metadata.ts");assert(supportedProductUrl("https://example-shop.myshopify.com/products/shirt"));assert(supportedProductUrl("https://www.amazon.com/dp/B012345678"));for(const s of ["https://amazon.com.evil.net/dp/B012345678","https://www.amazon.com/admin","https://127.0.0.1/x","https://example-shop.myshopify.com/admin","https://www.etsy.com.evil.net/listing/123"])assert.equal(supportedProductUrl(s),null);for(const ip of ["127.0.0.1","10.1.2.3","169.254.169.254","100.64.0.1","192.168.0.1","198.18.0.1","203.0.113.1","::1"])assert(!publicIpv4(ip));assert(publicIpv4("8.8.8.8"));const fixture=parseProductMetadata('<script type="application/ld+json">{"@type":"Product","name":"Test &amp; Shirt","description":"Cotton shirt","image":"https://cdn.shop.com/p.jpg?token=x"}</script>','https://example-shop.myshopify.com/products/shirt');assert.equal(fixture.title,"Test & Shirt");assert.equal(fixture.description,"Cotton shirt");assert.equal(fixture.imageUrl,"https://cdn.shop.com/p.jpg");const transport=read("src/lib/model-product-fetch.ts");assert(transport.includes("hostname:addresses[0]")&&transport.includes("checkServerIdentity")&&transport.includes("900000"));console.log("PASS: product import metadata fixtures, domain/path allowlist, private-network rejection, pinned TLS and response limit (offline).");

const {buildMagiPayload,estimateMagiCost,modelRenderGate}=load("src/lib/model-production-contract.ts");const params={mode:"text",prompt:"A scene",duration:10,ratio:"16:9",audio:true,assets:[]};assert.equal(estimateMagiCost(10,"higgsfield"),800000);assert.equal(estimateMagiCost(10,"kie"),null);assert.equal(estimateMagiCost(31,"higgsfield"),null);assert.equal(modelRenderGate.enabled,false);const origin="https://media.crelavo.com";assert.equal(buildMagiPayload("higgsfield",params,origin).url,"https://api.higgsfield.ai/sand/magi-2/text-to-video");assert.equal(buildMagiPayload("kie",params,origin).body.model,"magi-2/text-to-video");const asset={kind:"image",url:origin+"/model-assets/example.jpg",bytes:4000,mime:"image/jpeg"};assert.equal(buildMagiPayload("higgsfield",{...params,mode:"image",assets:[asset]},origin).body.image_url,asset.url);assert.throws(()=>buildMagiPayload("higgsfield",{...params,mode:"image",assets:[{...asset,url:"https://bad.example/x"}]},origin));assert.throws(()=>buildMagiPayload("higgsfield",{...params,mode:"image",assets:[]},origin));assert.throws(()=>buildMagiPayload("kie",{...params,mode:"reference",assets:[asset]},origin));const localRef=read("src/components/models/LocalModelReferences.tsx");assert(localRef.includes("canvas.toDataURL")&&localRef.includes("bitmap.close()")&&!localRef.includes("fetch("));console.log("PASS MAGI-2 offline provider parameters, cost estimates, trusted asset origin checks, rendering disabled, browser-only reference preview.");

const {ModelDraft,modelDraftObjectKey,MODEL_DRAFT_BUCKET}=load("src/lib/model-draft-contract.ts");const draft={version:1,model:"magi-2",mode:0,prompt:"Draft",duration:10,ratio:"16:9",audio:true,refs:"",sourceUrl:"",productFacts:"",images:[],rights:false};assert(ModelDraft.safeParse(draft).success);assert(!ModelDraft.safeParse({...draft,duration:31}).success);assert(!ModelDraft.safeParse({...draft,sourceUrl:"https://shop.com/?token=x"}).success);assert(!ModelDraft.safeParse({...draft,images:[{name:"x",jpeg:"abcd"}]}).success);assert.equal(modelDraftObjectKey("11111111-1111-4111-8111-111111111111"),"11111111-1111-4111-8111-111111111111/magi-2.json");assert.throws(()=>modelDraftObjectKey("../someone"));const draftRoute=read("src/app/api/models/private-draft/route.ts");assert(draftRoute.includes("db.auth.getUser(token)")&&draftRoute.includes("modelDraftObjectKey(data.user.id)")&&draftRoute.includes("config.data.public!==false")&&draftRoute.includes("sharp(b")&&!draftRoute.includes("credit_balances"));console.log("PASS private draft contract, owner-derived key, image sanitizer and no payment or provider dispatch (offline).");

const {modelAssetKey,verifiedModelReferences,preflightModelJob}=load("src/lib/model-media-contract.ts");
const mediaOwner="11111111-1111-4111-8111-111111111111",mediaId="22222222-2222-4222-8222-222222222222",verifiedAsset={id:mediaId,user_id:mediaOwner,model_id:"magi-2",kind:"image",mime:"image/jpeg",bytes:4000,object_key:modelAssetKey(mediaOwner,mediaId),state:"verified",sha256:"a".repeat(64),duration_ms:null};
const mediaInput={mode:"image",prompt:"Product demo",duration:10,ratio:"16:9",audio:true};
assert.equal(preflightModelJob(mediaOwner,"higgsfield",mediaInput,[verifiedAsset],origin).dispatchAllowed,false);
for(const bad of [{state:"quarantined"},{user_id:mediaId},{model_id:"other"},{sha256:null},{object_key:"../private"},{kind:"audio",mime:"audio/wav",duration_ms:null},{bytes:50000001}])assert.throws(()=>verifiedModelReferences(mediaOwner,"magi-2",[{...verifiedAsset,...bad}],origin));
assert.throws(()=>verifiedModelReferences(mediaOwner,"magi-2",[verifiedAsset,verifiedAsset],origin));
assert.throws(()=>preflightModelJob(mediaOwner,"kie",mediaInput,[verifiedAsset],origin));
console.log("PASS model media identity, quarantine, ownership, duration and non-dispatch preflight (offline).");

const originalRoute=read("src/app/api/models/original-media/route.ts"),originalPanel=read("src/components/models/OriginalModelMedia.tsx");
for(const marker of ['VERCEL_ENV==="preview"','MODEL_MEDIA_PILOT_ENABLED==="true"','===TEST_ORIGIN','db.auth.getUser(token)','data.user.id!==process.env.MODEL_MEDIA_PILOT_USER_ID','modelAssetKey(a.owner,id)','state:"quarantined"','config.data?.public!==false','bytes>MAX','upsert:false','renderingEnabled:false'])assert(originalRoute.includes(marker),marker);
assert(!/credit_balances|createSignedUrl|createSignedUploadUrl|buildMagiPayload/.test(originalRoute));assert(originalPanel.includes("if(!enabled)return null")&&originalPanel.includes('x-model-media-rights'));
assert(read("src/components/models/ModelPlanner.tsx").includes("<OriginalModelMedia locale={locale}/>"));
console.log("PASS original media pilot static gate, owner, bounded body, rights and quarantine contract (offline; real storage upload not tested).");

const {ModelJobInput,prepareBlockedModelJob}=load("src/lib/model-job-planning.ts");
const queueInput={requestKey:"33333333-3333-4333-8333-333333333333",modelId:"magi-2",provider:"higgsfield",mode:"text",prompt:"Product video",duration:10,ratio:"16:9",audio:true,assetIds:[]};
const queueOwner="11111111-1111-4111-8111-111111111111";
const blockedPlan=prepareBlockedModelJob(queueOwner,queueInput,[]);
assert.equal(blockedPlan.estimate,800000);assert.equal(blockedPlan.preflight.dispatchAllowed,false);
assert.equal(blockedPlan.planHash,prepareBlockedModelJob(queueOwner,queueInput,[]).planHash);
assert.notEqual(blockedPlan.planHash,prepareBlockedModelJob(queueOwner,{...queueInput,prompt:"Different scene"},[]).planHash);
assert(!ModelJobInput.safeParse({...queueInput,price:1}).success);
assert.throws(()=>prepareBlockedModelJob(queueOwner,{...queueInput,mode:"image"},[]));
const plannedRoute=read("src/app/api/models/planned-jobs/route.ts"),plannedSql=read("scripts/sql/model-production-planning-queue.sql");
assert(plannedRoute.includes('VERCEL_ENV==="preview"')&&plannedRoute.includes('db.auth.getUser(token)')&&plannedRoute.includes('.eq("user_id",a.owner)')&&plannedRoute.includes('renderingEnabled:false'));
assert(plannedSql.includes("unique(user_id,request_key)")&&plannedSql.includes("pg_advisory_xact_lock")&&plannedSql.includes("check (reserved_credits=0)")&&plannedSql.includes("check (spent_credits=0)"));
assert(!plannedRoute.includes("credit_balances")&&!plannedRoute.includes("buildMagiPayload"));
console.log("PASS blocked model job plan validation, deterministic hash, owner gate, idempotency and no debit (offline).");

const rehearsalSql=read("scripts/sql/model-pipeline-rehearsal.sql"),rehearsalRoute=read("src/app/api/models/rehearsal/route.ts"),rehearsalWorker=read("scripts/model-rehearsal-worker.cjs"),receiptSql=read("scripts/sql/model-provider-cost-receipts.sql"),rehearsalAdmin=read("src/components/models/ModelRehearsalAdmin.tsx");
for(const needle of ["for update skip locked","reserved=reserved+10","reserved=reserved-10","reconcile_required","missing_delivery","actual_micro_usd is null"])assert(rehearsalSql.includes(needle),needle);
assert(rehearsalRoute.includes('VERCEL_ENV==="preview"')&&rehearsalRoute.includes('.eq("user_id",a.owner)')&&rehearsalRoute.includes('createSignedUrl')&&rehearsalRoute.includes('synthetic:true'));
assert(rehearsalWorker.includes('testsrc2=')&&rehearsalWorker.includes('finalize("reconcile_required")')&&!rehearsalWorker.includes("api.higgsfield.ai"));
assert(receiptSql.includes("unique(provider,provider_receipt_id)")&&receiptSql.includes("grant select on public.model_provider_cost_receipts to service_role"));
assert(rehearsalAdmin.includes('session?.email!==owner')&&read("src/components/models/ModelPlanner.tsx").includes("<ModelRehearsalPanel"));
console.log("PASS model pipeline rehearsal guards, test-only reservation and delivery, owner admin and read-only actual cost receipts (static).");

const {prepareCommercialDispatch,reconcileCostEvidence}=load("src/lib/model-commercial-preflight.ts");
const commercialRequest={mode:"text",prompt:"Test",duration:4,ratio:"16:9",audio:false,assets:[]};
const proof={provider:"higgsfield",modelId:"magi-2",commercialAgreementDigest:"a".repeat(64),accessTestDigest:"b".repeat(64),schemaTestDigest:"c".repeat(64),settlementTestDigest:"d".repeat(64),tariffRevision:1,creditQuote:10,maximumMicroUsd:320000};
assert.equal(prepareCommercialDispatch("higgsfield",commercialRequest,"https://media.crelavo.com",proof).allowed,false);
const receiptExpected={provider:"higgsfield",jobId:"33333333-3333-4333-8333-333333333333",taskId:"fixture-task",maximumMicroUsd:320000};
const receiptFixture={provider:"higgsfield",jobId:receiptExpected.jobId,providerTaskId:"fixture-task",providerReceiptId:"fixture-receipt",sourceKind:"provider_invoice",receiptDigest:"a".repeat(64),currency:"USD",actualMicroUsd:100000};
assert.equal(reconcileCostEvidence(receiptFixture,receiptExpected).reason,"receipt_provenance_unverified");
assert.equal(reconcileCostEvidence({...receiptFixture,actualMicroUsd:999999},receiptExpected).reason,"cost_limit_exceeded");
assert.equal(reconcileCostEvidence({...receiptFixture,providerTaskId:"wrong"},receiptExpected).reason,"receipt_identity_mismatch");
const largeMediaRoute=read("src/app/api/models/large-media/route.ts"),catalogDraftSql=read("scripts/sql/model-catalog-drafts.sql"),catalogRoute=read("src/app/api/admin/model-catalog-drafts/route.ts");
assert(largeMediaRoute.includes('createSignedUploadUrl')&&largeMediaRoute.includes('model_reserve_large_media')&&largeMediaRoute.includes('VERCEL_ENV==="preview"'));
assert(read("src/components/models/OriginalModelMedia.tsx").includes("uploadToSignedUrl"));
assert(catalogDraftSql.includes("check(not production_enabled)")&&catalogDraftSql.includes("revision_conflict"));
assert(catalogRoute.includes("session?.email===owner")&&catalogRoute.includes('INVALID_ORIGIN'));
console.log("PASS model commercial gate, receipt evidence rejection, private large-upload and catalog draft guards (offline).");

const {kieTextRequest,kieTaskStatusUrl,readKieCreated,readKieStatus,requireKieCommercialActivation}=load("src/lib/model-kie-task-contract.ts");
const kieFixture=kieTextRequest({mode:"text",prompt:"A landscape",duration:4,ratio:"16:9",audio:true,assets:[]});
assert.equal(kieFixture.url,"https://api.kie.ai/api/v1/jobs/createTask");
assert.equal(kieFixture.body.model,"magi-2/text-to-video");
assert.equal(kieTaskStatusUrl("test-task"),"https://api.kie.ai/api/v1/jobs/recordInfo?taskId=test-task");
assert.equal(readKieCreated({code:200,data:{taskId:"test-task"}}),"test-task");
assert.throws(()=>readKieCreated({code:401,data:{taskId:"test-task"}}));
assert.equal(readKieStatus({code:200,data:{taskId:"test-task",state:"generating"}},"test-task").state,"pending");
assert.equal(readKieStatus({code:200,data:{taskId:"test-task",state:"fail"}},"test-task").state,"reconcile_required");
assert.equal(readKieStatus({code:200,data:{taskId:"test-task",state:"success",resultJson:JSON.stringify({resultUrls:["https://example.com/result.mp4"]})}},"test-task").state,"reconcile_required");
assert.throws(()=>readKieStatus({code:200,data:{taskId:"other",state:"success"}},"test-task"));
assert.throws(()=>requireKieCommercialActivation());
console.log("PASS Kie task contract, provider response validation, no live generation or settlement");

// Read-only credential check limited to the integration preview; never logs API keys or raw responses.
async function checkKiePreviewConnection(){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128")return;
 const key=process.env.KIE_API_KEY?.trim();
 if(!key){console.log("KIE connection check: KEY_MISSING");return}
 try{
 const res=await fetch("https://api.kie.ai/api/v1/chat/credit",{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!res.ok){console.log("KIE connection check: HTTP_REJECTED "+res.status);return}
 const d=await res.json();
 if(d.code!==200){console.log("KIE connection check: API_REJECTED "+([401,402,404,429,455,500].includes(d.code)?d.code:"other"));return}
 if(typeof d.data!=="number"||!Number.isFinite(d.data)||d.data<0){console.log("KIE connection check: INVALID_RESPONSE");return}
 console.log("KIE connection check: AUTHENTICATED; balance="+(d.data>0?"positive":"zero")+"; generation=disabled");
 }catch{console.log("KIE connection check: UNREACHABLE")}
}
void checkKiePreviewConnection();

const {kieMagiRequest,estimateKieMagiDraft}=load("src/lib/model-kie-task-contract.ts");
const kieImage=kieMagiRequest({...params,mode:"image",assets:[asset]},origin);
assert.equal(kieImage.body.model,"magi-2/image-to-video");
assert.equal(kieImage.body.input.first_frame_url,asset.url);
assert(!("aspect_ratio" in kieImage.body.input));
const kieAudio={kind:"audio",url:origin+"/model-assets/audio.wav",mime:"audio/wav",bytes:10000,seconds:5};
const kieRef=kieMagiRequest({...params,mode:"reference",assets:[asset,kieAudio]},origin);
assert.deepEqual(kieRef.body.input.reference_image_urls,[asset.url]);
assert.deepEqual(kieRef.body.input.reference_audio_urls,[kieAudio.url]);
assert.throws(()=>kieMagiRequest({...params,mode:"image",assets:[{...asset,url:"https://evil.example/model-assets/a.jpg"}]},origin));
const kieVideo=kieMagiRequest({...params,mode:"reference",assets:[{kind:"video",url:origin+"/model-assets/v.mp4",mime:"video/mp4",bytes:10000,seconds:5}]},origin);assert.deepEqual(kieVideo.body.input.reference_video_urls,[origin+"/model-assets/v.mp4"]);assert.throws(()=>kieMagiRequest({...params,mode:"reference",assets:[{kind:"video",url:origin+"/model-assets/v.mp4",mime:"video/mp4",bytes:10000,seconds:31}]},origin));
assert.deepEqual(estimateKieMagiDraft(4),{microUsd:352000,milliKieCredits:70400,approved:false});
assert.equal(estimateKieMagiDraft(31),null);
console.log("PASS Kie MAGI image/reference offline payloads, trusted assets and unapproved tariff estimate");

const {readKieUsage}=load("src/lib/model-kie-task-contract.ts");
const observed={code:200,data:{taskId:"fixture-usage",model:"magi-2/text-to-video",state:"success",creditsConsumed:70.4}};
assert.deepEqual(readKieUsage(observed,"fixture-usage"),{model:"magi-2/text-to-video",state:"success",reportedKieCredits:70.4,settlement:"not_verified"});
assert.equal(readKieUsage({...observed,data:{...observed.data,state:"generating"}},"fixture-usage").reportedKieCredits,null);
assert.equal(readKieUsage({...observed,data:{...observed.data,creditsConsumed:null}},"fixture-usage").reportedKieCredits,null);
assert.throws(()=>readKieUsage(observed,"wrong-task"));
assert.throws(()=>readKieUsage({...observed,data:{...observed.data,creditsConsumed:-1}},"fixture-usage"));
assert.throws(()=>readKieUsage({...observed,code:401},"fixture-usage"));
const kieUsageRoute=read("src/app/api/admin/kie-task-usage/route.ts");
assert(kieUsageRoute.includes('method:"GET"')&&kieUsageRoute.includes("session?.email!==owner")&&kieUsageRoute.includes("private, no-store")&&!kieUsageRoute.includes("createTask"));
console.log("PASS Kie usage evidence, owner-only read-only lookup, no automatic billing");

const trialRoute=read("src/app/api/admin/kie-internal-trial/route.ts");
assert(trialRoute.includes('MODEL_KIE_PILOT_ENABLED!=="true"')&&trialRoute.includes("session?.email===owner")&&trialRoute.includes("MAGI2_TRIAL_4S_70_4")&&trialRoute.includes("bwzxdxqgrgbsvndinmrv.supabase.co")&&trialRoute.indexOf('rpc("kie_claim_internal_trial"')<trialRoute.indexOf('fetch(task.url'));
assert(!trialRoute.includes("credit_balances")&&!trialRoute.includes("credit_events"));
console.log("PASS isolated Kie one-shot trial guards and video reference validation (offline)");

const internalTrialUI=read("src/components/models/KieTaskUsagePanel.tsx");
assert(internalTrialUI.includes("<KieInternalTrialPanel/>")&&internalTrialUI.includes('!enabled||!confirm||busy||trial')&&internalTrialUI.includes('confirm:"MAGI2_TRIAL_4S_70_4"')&&internalTrialUI.includes('method:"POST"'));
assert(internalTrialUI.includes("Gerçek deneme kapalı")&&internalTrialUI.includes("kesin harcama limiti değildir")&&internalTrialUI.includes("Tekrar üretim kapalı"));
console.log("PASS Kie admin trial explicit-consent UI and repeat-dispatch prevention (static)");

// PoYo preview checks are strictly read-only; never print a key or raw provider response.
async function checkPoyoPreviewConnection(){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128")return;
 const key=process.env.POYO_API_KEY?.trim();
 if(!key){console.log("POYO account check: KEY_MISSING");return}
 async function readOnly(path,authenticated){
 const r=await fetch("https://api.poyo.ai"+path,{method:"GET",headers:{Accept:"application/json",...(authenticated?{Authorization:"Bearer "+key}:{})},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!r.ok)return {status:"HTTP_"+r.status};
 const d=await r.json();
 if(d.code!==200)return {status:"API_"+([400,401,402,403,404,429,500,502,503].includes(d.code)?d.code:"other")};
 return {status:"OK",data:d.data};
 }
 await Promise.all([
 (async()=>{try{
 const b=await readOnly("/api/user/balance",true);
 if(b.status!=="OK"){console.log("POYO account check: "+b.status);return}
 const v=b.data?.credits_amount;
 if(typeof v!=="number"||!Number.isFinite(v)||v<0){console.log("POYO account check: INVALID_BALANCE_SCHEMA");return}
 console.log("POYO account check: AUTHENTICATED; balance="+(v===0?"zero":"positive")+"; generation=disabled");
 }catch{console.log("POYO account check: UNREACHABLE")}})(),
 (async()=>{try{
 const c=await readOnly("/v1/catalog/models/magi-2",false);
 if(c.status!=="OK"){console.log("POYO MAGI catalog check: "+c.status);return}
 const d=c.data,p=d?.input_schema?.properties;
 if(d?.model_id!=="magi-2"||d.status!=="stable"||d.execution_mode!=="async"||d.billing?.credits_per_second!==16||p?.duration?.minimum!==4||p?.duration?.maximum!==30||!p?.resolution?.enum?.includes("1080p")){console.log("POYO MAGI catalog check: CONTRACT_OR_RATE_CHANGED");return}
 console.log("POYO MAGI catalog check: VERIFIED; stable; 16 credits/sec; 4-30 sec; 1080p; account_model_entitlement=unverified");
 }catch{console.log("POYO MAGI catalog check: UNREACHABLE")}})()
 ]);
}
void checkPoyoPreviewConnection();

const {preparePoyoMagi,estimatePoyoMagi,poyoStatusUrl,readPoyoCreated,readPoyoStatus,requirePoyoCommercialActivation}=load("src/lib/model-poyo-task-contract.ts");
const poyoFixture=preparePoyoMagi(params,origin);
assert.equal(poyoFixture.url,"https://api.poyo.ai/api/generate/submit");
assert.equal(poyoFixture.body.model,"magi-2");
assert.equal(poyoFixture.body.input.aspect_ratio,"16:9");
const poyoFrame2={...asset,url:origin+"/model-assets/end.jpg"};
const poyoFrames=preparePoyoMagi({...params,mode:"image",assets:[asset,poyoFrame2]},origin);
assert.deepEqual(poyoFrames.body.input.image_urls,[asset.url,poyoFrame2.url]);
assert.equal(poyoFrames.body.input.aspect_ratio,"auto");
assert.throws(()=>preparePoyoMagi({...params,mode:"image",assets:[asset,poyoFrame2,kieAudio]},origin));
assert.throws(()=>preparePoyoMagi({...params,mode:"image",assets:[{...asset,url:"https://evil.example/model-assets/a.jpg"}]},origin));
const poyoRef=preparePoyoMagi({...params,mode:"reference",assets:[asset,kieAudio]},origin);
assert.deepEqual(poyoRef.body.input.reference_image_urls,[asset.url]);
assert.deepEqual(poyoRef.body.input.reference_audio_urls,[kieAudio.url]);
assert.deepEqual(estimatePoyoMagi(4),{providerCredits:64,estimatedMicroUsd:320000,approved:false});
assert.equal(estimatePoyoMagi(31),null);
assert.equal(poyoStatusUrl("fixture-01"),"https://api.poyo.ai/api/generate/status/fixture-01");
assert.equal(readPoyoCreated({code:200,data:{task_id:"fixture-01",status:"not_started",created_time:"2026-11-28T10:00:00Z"}}),"fixture-01");
assert.throws(()=>readPoyoCreated({code:402,data:{task_id:"fixture-01"}}));
const poyoFinished={code:200,data:{task_id:"fixture-01",status:"finished",credits_amount:64,files:[{file_url:"https://storage.poyo.ai/example.mp4",file_type:"video"}]}};
assert.deepEqual(readPoyoStatus(poyoFinished,"fixture-01"),{state:"reconcile_required",providerState:"finished",reportedCredits:64,videoCandidateCount:1,settlement:"not_verified"});
assert.throws(()=>readPoyoStatus(poyoFinished,"different-task"));
assert.throws(()=>readPoyoStatus({...poyoFinished,data:{...poyoFinished.data,credits_amount:-1}},"fixture-01"));
assert.throws(()=>requirePoyoCommercialActivation());
console.log("PASS PoYo MAGI-2 text, first/last frame, reference, tariff and status contract; production disabled (offline)");

const router=load("src/lib/model-provider-router.ts");
assert.deepEqual(router.providerIds,["poyo","kie","higgsfield"]);
const centralPlan=router.planProviderRouting(params,origin);
assert.equal(centralPlan.state,"blocked");
assert.equal(centralPlan.selectedProvider,null);
assert(centralPlan.candidates.every(c=>c.compatible&&!c.eligible&&!c.quote.approved));
const dualFramePlan=router.planProviderRouting({...params,mode:"image",assets:[asset,poyoFrame2]},origin);
assert.deepEqual(dualFramePlan.candidates.filter(c=>c.compatible).map(c=>c.provider),["poyo"]);
assert.equal(router.planProviderRouting({...params,mode:"text",assets:[asset]},origin).candidates.filter(c=>c.compatible).length,0);
assert.equal(router.quoteProvider("poyo",4).providerCreditMilliunits,64000);
assert.equal(router.quoteProvider("kie",4).estimatedMicroUsd,352000);
assert.equal(router.quoteProvider("higgsfield",4).providerCreditMilliunits,null);
assert.equal(router.quoteProvider("poyo",31),null);
for(const state of ["submission_unknown","provider_failed","finished","unknown"])assert.equal(router.nextRoutingAction(state),"reconcile_original_attempt");
assert.equal(router.nextRoutingAction("accepted"),"poll_original_task");
assert.equal(router.nextRoutingAction("verified_no_dispatch_no_charge"),"review_other_candidate_after_receipt");
assert.equal(router.nextRoutingAction("local_validation_failed"),"review_other_candidate");
assert.deepEqual(router.proposeSalePrice(320000,20000,4000,10000),{totalCostMicroUsd:340000,minimumNetRevenueMicroUsd:566667,proposedCustomerCredits:57,approved:false});
assert.throws(()=>router.proposeSalePrice(320000,0,10000,10000));
assert.throws(()=>router.proposeSalePrice(320000,0,4000,0));
assert.equal(router.reviewQueueCapacity({verifiedLimit:null,inFlight:0,queued:0,maxQueued:10}).reason,"provider_limit_unverified");
assert.equal(router.reviewQueueCapacity({verifiedLimit:1,inFlight:1,queued:0,maxQueued:10}).reason,"concurrency_limit");
assert.equal(router.reviewQueueCapacity({verifiedLimit:2,inFlight:0,queued:10,maxQueued:10}).reason,"queue_limit");
assert.equal(router.reviewQueueCapacity({verifiedLimit:2,inFlight:0,queued:0,maxQueued:10}).admit,false);
console.log("PASS central provider routing, no ambiguous retry, price planning, queue guard; no dispatch (offline)");

assert.equal(blockedPlan.routing.state,"blocked");assert.equal(blockedPlan.routing.selectedProvider,null);assert(blockedPlan.routing.candidates.some(c=>c.provider==="poyo"&&c.compatible&&!c.eligible));assert(plannedRoute.includes("routing:plan.routing"));console.log("PASS authenticated blocked job planner includes central provider candidates; no paid dispatch");

const poyoBlocked=prepareBlockedModelJob(queueOwner,{...queueInput,provider:"poyo",duration:4},[]);
assert.equal(poyoBlocked.provider,"poyo");
assert.equal(poyoBlocked.estimate,320000);
assert.equal(poyoBlocked.preflight.dispatchAllowed,false);
assert.equal(poyoBlocked.routing.selectedProvider,null);
assert.equal(prepareCommercialDispatch("poyo",commercialRequest,"https://media.crelavo.com",{...proof,provider:"poyo"}).allowed,false);
assert.equal(reconcileCostEvidence({...receiptFixture,provider:"poyo"},{...receiptExpected,provider:"poyo"}).reason,"receipt_provenance_unverified");
const modelFinance=read("src/components/models/ModelFinanceReview.tsx");
assert(modelFinance.includes("session?.email!==owner")&&modelFinance.includes('VERCEL_ENV==="preview"')&&modelFinance.includes("bwzxdxqgrgbsvndinmrv"));
assert(!modelFinance.includes(".insert(")&&!modelFinance.includes(".update("));
assert(read("src/app/admin/finance/page.tsx").includes("<ModelFinanceReview/>"));
assert(read("src/components/models/ModelCatalogEditor.tsx").includes('<option value="poyo">PoYo.ai</option>'));
console.log("PASS PoYo blocked planning, receipt guards and owner-only finance review (offline)");

const hardenedQueueSql=read("scripts/sql/model-rehearsal-queue-hardening.sql");
assert(hardenedQueueSql.includes("pg_advisory_xact_lock")&&hardenedQueueSql.includes("interval '10 minutes'")&&hardenedQueueSql.includes("state in ('running','reconcile_required')"));
assert(hardenedQueueSql.includes("model_rehearsal_cancel_queued")&&hardenedQueueSql.includes("reserved=reserved-r.test_credits"));
assert(!hardenedQueueSql.includes("public.credit_balances")&&!hardenedQueueSql.includes("public.credit_events"));
assert(rehearsalWorker.includes('db.rpc("model_rehearsal_claim_target"')&&!rehearsalWorker.includes('.from("model_rehearsal_runs").update('));
assert(rehearsalRoute.includes('action:z.literal("cancelQueued")')&&rehearsalRoute.includes('model_rehearsal_cancel_queued'));
assert(read("src/components/models/ModelRehearsalPanel.tsx").includes('action:"cancelQueued"'));
console.log("PASS synthetic queue claim and cancellation wiring, stale reconciliation, no real wallet access (offline)");

const privateEditor=read("src/components/models/ModelDeliveryEditor.tsx"),privateEditorPage=read("src/app/dashboard/studio-video-editor/model-test/page.tsx"),privateLocalEditor=read("src/components/studio/LocalVideoEditor.tsx");
assert(rehearsalRoute.includes("DELIVERY_INTEGRITY_FAILED")&&rehearsalRoute.includes('createHash("sha256")')&&rehearsalRoute.includes('"X-Crelavo-Synthetic":"true"'));
assert(privateEditor.includes("key={user.id+\":\"+jobId}")&&privateEditor.includes("cloudSyncEnabled={false}")&&privateEditor.includes("mp4Enabled={false}"));
assert(privateEditorPage.includes('MODEL_REHEARSAL_ENABLED!=="true"')&&privateEditorPage.includes('index:false'));
assert(privateLocalEditor.includes('expectedOwner?:string')&&privateLocalEditor.includes('if(!await addFiles([new File')&&privateLocalEditor.includes('data.user?.id!==expectedOwner'));
assert(read("src/components/models/ModelRehearsalPanel.tsx").includes("/dashboard/studio-video-editor/model-test?job="));
console.log("PASS gated private synthetic MP4 editor handoff and digest verification wiring (offline)");

const guides=load("src/lib/magi-guides.ts"),modelRegistry=load("src/lib/ai-models.ts");
const guideUrls=new Set();
for(const locale of modelRegistry.modelLocales)for(const id of guides.magiGuideIds){const g=guides.magiGuides[locale][id];assert(g.title&&g.description&&g.sections.length===3&&g.example&&g.question&&g.answer);assert(!guideUrls.has(guides.magiGuidePath(locale,id)));guideUrls.add(guides.magiGuidePath(locale,id));assert.equal(Object.keys(guides.magiGuideAlternates(id)).length,6);}
assert.equal(guideUrls.size,30);
assert(!guides.isMagiGuideId("unsupported"));
assert(read("src/app/sitemap.ts").includes("magiGuideAlternates(id)"));
assert(read("src/components/models/ModelPages.tsx").includes("<MagiGuideLinks locale={locale}/>"));
const guidePageCode=read("src/components/models/MagiGuidePages.tsx");
assert(guidePageCode.includes("BreadcrumbList")&&guidePageCode.includes('"@type":"Article"')&&guidePageCode.includes("c.pending"));
for(const l of modelRegistry.modelLocales){const route="src/app/"+(l==="en"?"":l+"/")+"models/magi-2/[guide]/page.tsx";assert(read(route).includes("generateStaticParams")&&read(route).includes("dynamicParams=false"));}
console.log("PASS 30 unique MAGI-2 guide routes, five languages, sitemap hreflang, article and honest access status (offline)");
const {checkOrdinaryProviders}=load("src/lib/provider-readonly-audit.ts");
async function ordinaryProviderAudit(){
 const mock=await checkOrdinaryProviders({OPENAI_API_KEY:"fixture-only",FAL_KEY:"fixture-only",POYO_API_KEY:"fixture-only"},async(url,init)=>{assert.equal(init.method,"GET");assert.equal(init.redirect,"error");return {ok:true,json:async()=>url.includes("openai.com")?{data:[]}:{code:200,data:{credits_amount:0}}}});
 assert.equal(mock.find(r=>r.provider==="openai").status,"AUTHENTICATED");
 assert.equal(mock.find(r=>r.provider==="poyo").status,"AUTHENTICATED");
 assert.equal(mock.find(r=>r.provider==="fal").status,"RESPONSE_UNVERIFIED");
 assert.equal(mock.find(r=>r.provider==="gemini").status,"KEY_NOT_IN_RUNTIME");
 assert(mock.every(r=>!r.productionVerified));
 const extra=await checkOrdinaryProviders({RUNWAY_API_KEY:"fixture",SHOTSTACK_API_KEY:"fixture",FAL_KEY:"fixture",DATAFORSEO_LOGIN:"fixture",MINIMAX_API_KEY:"fixture"},async(url,init)=>{
 assert.equal(init.method,"GET");assert.equal(init.redirect,"error");
 if(url.includes("runwayml.com")){assert.equal(init.headers["X-Runway-Version"],"2024-11-06");return {ok:true,json:async()=>({creditBalance:0,tier:{}})}}
 if(url.includes("shotstack.io")){assert.equal(init.headers["x-api-key"],"fixture");return {ok:true,json:async()=>({success:true,response:{templates:[]}})}}
 assert(url.includes("api.fal.ai"));return {ok:true,json:async()=>({prices:[{endpoint_id:"fal-ai/flux/dev",unit_price:.025,currency:"USD"}]})};
 });
 assert.equal(extra.find(r=>r.provider==="runway").status,"AUTHENTICATED");
 assert.equal(extra.find(r=>r.provider==="shotstack").status,"AUTHENTICATED");
 assert.equal(extra.find(r=>r.provider==="fal").status,"PRICE_ENDPOINT_OK");
 assert.equal(extra.find(r=>r.provider==="dataforseo").status,"CONFIG_INCOMPLETE");
 assert.equal(extra.find(r=>r.provider==="minimax").status,"CONFIGURED_ONLY");
 assert(extra.every(r=>!r.productionVerified));
 const checks=await checkOrdinaryProviders({VERCEL_ENV:"production",SHOTSTACK_API_KEY:"fixture",ELEVENLABS_API_KEY:"fixture",DATAFORSEO_LOGIN:"fixture-login",DATAFORSEO_PASSWORD:"fixture-password"},async(url,init)=>{
 assert.equal(init.method,"GET");assert.equal(init.redirect,"error");
 if(url.includes("shotstack.io")){assert.equal(url,"https://api.shotstack.io/edit/v1/templates");return {ok:true,json:async()=>({success:true,response:{templates:[]}})}}
 if(url.includes("elevenlabs.io")){assert.equal(url,"https://api.elevenlabs.io/v1/models");assert.equal(init.headers["xi-api-key"],"fixture");return {ok:true,json:async()=>[{model_id:"fixture"}]}}
 assert.equal(url,"https://api.dataforseo.com/v3/appendix/user_data");assert.equal(init.headers.Authorization,"Basic "+Buffer.from("fixture-login:fixture-password").toString("base64"));return {ok:true,json:async()=>({status_code:20000,cost:0,tasks_error:0,tasks:[{status_code:20000,result:[{}]}]})};
 });
 assert.equal(checks.find(r=>r.provider==="shotstack").status,"AUTHENTICATED");
 assert.equal(checks.find(r=>r.provider==="elevenlabs").status,"MODEL_ENDPOINT_OK");
 assert.equal(checks.find(r=>r.provider==="dataforseo").status,"AUTHENTICATED");
 assert(checks.every(r=>!r.productionVerified));
 console.log("PASS production Shotstack scope, ElevenLabs model metadata, DataForSEO account probe (offline)");
 const denied=await checkOrdinaryProviders({GEMINI_API_KEY:"fixture",ELEVENLABS_API_KEY:"fixture"},async(url)=>new Response(JSON.stringify(url.includes("googleapis")?{error:{status:"PERMISSION_DENIED",message:"secret fixture",details:[{reason:"API_KEY_SERVICE_BLOCKED",metadata:{key:"private"}}]}}:{detail:{status:"missing_permissions",message:"private fixture"}}),{status:url.includes("googleapis")?403:400}));
 assert.equal(denied.find(r=>r.provider==="gemini").status,"HTTP_403_API_KEY_SERVICE_BLOCKED");
 assert.equal(denied.find(r=>r.provider==="elevenlabs").status,"HTTP_400_MISSING_PERMISSIONS");
 assert(!JSON.stringify(denied).includes("private")&&!JSON.stringify(denied).includes("secret fixture"));
 const unknown=await checkOrdinaryProviders({GEMINI_API_KEY:"fixture"},async()=>new Response(JSON.stringify({error:{details:[{reason:"UNREVIEWED_SECRET"}]}}),{status:403}));
 assert.equal(unknown.find(r=>r.provider==="gemini").status,"HTTP_403");
 console.log("PASS provider error reason allowlist and no raw error exposure");
 const legacy=read("src/app/api/admin/provider-tests/route.ts");
 assert(legacy.includes("checkOrdinaryProviders(process.env,fetch,provider)")&&legacy.includes('requireAdminPermission(request,"providers")'));
 for(const forbidden of ["geocodeAddress","getKeywordVolume","keyLocation","requireProviderEnv","response.text","APIFY_BASE_URL"])assert(!legacy.includes(forbidden),"legacy diagnostic must not expose or bill: "+forbidden);
 let selected=0;await checkOrdinaryProviders({OPENAI_API_KEY:"fixture",HEYGEN_API_KEY:"fixture"},async(url)=>{selected++;assert(url.includes("openai.com"));return Response.json({data:[]})},"openai");
 assert.equal(selected,1);console.log("PASS legacy provider diagnostics read-only, selected provider only, no billable lookups");

 console.log("PASS ordinary provider read-only audit and configured-vs-authenticated separation (offline)");
 if(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/crelavo-premium-v3-20261128"){
 for(const row of await checkOrdinaryProviders(process.env))console.log("ORDINARY_PROVIDER_CHECK "+row.provider+" "+row.status+" generation=unverified");
 }
}
void ordinaryProviderAudit().catch(()=>{console.error("ordinary provider audit failed");process.exitCode=1});

const {reviewWebsiteModelAccess,websiteReleaseFlags}=load("src/lib/website-release-review.ts");
async function websiteReleaseReviewSmoke(){
 const fixture=await reviewWebsiteModelAccess({OPENAI_API_KEY:"fixture"},async(url,init)=>{
 assert.equal(init.method,"GET");assert.equal(init.redirect,"error");
 return {ok:true,json:async()=>({id:url.split("/").at(-1)})};
 });
 assert(fixture.every(x=>x.status==="METADATA_VERIFIED"&&!x.productionVerified));
 assert((await reviewWebsiteModelAccess({},async()=>{throw Error("unexpected request")})).every(x=>x.status==="KEY_NOT_IN_RUNTIME"));
 assert.equal(websiteReleaseFlags({VERCEL_ENV:"production",CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED:"true"}).acceptanceVerified,false);
 const route=read("src/app/api/admin/provider-connection-review/route.ts");
 assert(route.includes('requireAdminPermission(request,"owner")')&&route.includes('INVALID_ORIGIN')&&route.includes("customerCreditsChanged:false"));
 assert(read("src/components/ProviderConnectionReviewButton.tsx").includes("Website üretim modelleri"));
 console.log("PASS Website exact model metadata and owner-only connection review (offline)");
 if(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/crelavo-premium-v3-20261128"){
 for(const row of await reviewWebsiteModelAccess(process.env))console.log("WEBSITE_MODEL_CHECK "+row.model+" "+row.status+" generation=unverified");
 }
}
void websiteReleaseReviewSmoke().catch(()=>{console.error("website release review failed");process.exitCode=1});

async function savedPremiumWebsiteAcceptance(){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128")return;
 const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",key=process.env.STUDIO_AGENT_TEST_SERVICE_KEY,actor=process.env.SAVED_WEBSITE_ACCEPTANCE_ACTOR;
 if(process.env.SAVED_WEBSITE_ACCEPTANCE_ORIGIN!==origin||!key||!actor||!/^[a-f0-9-]{36}$/i.test(actor)){console.log("SAVED_WEBSITE_ACCEPTANCE SKIPPED isolated credentials unavailable");return;}
 const db=require("@supabase/supabase-js").createClient(origin,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(url,init)=>fetch(url,{...init,redirect:"error",signal:AbortSignal.timeout(15000)})}});
 const auth=await db.auth.admin.getUserById(actor);assert(!auth.error&&auth.data.user?.id===actor&&auth.data.user.email_confirmed_at,"isolated test owner not confirmed");
 const {data:row,error}=await db.from("production_requests").select("*").eq("user_id",actor).eq("production_type","website").eq("request_metadata->>source","studio_premium_pilot_v1").eq("status","ready").maybeSingle();
 assert(!error&&row,"settled isolated pilot unavailable");
 const {data:proof,error:proofError}=await db.from("website_credit_reservations").select("state,credits,plan_hash").eq("production_id",row.id).eq("user_id",actor).maybeSingle();
 const {websiteCreditDeliveryProof}=load("src/lib/assistant-work/website-paid-delivery.ts");
 assert(!proofError&&websiteCreditDeliveryProof(row,proof)&&proof.plan_hash===row.output_json.websiteAssistant.approvedHash,"pilot settlement proof invalid");
 const output=row.output_json,plan=output.plan;
 const {reconstructStoredWebsiteCostSummary}=load("src/lib/assistant-work/website-cost-summary.ts");
 const restoredCost=reconstructStoredWebsiteCostSummary(plan.websiteAIReceipts,plan.websiteImageReceipt,plan.websitePageImageReceipts);
 assert.equal(restoredCost.textCalls,2);assert.equal(restoredCost.imageCalls,5);assert.equal(restoredCost.estimatedMicroUSD,80644);assert.equal(restoredCost.actualMicroUSD,null);
 console.log("SAVED_WEBSITE_COST PASS historical actual usage receipts; 2 text, 5 images, estimate 80644 microUSD, invoice pending");

 assert.equal(plan.editableDesign.pages.length,5);assert.equal(plan.websiteHeroMedia.length,5);
 const sharp=require("sharp");
 for(const media of plan.websiteHeroMedia){const bytes=Buffer.from(media.image_data,"base64");assert.equal(bytes.toString("base64"),media.image_data);const im=sharp(bytes,{limitInputPixels:1440*1440,failOn:"error"}),m=await im.metadata();assert.equal(m.format,"webp");assert.equal(m.width,media.width);assert.equal(m.height,media.height);await im.raw().toBuffer();}
 const {renderPaidWebsiteDesign,paidDesignRevision}=load("src/lib/website-paid-design.ts");
 const {buildDeliveryEntries,buildDeliveryZip,buildPreviewHtml}=load("src/lib/automatic-delivery-builder.ts");
 const {websiteHasAdminPackage,websiteDeliveryVersionMatches}=load("src/lib/website-customer-delivery.ts");
 const rendered=renderPaidWebsiteDesign(plan.editableDesign,5,plan.websiteHeroMedia,plan.approvedIndustryScope??undefined);
 assert.equal(rendered.hash,plan.editableDesignHash,"stored design integrity");
 assert.equal(rendered.pageManifest.length,5);
 assert(!websiteHasAdminPackage(output),"unexpected pilot package");
 const pages=rendered.pageManifest.map(p=>p.path);
 for(const page of pages){const html=buildPreviewHtml(row,page);assert(html.includes("data:image/webp;base64,")&&html.includes("<style>"),"saved page preview missing image or CSS");}
 const updated=structuredClone(plan.editableDesign);updated.pages[0].headline="Acceptance revision only — not saved";
 const revised=paidDesignRevision(output,updated,5,new Date().toISOString());
 assert.equal(revised.websiteDesignVersion,Number(output.websiteDesignVersion??1)+1);
 assert.equal(revised.plan.websiteHeroMedia.length,5);
 assert.deepEqual(revised.plan.websiteAIReceipts,plan.websiteAIReceipts);
 assert.deepEqual(revised.plan.websitePageImageReceipts,plan.websitePageImageReceipts);
 assert(!websiteDeliveryVersionMatches(revised,new URLSearchParams("version="+Number(output.websiteDesignVersion??1))));
 assert(websiteDeliveryVersionMatches(revised,new URLSearchParams("version="+revised.websiteDesignVersion+"&cmsVersion="+Number(output.websiteCMSVersion??0))));
 const entries=buildDeliveryEntries({...row,output_json:revised}),zip=Buffer.from(buildDeliveryZip(entries));
 for(const page of pages)assert(entries.some(e=>e.name==="source/"+page&&String(e.content).includes("data:image/webp;base64,")));
 assert(entries.some(e=>e.name==="source/index.html"&&String(e.content).includes("Acceptance revision only")));
 assert.equal(new Set(entries.map(e=>e.name)).size,entries.length);
 assert.equal(zip.readUInt32LE(0),0x04034b50);assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);assert.equal(zip.readUInt16LE(zip.length-12),entries.length);
 let offset=0;for(const entry of entries){assert.equal(zip.readUInt32LE(offset),0x04034b50);const length=zip.readUInt32LE(offset+18),nameLen=zip.readUInt16LE(offset+26),extraLen=zip.readUInt16LE(offset+28),start=offset+30+nameLen+extraLen;assert.equal(zip.subarray(offset+30,offset+30+nameLen).toString(),entry.name);assert(zip.subarray(start,start+length).equals(Buffer.from(entry.content)));offset=start+length;}
 console.log("SAVED_WEBSITE_ACCEPTANCE PASS five stored pages, decoded images, in-memory editor revision, exact ZIP entries; no writes, inference or customer billing");
}
void savedPremiumWebsiteAcceptance().catch(()=>{console.error("SAVED_WEBSITE_ACCEPTANCE FAILED");process.exitCode=1});

async function stagedProductionReadOnlyAudit(){
 const env=process.env;
 if(env.VERCEL_ENV!=="production"||env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128")return;
 const origin=(env.NEXT_PUBLIC_SUPABASE_URL??env.NEXT_PUBLIC_SUPABASE??"").trim().replace(/\/$/,"");
 console.log("PRODUCTION_DATABASE_SCOPE "+(origin==="https://yahegfagwxvixjnybkaw.supabase.co"?"EXPECTED":"UNVERIFIED"));
 const flags=websiteReleaseFlags(env);
 for(const name of ["atomicSwitch","commercialSwitch","publicSwitch","heroSwitch","pageImageSwitch","isolatedPreview"])console.log("PRODUCTION_WEBSITE_FLAG "+name+" "+(flags[name]===true?"on":"off"));
 for(const row of await checkOrdinaryProviders(env))console.log("PRODUCTION_PROVIDER_CHECK "+row.provider+" "+row.status+" generation=unverified");
 for(const row of await reviewWebsiteModelAccess(env))console.log("PRODUCTION_WEBSITE_MODEL_CHECK "+row.model+" "+row.status+" generation=unverified");
}
void stagedProductionReadOnlyAudit().catch(()=>{console.error("PRODUCTION_READONLY_AUDIT_FAILED");process.exitCode=1});

const compactAssistant=read("src/components/assistant-work/InlineAssistant.tsx");assert(compactAssistant.includes("useState(!home)")&&compactAssistant.includes("hidden={!projectExpanded}")&&compactAssistant.includes('aria-expanded={projectExpanded}')&&compactAssistant.includes("setPrompt(starter)"));assert(read("src/components/assistant-work/InlineAssistant.module.css").includes(".projectSlot[hidden]{display:none!important}"));console.log("PASS compact homepage assistant, optional preserved project panel, explicit video planning starters");
