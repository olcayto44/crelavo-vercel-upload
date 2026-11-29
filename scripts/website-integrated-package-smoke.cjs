const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {websitePaidBatches,preparePaidWebsiteAI,generatePaidWebsiteArtifact}=load("src/lib/assistant-work/website-paid-ai.ts");
const {normalizeAssistantWebsiteBrief}=load("src/lib/assistant-work/website-brief.ts");
const {websitePageManifest}=load("src/lib/website-engine.ts");
const {paidWebsiteScope,samePaidWebsiteScope}=load("src/lib/website-paid-scope.ts");
const {parsePaidCMS}=load("src/lib/website-paid-cms.ts");
const {buildWebsiteSelfHostedBundle}=load("src/lib/website-selfhost-bundle.ts");
const {prepareWebsiteRevisionContext,proposePaidWebsiteRevision,applySavedPaidRevision}=load("src/lib/website-paid-revision.ts");
const id="11111111-1111-4111-8111-111111111111";
const input={brand:"Fixture Studio",brief:"A professional design business that creates websites and visual identities.",audience:"Small business owners",siteType:"Business website",style:"Editorial and warm",pages:["Home","About","Services","Contact","Portfolio"],features:["Responsive layout"],locale:"en",scope:"marketing_website"};
(async()=>{
 for(const locale of ["en","tr","de","fr","zh-Hans"])assert.equal(normalizeAssistantWebsiteBrief({...input,locale}).locale,locale);
 assert.equal(websitePageManifest(["首页","关于我们","联系方式"]).length,3);
 assert.equal(websitePaidBatches(input).length,2);
 assert.throws(()=>preparePaidWebsiteAI({...input,features:["AI hero image"]},{OPENAI_API_KEY:"fixture"}),/image_not_enabled/);
 const prev=global.fetch,oldKey=process.env.OPENAI_API_KEY,oldAdmin=process.env.CRELAVO_WEBSITE_ADMIN_PACKAGE_ENABLED,oldHero=process.env.CRELAVO_WEBSITE_AI_HERO_ENABLED,oldBatch=process.env.CRELAVO_WEBSITE_AI_PAGE_BATCH_ENABLED;
 process.env.OPENAI_API_KEY="fixture";process.env.CRELAVO_WEBSITE_ADMIN_PACKAGE_ENABLED="true";let calls=0;
 try{
  global.fetch=async(url,opts)=>{calls++;assert.equal(url,"https://api.openai.com/v1/chat/completions");const req=JSON.parse(opts.body),b=JSON.parse(req.messages[1].content);
   if(b.features.includes("AI page images"))assert(req.messages[0].content.includes("additionalSections is REQUIRED"));
   return Response.json({id:"chatcmpl-fixture-"+calls,model:req.model,usage:{prompt_tokens:100,completion_tokens:200},choices:[{finish_reason:"stop",message:{content:JSON.stringify({headline:"Design with purpose",intro:"Websites and visual identities for small businesses.",eyebrow:"Independent design",features:[{title:"Website design",body:"Clear interfaces for business customers."},{title:"Visual identity",body:"Thoughtful design for a consistent brand."},{title:"Editorial layout",body:"Readable pages with a clear structure."}],faq:[{question:"What do you design?",answer:"Websites and visual identities."},{question:"Who is the service for?",answer:"Small businesses."},{question:"Can we discuss the brief?",answer:"Share your website needs."}],secondaryPages:b.pages.slice(1).map(pageTitle=>({pageTitle,title:pageTitle+" | Fixture Studio",description:"Explore "+pageTitle+" at Fixture Studio.",headline:pageTitle+" at Fixture Studio",lead:"Information about "+pageTitle+" for small businesses.",section:{heading:pageTitle,body:"Contact the studio to discuss your design needs."},additionalSections:[{heading:"Planning "+pageTitle,body:"Define the scope before starting the project."}]}))})}}]});};
  const copyTransport=global.fetch;
  const png=await require("sharp")({create:{width:1280,height:720,channels:3,background:"#345678"}}).png().toBuffer();
  let imageCalls=0,invalidImage=false,outputTokens=40;
  process.env.CRELAVO_WEBSITE_AI_HERO_ENABLED="true";
  global.fetch=async(url,opts)=>{
    if(url!=="https://api.openai.com/v1/images/generations")return copyTransport(url,opts);
    imageCalls++;
    const req=JSON.parse(opts.body);
    assert.equal(req.n,1);assert.equal(req.size,"1280x720");
    return Response.json({usage:{input_tokens:20,output_tokens:outputTokens,input_tokens_details:{text_tokens:20,image_tokens:0}},data:[{b64_json:invalidImage?Buffer.from("invalid").toString("base64"):png.toString("base64")}]},{headers:{"x-request-id":"req_fixture_website_image_123"}});
  };
  const heroBudget=preparePaidWebsiteAI({...input,pages:["Home"],features:["AI hero image"]},process.env,"landing_page");
  assert.equal(heroBudget.heroCeiling,40000);assert.equal(heroBudget.maximumMicroUSD,heroBudget.textCeiling+40000);
  const withHero=await generatePaidWebsiteArtifact({...input,pages:["Home"],features:["AI hero image"]},id,"landing_page");
  assert.equal(imageCalls,1);
  assert.equal(withHero.plan.websiteCostSummary.textCalls,1);assert.equal(withHero.plan.websiteCostSummary.imageCalls,1);assert.equal(withHero.plan.websiteCostSummary.imageEstimatedMicroUSD,1300);assert.equal(withHero.plan.websiteCostSummary.actualMicroUSD,null);
  const hero=withHero.plan.websiteHeroMedia[0];
  const metadata=await require("sharp")(Buffer.from(hero.image_data,"base64")).metadata();
  assert.equal(metadata.format,"webp");assert.equal(metadata.width,1024);assert.equal(metadata.height,576);
  assert.equal(hero.provenance,"ai_generated_verified");
  assert.equal(withHero.plan.websiteImageReceipt.providerRequestId,"req_fixture_website_image_123");
  assert(withHero.files.some(f=>f.path==="index.html"&&f.content.includes("data:image/webp;base64,")));
  invalidImage=true;
  await assert.rejects(()=>generatePaidWebsiteArtifact({...input,pages:["Home"],features:["AI hero image"]},id,"landing_page"),/website_ai_image_unconfirmed/);
  assert.equal(imageCalls,2,"invalid image must not trigger a second provider attempt");
  invalidImage=false;outputTokens=2000;
  await assert.rejects(()=>generatePaidWebsiteArtifact({...input,pages:["Home"],features:["AI hero image"]},id,"landing_page"),/website_page_image_budget_exceeded/);
  assert.equal(imageCalls,3);outputTokens=40;
  console.log("PASS Website standalone hero budget ceiling and no retry after over-budget provider receipt");
  const premium={...input,features:["AI page images"]};
  assert.throws(()=>preparePaidWebsiteAI(premium,{OPENAI_API_KEY:"fixture",CRELAVO_WEBSITE_AI_HERO_ENABLED:"true"}),/page_batch_not_enabled/);
  process.env.CRELAVO_WEBSITE_AI_PAGE_BATCH_ENABLED="true";invalidImage=false;
  const approved=preparePaidWebsiteAI(premium,process.env);assert.equal(approved.pageImageCount,5);assert(approved.maximumMicroUSD<=250000);
  const prompts=[],distinctPngs=await Promise.all([1,2,3,4,5].map(i=>require("sharp")({create:{width:1280,height:720,channels:3,background:{r:20*i,g:35*i,b:40*i}}}).png().toBuffer()));
  global.fetch=async(url,opts)=>{if(url!=="https://api.openai.com/v1/images/generations")return copyTransport(url,opts);const index=prompts.length;prompts.push(JSON.parse(opts.body).prompt);assert(index<5);return Response.json({usage:{input_tokens:20,output_tokens:40,input_tokens_details:{text_tokens:20,image_tokens:0}},data:[{b64_json:distinctPngs[index].toString("base64")}]},{headers:{"x-request-id":"req_fixture_page_"+index}});};
  const recorded=new Map();const journal=async(slug,action,payload)=>{if(action==="start"){assert(!recorded.has(slug));recorded.set(slug,{state:action,...payload});}else{assert.equal(recorded.get(slug).state,"start");recorded.set(slug,{...recorded.get(slug),state:action,...payload});}};
  await assert.rejects(()=>generatePaidWebsiteArtifact(premium,id,"business_website"),/journal_required/);assert.equal(prompts.length,0);
  const complete=await generatePaidWebsiteArtifact(premium,id,"business_website",journal);
  assert.equal(recorded.size,5);assert([...recorded.values()].every(v=>v.state==="validated"&&v.receipt&&v.media));
  assert.equal(prompts.length,5);assert.equal(new Set(prompts).size,5);
  const {buildSettledWebsitePreview,buildSettledWebsiteCandidate}=load("src/lib/website-settled-delivery.ts");
  const premiumRows=[{productionId:id,designHash:complete.plan.editableDesignHash,design:complete.plan.editableDesign,heroMedia:complete.plan.websiteHeroMedia}];
  assert.equal(buildSettledWebsitePreview(premiumRows,id).pages.filter(p=>p.html.includes("data:image/webp;base64,")).length,5);
  assert.equal(buildSettledWebsiteCandidate(premiumRows,id).entries.filter(e=>e.name.startsWith("site/")&&e.name.endsWith(".html")&&e.content.includes("data:image/webp;base64,")).length,5);
  for(const [name,composition] of Object.entries({"index.html":"signature","about.html":"story","services.html":"services","portfolio.html":"showcase","contact.html":"contact"})){const f=complete.files.find(f=>f.path===name);assert(f.content.includes("composition-"+composition));assert(f.content.includes("page-kicker"));}
  const style=complete.files.find(f=>f.path==="styles.css").content;assert(style.includes("composition-showcase .hero-with-media"));assert(style.includes("composition-story .hero-media"));
  const {websiteVisualFamily,websitePageComposition}=load("src/lib/website-page-composition.ts");assert.equal(websiteVisualFamily({...complete.plan.editableDesign,industryScope:{sector:"restaurant",extraModules:[]}}),"hospitality");assert.equal(websiteVisualFamily({...complete.plan.editableDesign,industryScope:{sector:"saas",extraModules:[]}}),"technology");assert.equal(websitePageComposition("galeri"),"showcase");
  const {buildWebsiteAdminPreview}=load("src/lib/website-admin-preview.ts");const admin=buildWebsiteAdminPreview(complete.plan.editableDesign);assert.equal(admin.length,2);assert(admin[0].content.includes("admin-layout")&&admin[0].content.includes("id=\"pages\"")&&admin[0].content.includes("id=\"inbox\"")&&admin[1].content.includes("disabled"));assert(!admin[0].content.includes("<form"));const {adminPreviewFrame}=load("src/lib/website-admin-preview-frame.ts");for(const id of ["overview","pages","inbox","security","invalid"]){const frame=adminPreviewFrame(admin[0].content,id,admin[0].sections);assert(!frame.includes("class=\"admin-sidebar\""));assert(!/<a\b[^>]*href="#/i.test(frame));assert(frame.includes("default-src &apos;none&apos;"));assert(!frame.includes("<script"));if(["pages","inbox","security"].includes(id))assert(frame.includes(".admin-section:not([id=\""+id+"\"])"));}assert(admin[0].sections.some(s=>s.id==="pages")&&admin[0].sections.some(s=>s.id==="security"));const {editWebsiteAdminPage}=load("src/lib/website-admin-page-edit.ts");const page=complete.plan.editableDesign.pages[0];const patch={title:page.title,description:page.description,headline:"A revised hero heading",lead:page.lead};const edited=editWebsiteAdminPage(complete.plan.editableDesign,page.slug,patch);assert.equal(edited.pages[0].headline,patch.headline);assert.deepEqual(edited.pages.slice(1),complete.plan.editableDesign.pages.slice(1));assert.throws(()=>editWebsiteAdminPage(complete.plan.editableDesign,"absent",patch),/page_not_found/);const fullEdit=editWebsiteAdminPage(complete.plan.editableDesign,page.slug,{...patch,nav:"New navigation",sections:page.sections.map((s,i)=>i===0?{...s,heading:"New section"}:s),faq:[{question:"What is included?",answer:"Original content."}]});assert.equal(fullEdit.pages[0].nav,"New navigation");assert.equal(fullEdit.pages[0].sections[0].heading,"New section");assert.equal(fullEdit.pages[0].faq.length,1);assert.deepEqual(fullEdit.pages.slice(1),complete.plan.editableDesign.pages.slice(1));assert.throws(()=>editWebsiteAdminPage(complete.plan.editableDesign,page.slug,{...patch,sections:[]}),/too_small|Too small/);
  const {savePremiumReview}=load("src/lib/website-premium-review.ts");const saved=savePremiumReview({plan:complete.plan},{...complete.plan.editableDesign,brand:"Revised Fixture"},"2026-11-27T00:00:00Z");assert.equal(saved.websiteDesignVersion,2);assert.equal(saved.plan.websiteHeroMedia.length,5);assert.throws(()=>savePremiumReview({plan:complete.plan},{...complete.plan.editableDesign,pages:complete.plan.editableDesign.pages.slice(0,4)},"2026-11-27T00:00:00Z"),/premium_routes_locked/);
  const {changeSavedWebsiteMedia}=load("src/lib/website-saved-media.ts");const original={plan:complete.plan,websiteDesignVersion:1,websitePageMediaJournal:{home:{state:"validated"}}};
  const firstMedia=complete.plan.websiteHeroMedia[0];const altChanged=await changeSavedWebsiteMedia(original,{action:"alt",version:1,pageSlug:firstMedia.page_slug,alt:"Reviewed image description"},5,"2026-11-27T00:00:00Z");assert.equal(altChanged.websiteDesignVersion,2);assert.equal(altChanged.plan.websiteHeroMedia.find(m=>m.page_slug===firstMedia.page_slug).alt,"Reviewed image description");assert.equal(altChanged.websiteOriginalMedia.length,5);assert.deepEqual(altChanged.websitePageMediaJournal,original.websitePageMediaJournal);await assert.rejects(()=>changeSavedWebsiteMedia(original,{action:"alt",version:2,pageSlug:firstMedia.page_slug,alt:"Stale"},5,"2026-11-27T00:00:00Z"),/version_conflict/);
  await assert.rejects(()=>changeSavedWebsiteMedia(original,{action:"replace",version:1,pageSlug:firstMedia.page_slug,alt:"Invalid",imageData:"a".repeat(32),width:1,height:1,rightsConfirmed:true},5,"2026-11-27T00:00:00Z"),/invalid_media_bytes/);
  const {preparePageImageRevision,generatePageImageRevision,applyPageImageRevision}=load("src/lib/website-page-image-revision.ts");
  const prepared=preparePageImageRevision(original,firstMedia.page_slug,"More natural daylight");
  const uniquePng=await require("sharp")({create:{width:1280,height:720,channels:3,background:{r:233,g:156,b:84}}}).png().toBuffer();
  let revisionCalls=0;
  const imageProposal=await generatePageImageRevision(original,prepared,"fixture",async()=>{revisionCalls++;return Response.json({usage:{input_tokens:20,output_tokens:40,input_tokens_details:{text_tokens:20,image_tokens:0}},data:[{b64_json:uniquePng.toString("base64")}]},{headers:{"x-request-id":"req_fixture_single_revision"}});});
  assert.equal(revisionCalls,1);assert.equal(imageProposal.state,"proposed");assert.equal(imageProposal.estimatedMicroUSD,1300);
  assert.deepEqual(original.plan.websiteHeroMedia,complete.plan.websiteHeroMedia);
  const withProposal={...original,websitePageImageRevision:{...imageProposal,slug:prepared.slug,version:prepared.version,baseHash:prepared.baseHash}};
  await assert.rejects(()=>applyPageImageRevision(withProposal,prepared.slug,2,"New image","2026-11-27T00:00:00Z"),/stale/);
  const applied=await applyPageImageRevision(withProposal,prepared.slug,1,"New image description","2026-11-27T00:00:00Z");
  assert.equal(applied.websiteDesignVersion,2);assert.equal(applied.websitePageImageRevision.state,"applied");assert.equal(applied.plan.websiteHeroMedia.length,5);
  assert.deepEqual(applied.plan.websiteHeroMedia.filter(m=>m.page_slug!==prepared.slug),original.plan.websiteHeroMedia.filter(m=>m.page_slug!==prepared.slug));
  assert.deepEqual(applied.plan.websitePageImageReceipts,original.plan.websitePageImageReceipts);
  assert.deepEqual(applied.websitePageMediaJournal,original.websitePageMediaJournal);
  await assert.rejects(()=>applyPageImageRevision(applied,prepared.slug,2,"Replay","2026-11-27T00:00:00Z"),/stale/);
  assert.equal(complete.plan.websiteHeroMedia.length,5);assert.equal(complete.plan.websitePageImageReceipts.length,5);
  const costs=complete.plan.websiteCostSummary;assert.equal(costs.textCalls,2);assert.equal(costs.imageCalls,5);assert.equal(costs.receiptCount,7);assert.equal(costs.imageEstimatedMicroUSD,6500);assert.equal(costs.estimatedMicroUSD,costs.textEstimatedMicroUSD+6500);assert.equal(costs.actualMicroUSD,null);assert.equal(costs.invoiceState,"pending_reconciliation");
  const {buildWebsiteCostSummary}=load("src/lib/assistant-work/website-cost-summary.ts");
  assert.throws(()=>buildWebsiteCostSummary([complete.plan.websiteAIReceipts[0],complete.plan.websiteAIReceipts[0]],null,[],250000),/duplicate_or_invalid/);
  assert.throws(()=>buildWebsiteCostSummary(complete.plan.websiteAIReceipts,complete.plan.websiteImageReceipt,complete.plan.websitePageImageReceipts.map((p,i)=>i===0?{...p,estimatedMicroUSD:0}:p),250000),/cost_mismatch/);
  assert.throws(()=>buildWebsiteCostSummary(complete.plan.websiteAIReceipts,complete.plan.websiteImageReceipt,complete.plan.websitePageImageReceipts,1),/over_budget/);
  console.log("PASS Website project usage summary, duplicate receipt rejection, hero counted once, invoice pending");
  assert.deepEqual(complete.plan.websitePageMediaCoverage,{required:5,delivered:5,invoicePending:true});
  assert.equal(complete.files.filter(f=>f.path.endsWith(".html")&&f.content.includes("data:image/webp;base64,")).length,5);
  assert(complete.plan.websitePageImageReceipts.every(r=>r.estimatedMicroUSD===1300&&r.invoicePending));
  const failureJournal=new Map();prompts.length=0;
  global.fetch=async(url,opts)=>{if(url!=="https://api.openai.com/v1/images/generations")return copyTransport(url,opts);const index=prompts.length;prompts.push(JSON.parse(opts.body).prompt);return Response.json({usage:{input_tokens:20,output_tokens:40,input_tokens_details:{text_tokens:20,image_tokens:0}},data:[{b64_json:index===2?"invalid":distinctPngs[index].toString("base64")}]},{headers:{"x-request-id":"req_failed_fixture_"+index}});};
  await assert.rejects(()=>generatePaidWebsiteArtifact(premium,id,"business_website",async(slug,action,payload)=>{failureJournal.set(slug,{state:action,...payload});}),/batch_reconciliation_required/);
  assert.equal(prompts.length,5);assert.equal([...failureJournal.values()].filter(v=>v.state==="validated").length,4);assert.equal([...failureJournal.values()].filter(v=>v.state==="uncertain").length,1);
  console.log("Premium Website journal: all dispatch claims saved; partial success receipts retained; no retry");
  console.log("Premium Website candidate: one bounded approved plan, five distinct page images, per-page receipt estimates and embedded assets (synthetic transport)");
  global.fetch=copyTransport;calls=0;
  console.log("Website hero transport fixture: decoded image, persisted WebP, receipt and no retry on invalid payload");
  const features=["Blog CMS","Product catalog","Order requests","Booking requests","Customer accounts"];
  const generated=await generatePaidWebsiteArtifact({...input,features},id,"website_basic_admin");
  assert.equal(calls,2);assert.equal(generated.pageManifest.length,5);
  const design=generated.plan.editableDesign,scope=paidWebsiteScope("website_basic_admin",features);
  assert(samePaidWebsiteScope(design.industryScope,scope));assert.equal(generated.plan.websiteAIReceipts.length,2);assert(design.pages.slice(1).every(p=>p.sections.length===2));assert(generated.files.some(f=>f.path==="portfolio.html"&&f.content.includes("Planning Portfolio")&&f.content.includes("page-portfolio")));
  const cms=parsePaidCMS({articles:[{slug:"design-news",title:"Design news",description:"Studio news",body:"A new design article.",state:"reviewed"}],catalog:[{sku:"DESIGN",name:"Design service",description:"Custom design",price_minor:1000,currency:"TRY",stock:2,visible:true}]},scope);
  assert.throws(()=>parsePaidCMS(cms,undefined),/scope_not_purchased/);
  const bundle=buildWebsiteSelfHostedBundle({design,revision:1,...cms,heroMedia:[]});
  const config=JSON.parse(bundle.entries.find(e=>e.name==="site-config.json").content);
  for(const m of ["cms","catalog","orders","booking","accounts"])assert(config.modules.includes(m));
  assert.equal(config.articles.length,1);assert.equal(config.catalog.length,1);
  assert(bundle.entries.some(e=>e.name==="server.cjs"));assert(bundle.zip.length>100);
  const context=prepareWebsiteRevisionContext({siteId:id,version:1,design});
  const revised=await proposePaidWebsiteRevision(context,"Change homepage headline","fixture",async()=>Response.json({id:"chatcmpl-fixture-revision",model:"gpt-6.1-terra",usage:{prompt_tokens:100,completion_tokens:40},choices:[{finish_reason:"stop",message:{content:JSON.stringify({expectedRevision:1,commands:[{op:"headline",page:"home",value:"A new headline"}]})}}]}));
  let revisionEvidence=[],revisionPosts=0;
  const revisionFixture=(content,finish="stop")=>async()=>{revisionPosts++;return Response.json({id:"chatcmpl-fixture-evidence",model:"gpt-6.1-terra",usage:{prompt_tokens:100,completion_tokens:40},choices:[{finish_reason:finish,message:{content:JSON.stringify(content)}}]});};
  for(const [content,finish,error] of [
   [{expectedRevision:1,commands:[]},"stop",/revision_no_supported_changes/],
   [{expectedRevision:1,commands:[],reason:"clarify"},"stop",/revision_clarification_needed/],
   [{expectedRevision:1,commands:[],reason:"already_set"},"stop",/revision_already_set/],
   [{expectedRevision:2,commands:[]},"stop",/revision_commands_invalid/],
   [{expectedRevision:1,commands:[{op:"headline",page:"nonexistent",value:"Invalid"}]},"stop",/revision_commands_invalid/],
   [{expectedRevision:1,commands:[]},"length",/revision_output_incomplete/]
  ]){await assert.rejects(()=>proposePaidWebsiteRevision(context,"Change homepage headline","fixture",revisionFixture(content,finish),async receipt=>{revisionEvidence.push(receipt)}),error);}
  assert.equal(revisionPosts,6);assert.equal(revisionEvidence.length,6);assert(revisionEvidence.every(r=>r.requestId==="chatcmpl-fixture-evidence"&&r.estimatedMicroUSD>0));
  await assert.rejects(()=>proposePaidWebsiteRevision(context,"Change homepage headline","fixture",async()=>new Response("",{status:429}),async()=>{throw Error("must not record a fake receipt")}),/revision_provider_http_429/);
  console.log("PASS Website AI revision: metered receipt before command validation, unsupported and incomplete results, sanitized HTTP error; mock only");
  assert.equal(revised.design.pages[0].headline,"A new headline");assert.equal(applySavedPaidRevision(context,{state:"proposed",proposal:revised.proposal}).pages[0].headline,"A new headline");
  assert.throws(()=>applySavedPaidRevision({...context,version:2},{state:"proposed",proposal:revised.proposal}),/stale/);
  console.log("Website integrated package: five languages, bounded page batches, real transport contract fixture, CMS/catalog/admin runtime, exact revision proposal (offline)");
 }finally{global.fetch=prev;if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;if(oldAdmin===undefined)delete process.env.CRELAVO_WEBSITE_ADMIN_PACKAGE_ENABLED;else process.env.CRELAVO_WEBSITE_ADMIN_PACKAGE_ENABLED=oldAdmin;if(oldHero===undefined)delete process.env.CRELAVO_WEBSITE_AI_HERO_ENABLED;else process.env.CRELAVO_WEBSITE_AI_HERO_ENABLED=oldHero;if(oldBatch===undefined)delete process.env.CRELAVO_WEBSITE_AI_PAGE_BATCH_ENABLED;else process.env.CRELAVO_WEBSITE_AI_PAGE_BATCH_ENABLED=oldBatch;}
})().catch(e=>{console.error(e);process.exitCode=1;});
