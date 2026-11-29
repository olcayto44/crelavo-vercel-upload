const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {renderPaidWebsiteDesign,paidDesignRevision,paidDesignHistory}=load("src/lib/website-paid-design.ts");
const {buildDeliveryEntries,buildPreviewHtml,buildDeliveryZip}=load("src/lib/automatic-delivery-builder.ts");
const design={version:2,brand:"Fixture Studio",language:"en",layout:"editorial",palette:"ink",pages:[{slug:"home",nav:"Home",title:"Fixture Studio",description:"Design services for businesses.",headline:"A considered design practice",lead:"Design services for local businesses.",sections:[{heading:"Services",body:"Visual identity and website design."}],faq:[]}]};
const built=renderPaidWebsiteDesign(design,1);
const galleryDesign={...design,pages:[design.pages[0],{...design.pages[0],slug:"portfolio",nav:"Portfolio",title:"Design concepts",description:"Concept image collection for the studio."},{...design.pages[0],slug:"about",nav:"About",title:"About the practice",description:"Our approach to design."}]};
const galleryMedia=["home","portfolio","about"].map((page_slug,i)=>({page_slug,image_data:Buffer.from("fixture-image-"+i+"-data-123456789").toString("base64"),alt:"Concept illustration "+i,width:1024,height:576,version:1,provenance:"ai_generated_verified"}));
const gallery=renderPaidWebsiteDesign(galleryDesign,3,galleryMedia);
const galleryPage=gallery.files.find(f=>f.path==="portfolio.html").content;
assert(galleryPage.includes('class="concept-gallery"')&&galleryPage.includes("not photographs of completed client projects"));
assert(galleryPage.includes(galleryMedia[0].image_data)&&galleryPage.includes(galleryMedia[2].image_data));
assert(!gallery.files.find(f=>f.path==="index.html").content.includes('class="concept-gallery"'));
assert(!renderPaidWebsiteDesign(galleryDesign,3,galleryMedia.slice(0,1)).files.find(f=>f.path==="portfolio.html").content.includes('class="concept-gallery"'));
console.log("PASS Website concept gallery: saved media only, explicit concept labels, no invented portfolio projects");

const output={websiteBillingMode:"atomic_v1",websiteBillingPending:false,charged:500,websiteFiles:built.files,plan:{editableDesign:built.design,editableDesignHash:built.hash},pageManifest:built.pageManifest};
const production={id:"fixture",production_type:"website",title:"Fixture Studio",status:"ready",output_json:output};
assert(buildPreviewHtml(production).includes("A considered design practice"));
const entries=buildDeliveryEntries(production);assert(entries.some(e=>e.name==="source/index.html"&&e.content.includes("A considered design practice")));
assert(entries.some(e=>e.name==="source/robots.txt"));assert(!entries.some(e=>e.name.startsWith("source/app/")));assert(buildDeliveryZip(entries).length>100);
const next=paidDesignRevision(output,{...design,pages:[{...design.pages[0],headline:"Updated site headline"}]},1,"2026-11-26T20:00:00Z");
assert.equal(next.websiteDesignVersion,2);assert.equal(next.charged,500);assert.equal(paidDesignHistory(next)[0].design.pages[0].headline,design.pages[0].headline);
assert(buildPreviewHtml({...production,output_json:next}).includes("Updated site headline"));assert(buildDeliveryEntries({...production,output_json:next}).some(e=>e.name==="source/index.html"&&e.content.includes("Updated site headline")));
assert.throws(()=>renderPaidWebsiteDesign({...design,pages:[...design.pages,{...design.pages[0],slug:"about",nav:"About",title:"About Fixture Studio",description:"About the studio."}]},1),/scope_changed/);
const api=fs.readFileSync("src/app/api/studio/website-project/route.ts","utf8");assert(api.includes("websiteCreditDeliveryProof(row,proof)"));assert(api.includes('.eq("user_id",a.actor).eq("status","ready").eq("updated_at",a.row.updated_at)'));assert(api.includes("restoreVersion"));
console.log("Paid Website design: canonical preview/ZIP, revision history, package limit, owner and settlement guards");

const {parseWebsiteDemoRequest,applyWebsiteRevision}=load("src/lib/website-assistant-revision.ts");
const first=applyWebsiteRevision(built.design,1,parseWebsiteDemoRequest("renk: açık\nbaşlık: New studio headline",1,"home"));
const quick=renderPaidWebsiteDesign(first.design,1);
const persisted=paidDesignRevision(output,quick.design,1,"2026-11-29T16:00:00Z");
assert.equal(persisted.plan.editableDesignHash,quick.hash);assert.equal(persisted.charged,500);assert.equal(persisted.websiteDesignVersion,2);
const second=applyWebsiteRevision(persisted.plan.editableDesign,2,parseWebsiteDemoRequest("tasarım: galeri",2,"home"));
assert.equal(paidDesignRevision(persisted,second.design,1,"2026-11-29T16:01:00Z").websiteDesignVersion,3);
assert.throws(()=>applyWebsiteRevision(persisted.plan.editableDesign,2,parseWebsiteDemoRequest("renk: yeşil",1,"home")),/stale_revision/);
assert.throws(()=>parseWebsiteDemoRequest("make it beautiful",1,"home"),/unsupported_command/);
const q=api.slice(api.indexOf('if(operation==="quick-edit")'),api.indexOf('if(operation==="revision-preview")'));
assert(q.includes("p.resultHash!==rendered.hash")&&q.includes("p.version!==Number")&&q.includes("providerCalled:false"));
assert(!q.includes("proposePaidWebsiteRevision")&&!q.includes("fetch("));
console.log("PASS free Website quick edit: repeatable versioned changes, stable preview hash, preserved charge and rejection of stale or unsupported commands");

let isolatedClients=0;
const {websiteEditorTestEnvironment}=load("src/lib/website-editor-test-environment.ts",{"@supabase/supabase-js":{createClient:(origin,key)=>{assert.equal(origin,"https://bwzxdxqgrgbsvndinmrv.supabase.co");assert.equal(key,"fixture-service");isolatedClients++;return {fixture:true}}}});
const testEnv={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"feat/crelavo-premium-v3-20261128",STUDIO_WEBSITE_EDITOR_TEST_ENABLED:"true",STUDIO_POYO_TEST_DATABASE_URL:"https://bwzxdxqgrgbsvndinmrv.supabase.co",STUDIO_POYO_TEST_USER_ID:"11111111-1111-4111-8111-111111111111",STUDIO_AGENT_TEST_SERVICE_KEY:"fixture-service",STUDIO_POYO_TEST_PUBLISHABLE_KEY:"sb_publishable_fixture"};
for(const patch of [{VERCEL_ENV:"production"},{VERCEL_GIT_COMMIT_REF:"main"},{STUDIO_WEBSITE_EDITOR_TEST_ENABLED:"false"},{STUDIO_POYO_TEST_DATABASE_URL:"https://yahegfagwxvixjnybkaw.supabase.co"},{STUDIO_AGENT_TEST_SERVICE_KEY:""},{STUDIO_POYO_TEST_PUBLISHABLE_KEY:"private_fixture"}])assert.equal(websiteEditorTestEnvironment({...testEnv,...patch}),null);
assert.equal(isolatedClients,0);
assert.equal(websiteEditorTestEnvironment(testEnv).projectId,"a2f62741-e1f7-473f-8c85-7f24290a1d60");assert.equal(isolatedClients,1);
assert(api.includes("actor!==test.owner||id.data!==test.projectId"));
assert(api.includes('a.testOnly&&(operation==="revision"||operation==="revision-preview"||operation==="revision-quote")&&!revisionProviderKey(a)'));
assert(api.includes('STUDIO_WEBSITE_EDITOR_TEST_AI_MAX_MICRO_USD==="50000"'));
assert(api.includes("STUDIO_AGENT_TEST_PROVIDER_KEY")&&api.includes('p.confirmIsolatedProviderSpend!==true')&&api.includes("p.quoteHash!==quote.quoteHash"));
const {paidRevisionQuote,prepareWebsiteRevisionContext}=load("src/lib/website-paid-revision.ts");
const context=prepareWebsiteRevisionContext({siteId:"11111111-1111-4111-8111-111111111111",version:1,design:built.design});
const quote=paidRevisionQuote(context,"Change the headline");
assert.equal(quote.additionalCredits,0);assert(quote.maximumMicroUSD>0&&quote.maximumMicroUSD<=50000);
assert.equal(quote.quoteHash,paidRevisionQuote(context,"Change the headline").quoteHash);
assert.notEqual(quote.quoteHash,paidRevisionQuote(context,"Change the palette").quoteHash);
assert.notEqual(quote.quoteHash,paidRevisionQuote({...context,version:2},"Change the headline").quoteHash);
console.log("PASS isolated AI revision quote: exact saved version, request scope, 50000 microUSD ceiling and explicit consent; no provider request");
assert(api.includes('if(!a.testOnly)return out({ok:false,code:"not_available"},403)'));
console.log("PASS isolated Website editor: preview branch/owner/project gates, fixed test DB, paid operations disabled by default; isolated ZIP only");

const {websiteRevisionCommercialPlan}=load("src/lib/website-revision-commercial-plan.ts");
const owner="11111111-1111-4111-8111-111111111111";
const candidate=websiteRevisionCommercialPlan(context,"Change the headline",owner,100000);
assert.equal(candidate.approvedTariff,false);assert.equal(candidate.dispatchEnabled,false);assert.equal(candidate.chargeEnabled,false);assert.equal(candidate.invoiceVerified,false);
assert(candidate.minimumCandidateCredits>0&&candidate.minimumCandidateCredits*candidate.minimumPublishedCreditMicroUSD>=2*candidate.maximumProviderMicroUSD);
assert(candidate.creditCheck.ok);
const insufficient=websiteRevisionCommercialPlan(context,"Change the headline",owner,0);
assert.equal(insufficient.creditCheck.code,"insufficient_credits");assert.equal(insufficient.planHash,candidate.planHash);
assert.notEqual(websiteRevisionCommercialPlan(context,"Change the headline","22222222-2222-4222-8222-222222222222",100000).planHash,candidate.planHash);
assert.notEqual(websiteRevisionCommercialPlan(context,"Change the palette",owner,100000).planHash,candidate.planHash);
assert.throws(()=>websiteRevisionCommercialPlan(context,"Change the headline",owner,-1),/credit_policy_unavailable/);
console.log("PASS commercial Website revision candidate: central wallet policy, cost margin floor, owner and design binding, no charge/dispatch");

const composerSource=fs.readFileSync("src/app/dashboard/website-draft/PaidWebsiteProjectTools.tsx","utf8");
assert.equal(composerSource.split('e.key!=="Enter"||e.shiftKey||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229').length-1,2);
assert.equal(composerSource.split("if(e.repeat||busy||requestLock.current)return").length-1,2);
assert(composerSource.includes("function beginRequest(){if(requestLock.current)return false;requestLock.current=true"));
assert(composerSource.includes('await post("revision-quote"')&&composerSource.includes("if(!window.confirm(quote.testOnly"));
console.log("PASS Website keyboard wiring: Enter submits preview/quote, Shift+Enter newline, IME and repeat guard, synchronous request lock; static check");

const mainCanvasSource=fs.readFileSync("src/app/website-design-test/WebsiteDesignPilot.tsx","utf8"),workspaceSource=fs.readFileSync("src/app/dashboard/website-draft/WebsiteDraftWorkspace.tsx","utf8");
assert(mainCanvasSource.includes("const displayedPreviews=assistantPreview?.pages??previews"));
assert(mainCanvasSource.includes("const selectedPreview=previewFor(page.slug)"));
assert(mainCanvasSource.includes("srcDoc={selectedPreview?.content"));
assert(workspaceSource.includes("assistantPreview={assistantPreview?.version===state.version?assistantPreview:null}"));
assert(workspaceSource.includes("const blocked=!state||!!assistantPreview"));
assert(composerSource.includes("activeCanvasPreview?.pages!==quickResult.pages")&&composerSource.includes("activeCanvasPreview?.pages!==preview"));
assert(composerSource.includes("page=apply?quickResult?.page??pageSlug:pageSlug"));
console.log("PASS Website Canvas proposal wiring: primary preview, same-version state, exact displayed proposal approval and delivery guard; static checks");

const {websiteRevisionDeliveryProof}=load("src/lib/website-revision-delivery-proof.ts");
const {validateWebsiteAIRevision}=load("src/lib/studio-agent/website-revision-context.ts");
const proofProposal=validateWebsiteAIRevision(context,{expectedRevision:1,commands:[{op:"headline",page:"home",value:"A verified fixture change"}]});
const proofInput={approval:{jobId:"33333333-3333-4333-8333-333333333333",owner,projectId:context.siteId,version:1,planHash:candidate.planHash,credits:candidate.minimumCandidateCredits,maximumMicroUSD:candidate.maximumProviderMicroUSD},context,instruction:"Change the headline",receipt:{model:candidate.model,requestId:"chatcmpl-fixture-verified",estimatedMicroUSD:100},proposal:proofProposal,limit:1,media:[],scope:undefined};
const proof=websiteRevisionDeliveryProof(proofInput),proofArtifact=Buffer.from(proof.artifactBase64,"base64");
assert.equal(proof.receipt.sha256,require("node:crypto").createHash("sha256").update(proofArtifact).digest("hex"));
assert.equal(proof.chargeEnabled,false);assert.equal(proof.dispatchEnabled,false);assert.equal(proof.receipt.invoiceVerified,false);
assert.equal(JSON.parse(proofArtifact.toString()).projectId,context.siteId);
for(const patch of [
 {approval:{...proofInput.approval,version:2}},
 {approval:{...proofInput.approval,projectId:"44444444-4444-4444-8444-444444444444"}},
 {approval:{...proofInput.approval,owner:"22222222-2222-4222-8222-222222222222"}},
 {approval:{...proofInput.approval,credits:1}},
 {receipt:{...proofInput.receipt,estimatedMicroUSD:proofInput.approval.maximumMicroUSD+1}},
 {receipt:{...proofInput.receipt,model:"different-model"}},
 {proposal:{...proofProposal,resultHash:"0".repeat(64)}},
 {instruction:"Unapproved changed instruction"}
])assert.throws(()=>websiteRevisionDeliveryProof({...proofInput,...patch}));
console.log("PASS repeat Website revision delivery proof: exact quote/owner/project/version, bounded receipt, rendered result and tamper rejection; no charge or provider call");

const {parseWebsiteAssistantRequest}=load("src/lib/website-assistant-revision.ts");
for(const instruction of ["renk koyu olsun","rengi koyu yap","koyu renk olsun","Rengi değiştir."]){
 const base={...built.design,palette:"sand"};
 const change=parseWebsiteAssistantRequest(instruction,1,"home",base);
 assert.equal(change.commands[0].op,"palette");assert.equal(change.commands[0].value,"ink");
}
assert.equal(parseWebsiteAssistantRequest("rengi değiştir",1,"home",{...built.design,palette:"ink"}).commands[0].value,"sand");
assert.equal(parseWebsiteAssistantRequest("tasarımı galeri yap",1,"home",built.design).commands[0].value,"gallery");
assert.equal(parseWebsiteAssistantRequest("başlığı şu olsun: A better studio",1,"home",built.design).commands[0].value,"A better studio");
assert.throws(()=>parseWebsiteAssistantRequest("publish the site and charge the customer",1,"home",built.design),/unsupported_command/);
assert.throws(()=>parseWebsiteAssistantRequest("renk mavi olsun",1,"home",built.design),/unsupported_command/);
const singleChat=fs.readFileSync("src/app/dashboard/website-draft/WebsiteConversationAssistant.tsx","utf8");
assert.equal((singleChat.match(/<textarea\b/g)||[]).length,1);
assert(!singleChat.includes("<details")&&!singleChat.includes("<iframe")&&!singleChat.includes("Hızlı düzenleme"));
assert(singleChat.includes('append("user",text);setDraft("")'));
assert(singleChat.includes('show("quick",preview)')&&singleChat.includes('action:"apply",version:p.version,page:p.pageSlug,instruction:text,resultHash:preview.resultHash'));
assert(singleChat.includes('if(!window.confirm(quote.testOnly'));
assert(workspaceSource.includes("assistantPanel={projectId&&projectTools?<WebsiteConversationAssistant")&&workspaceSource.includes("assistantOnly={Boolean(projectId)}"));
console.log("PASS single Website chat: ordinary Turkish commands, one composer, exact preview/save hash, separate CMS and explicit provider consent");

assert(mainCanvasSource.includes('assistantOnly?<div className={styles.assistantBody} data-assistant-only="true">'));
assert(mainCanvasSource.includes('draggable={!assistantOnly&&!readOnly'));
assert(mainCanvasSource.includes('if(assistantOnly||readOnly||saveBusy||assistantPreview)return'));
assert(workspaceSource.includes("onSave={projectId?undefined:save}"));
assert(!workspaceSource.includes("<SavedWebsiteMedia")&&!workspaceSource.includes("<PaidWebsiteProjectTools")&&!workspaceSource.includes("<WebsiteAdminReview"));
assert(workspaceSource.includes('view==="delivery"')&&workspaceSource.includes("Onaylanan ZIP’i indir"));
console.log("PASS assistant-only Website customer workspace: no direct editor, media or admin panels; read-only Canvas and separate delivery");
