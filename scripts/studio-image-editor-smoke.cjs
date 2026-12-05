const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync('src/components/studio/LocalImageEditor.tsx','utf8');
const start=source.indexOf('const ratioValues:');
const end=source.indexOf('export default function LocalImageEditor(',start);
assert(start>=0&&end>start,'crop calculator and image ratio declarations required');
const compiled=ts.transpileModule(source.slice(start,end),{compilerOptions:{
 module:ts.ModuleKind.None,target:ts.ScriptTarget.ES2022
}}).outputText;
const crop=vm.runInNewContext(compiled+'; adjustedCrop;', {}, {timeout:1000});
const square=crop(1920,1080,'1:1',false);
assert.equal(square.width,1080);
assert.equal(square.height,1080);
const portrait=crop(1920,1080,'9:16',false);
assert(Math.abs(portrait.width/portrait.height-9/16)<.0001);
const landscapeRotated=crop(1920,1080,'16:9',true);
assert(Math.abs(landscapeRotated.height/landscapeRotated.width-16/9)<.0001);
const original=crop(1920,1080,'original',true);
assert.equal(original.width,1920);
assert.equal(original.height,1080);
assert.match(source,/canvas\.current/);
assert.match(source,/ctx\.drawImage\(image/);
assert.match(source,/ctx\.filter=/);
assert.match(source,/exportCanvas\.toBlob/);assert.match(source,/exportCanvas=format==="jpeg"/);
assert.match(source,/URL\.revokeObjectURL/);
const styles=fs.readFileSync('src/app/dashboard/studio-tools.css','utf8');
assert.match(source,/ref=\{picker\}/,'image upload picker must be callable from controls panel');
assert.match(source,/onDrop=\{e=>/,'drag-and-drop import must work');
assert.match(source,/image-editor-controls-prompt/,'disabled controls must guide upload');
assert.match(source,/onChange=\{e=>control.change\(Number\(e.currentTarget.value\)\)\}/,'sliders must update React state');
assert.match(source,/image-editor-slider/,'slider controls must have dedicated styling');
assert.match(styles,/::-webkit-slider-thumb/,'WebKit slider thumb must be visible');
assert.match(styles,/::-moz-range-thumb/,'Firefox slider thumb must be visible');
assert.match(styles,/input\[type=range\]/,'range inputs must bypass global text-input appearance');
assert.match(source,/onClick=\{reset\}/,'reset must remain functional');
assert.match(source,/onClick=\{exportImage\}/,'download must remain functional');
console.log('studio-image-editor-smoke ok: rotated aspect crop, color controls and local PNG export wired');

assert(source.includes("sourceEpoch.current")&&source.includes("sourcePending.current")&&source.includes("layerLock.current"));
assert(source.includes("epoch!==sourceEpoch.current")&&source.includes("image?.close()"));
assert(source.includes("size>maxSourceBytes")&&source.includes("latest.data.user?.id!==owner"));
assert(source.includes("!ready||loading||compare")&&source.includes("controller.abort()"));
console.log("PASS image import concurrency, staged asset scope, byte cap and compare export guards (source assertions)");

{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {encodeImageProject,decodeImageProject}=load("src/lib/studio-local-image-project.ts");
 const sourceBlob=new Blob([Uint8Array.of(1,2,3)],{type:"image/png"}),layerBlob=new Blob([Uint8Array.of(4,5)],{type:"image/webp"});
 const layer={id:"11111111-1111-4111-8111-111111111111",name:"Logo",x:50,y:40,size:25,opacity:75,visible:true,asset:{name:"logo.webp",mime:"image/webp",bytes:2}};
 const m={version:1,source:{name:"source.png",mime:"image/png",bytes:3},settings:{rotation:90,flipped:true,brightness:120,contrast:110,saturation:90,ratio:"4:5",format:"webp",resolution:2048,overlay:"Fixture",overlayColor:"#ffffff",overlaySize:5,background:"transparent"},layers:[layer]};
 (async()=>{
  const file=encodeImageProject(m,sourceBlob,[layerBlob]),decoded=await decodeImageProject(file);
  assert.deepEqual(decoded.manifest,m);
  assert.deepEqual(new Uint8Array(await decoded.source.arrayBuffer()),Uint8Array.of(1,2,3));
  assert.deepEqual(new Uint8Array(await decoded.layers[0].arrayBuffer()),Uint8Array.of(4,5));
  await assert.rejects(()=>decodeImageProject(file.slice(0,file.size-1)));
  await assert.rejects(()=>decodeImageProject(new Blob([file,"extra"])));
  await assert.rejects(()=>decodeImageProject(new Blob(["not a project"])));
  assert.throws(()=>encodeImageProject({...m,layers:[layer,layer]},sourceBlob,[layerBlob,layerBlob]));
  assert.throws(()=>encodeImageProject({...m,settings:{...m.settings,rotation:45}},sourceBlob,[layerBlob]));
  assert.throws(()=>encodeImageProject(m,sourceBlob,[sourceBlob]));
  assert(source.includes("saveEditableProject")&&source.includes("reopenEditableProject")&&source.includes("Existing editor project kept."));
  console.log("PASS portable editable image project manifest, asset byte roundtrip, duplicate layer, corrupt/truncated/trailing file rejection and save/open wiring");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

const cloud=fs.readFileSync("src/lib/studio-cloud-image-project.ts","utf8"),page=fs.readFileSync("src/app/dashboard/studio-image-editor/page.tsx","utf8");
assert(cloud.includes("upsert:false")&&cloud.includes("digest(readback.data)!==sha")&&cloud.includes('eq("user_id",owner)')&&cloud.includes('eq("category",c)'));
assert(page.includes('process.env.VERCEL_ENV!=="production"')&&page.includes("CRELAVO_STUDIO_IMAGE_CLOUD_TEST_ENABLED"));
assert(source.includes("cloudOwner.current!==next")&&source.includes("authOwner.current!==expectedOwner"));
console.log("PASS isolated image cloud snapshot ownership/integrity wiring (source assertions)");

assert(cloud.includes("existingProjectId")&&cloud.includes("300000000")&&cloud.includes("rows.length>=30"));
assert(cloud.includes('select("id,revision")')&&cloud.includes('saved.error?.code==="23514"'));
assert(source.includes("cloudProject.current")&&source.includes("saved.projectId")&&source.includes("file.projectId,file.revision"));
assert(source.includes("Save new cloud revision (test)")&&source.includes("Current cloud revision:"));
console.log("PASS image cloud revision identity, quota preflight and history wiring (source assertions)");

{
 const {retainedImageLayerIds,imageDecodeBudget}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-layer-budget.ts");
 assert.deepEqual([...retainedImageLayerIds([{id:"a"}],[[{id:"b"},{id:"a"}]],[[{id:"c"}]])].sort(),["a","b","c"]);
 assert.equal(retainedImageLayerIds([],[],[]).size,0);
 assert.equal(imageDecodeBudget(40000000,24000000,16000000),true);
 assert.equal(imageDecodeBudget(40000000,24000000,16000001),false);
 assert.equal(imageDecodeBudget(70000000,10000000,1),false);
 assert.equal(imageDecodeBudget(NaN,0,1),false);
 assert(source.includes("releaseUnusedLayers")&&source.includes("Project media · reuse as layer"));
 assert(source.includes("verifiedOwner")&&source.includes("epoch,owner)")&&source.includes("setMediaTray([])"));
 console.log("PASS image history retention, pixel limits, reusable media and authenticated source cleanup wiring");
}

{
 const {verifiedEditorLibraryImage}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-library-contract.ts");
 const owner="11111111-1111-4111-8111-111111111111",item="22222222-2222-4222-8222-222222222222",media="33333333-3333-4333-8333-333333333333";
 const i={id:item,user_id:owner,kind:"character",name:"Fixture",latest_version:2,archived_at:null};
 const l={item_id:item,user_id:owner,version:2,media_id:media};
 const a={id:media,user_id:owner,kind:"image",mime:"image/png",bytes:100,object_key:owner+"/"+media+"/original",state:"verified",sha256:"a".repeat(64),duration_ms:null};
 const p={media_id:media,user_id:owner,status:"verified",identity_kind:"authorized_person",face_allowed:true,reviewed_at:"2026-12-03T00:00:00Z",reviewer:owner,review_note:"Fixture permission"};
 assert.equal(verifiedEditorLibraryImage(owner,i,l,a,p).mediaId,media);
 assert.throws(()=>verifiedEditorLibraryImage(owner,i,{...l,version:1},a,p));
 assert.throws(()=>verifiedEditorLibraryImage(owner,{...i,archived_at:"2026-12-03"},l,a,p));
 assert.throws(()=>verifiedEditorLibraryImage(owner,i,l,a,{...p,status:"revoked"}));
 assert.throws(()=>verifiedEditorLibraryImage(owner,i,l,a,{...p,face_allowed:false}));
 assert.throws(()=>verifiedEditorLibraryImage(owner,i,l,{...a,user_id:item},p));
 assert.throws(()=>verifiedEditorLibraryImage(owner,i,l,{...a,object_key:"another/path"},p));
 const route=fs.readFileSync("src/app/api/studio/image-library/route.ts","utf8");
 assert(route.includes('CRELAVO_STUDIO_IMAGE_LIBRARY_TEST_ENABLED')&&route.includes('providerTransfer:false')&&route.includes('library_hash_mismatch')&&route.includes('library_permission_changed'));
 assert(source.includes('libraryAction("source")')&&source.includes('libraryAction("layer")')&&source.includes("setLibraryRows([])"));
 console.log("PASS approved image library contract: current version, owner, archive, permission revocation, face consent and storage path");
}

{
 const {prepareLibraryImageStage,publicLibraryImageQuote}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-library-stage-plan.ts");
 const {createHash}=require("node:crypto"),sharp=require("sharp");
 (async()=>{
 const owner="11111111-1111-4111-8111-111111111111",itemId="22222222-2222-4222-8222-222222222222",mediaId="33333333-3333-4333-8333-333333333333",jobId="44444444-4444-4444-8444-444444444444";
 const bytes=await sharp({create:{width:32,height:32,channels:3,background:"#123456"}}).png().toBuffer();
 const sha256=createHash("sha256").update(bytes).digest("hex");
 const rows={item:{id:itemId,user_id:owner,kind:"character",name:"Fixture",latest_version:1,archived_at:null},link:{item_id:itemId,user_id:owner,version:1,media_id:mediaId},asset:{id:mediaId,user_id:owner,kind:"image",mime:"image/png",bytes:bytes.length,object_key:owner+"/"+mediaId+"/original",state:"verified",sha256,duration_ms:null},permission:{media_id:mediaId,user_id:owner,status:"verified",identity_kind:"original_or_licensed",face_allowed:true,reviewed_at:"2026-12-03T00:00:00Z",reviewer:owner,review_note:"Synthetic fixture permission"}};
 const req={owner,provider:"minimax",reference:{itemId,version:1,mediaId},draft:{jobId,category:"visual_clone",title:"Fixture",brief:"Original character illustration",aspect:"1:1",count:1,autoResume:false}};
 const tariff={version:"fixture",credits:10,maxMicroUSD:10000};
 const resolve=async()=>rows,read=async()=>bytes;
 const p=await prepareLibraryImageStage(req,tariff,resolve,read),pub=publicLibraryImageQuote(p);
 assert.equal(p.binding.sourceSha256,sha256);assert.equal(pub.credits,10);assert.equal(pub.dispatchEnabled,false);assert(!JSON.stringify(pub).includes("referenceJpeg"));
 assert.equal((await prepareLibraryImageStage(req,tariff,resolve,read)).quoteHash,p.quoteHash);
 assert.notEqual((await prepareLibraryImageStage({...req,draft:{...req.draft,brief:"Different composition"}},tariff,resolve,read)).quoteHash,p.quoteHash);
 await assert.rejects(()=>prepareLibraryImageStage({...req,provider:"stability"},tariff,resolve,read));
 await assert.rejects(()=>prepareLibraryImageStage(req,tariff,resolve,async()=>Buffer.from("wrong")));
 let checks=0;await assert.rejects(()=>prepareLibraryImageStage(req,tariff,async()=>++checks===1?rows:{...rows,permission:{...rows.permission,status:"revoked"}},read));
 await assert.rejects(()=>prepareLibraryImageStage({...req,draft:{...req.draft,referenceConsent:true}},tariff,resolve,read));
 await assert.rejects(()=>prepareLibraryImageStage(req,tariff,async()=>({...rows,item:{...rows.item,kind:"object"}}),read));
 const editTariff={...tariff,editCredits:20,editMaxMicroUSD:50000};
 const objectRows={...rows,item:{...rows.item,kind:"object"}};
 const product=await prepareLibraryImageStage({...req,provider:"stability",operation:"product_reference",draft:{...req.draft,category:"image",brief:"Original product studio composition"}},editTariff,async()=>objectRows,read);
 assert.equal(product.binding.operation,"product_reference");assert.equal(product.stagePlan.steps[0].operation,"image_edit");assert.equal(product.credits,20);
 for(const operation of ["remove_background","replace_background","replace_object","upscale"]){
  const plan=await prepareLibraryImageStage({...req,provider:"stability",operation,...(operation==="replace_object"?{search:"fixture object"}:{}),draft:{...req.draft,category:"image"}},editTariff,resolve,read);
  assert.equal(plan.binding.operation,operation);assert.equal(plan.dispatchEnabled,false);assert.equal(plan.credits,20);assert.notEqual(plan.quoteHash,p.quoteHash);
 }
 await assert.rejects(()=>prepareLibraryImageStage({...req,provider:"stability",operation:"product_reference"},editTariff,resolve,read));
 const panel=fs.readFileSync("src/components/studio/ImageLibraryProductionPanel.tsx","utf8");assert(panel.includes("Confirm exact quote for review")&&panel.includes("No credits reserved or spent."));

 console.log("PASS library image stage quote: real synthetic JPEG normalization, hash binding, permissions recheck, provider and input gates");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const api=fs.readFileSync("src/app/api/studio/image-library-quote/route.ts","utf8"),panel=fs.readFileSync("src/components/studio/ImageLibraryProductionPanel.tsx","utf8"),service=fs.readFileSync("src/lib/studio-agent/stage-service.ts","utf8");
 assert(api.includes("prepareQueue:z.literal(true)")&&api.includes("v.prepareQueue&&!v.approval")&&api.includes("studio_image_reference_prepare_queue"));
 assert(panel.includes("Prepare production record")&&panel.includes("No provider call or credit reservation."));
 assert(service.includes('e.scope==="isolated"')&&service.includes('code:"reference_billing_release_required",dispatched:false'));
 console.log("PASS held image reference queue UI and runner fail-closed wiring (source assertions)");
}

{
 const {prepareFullResolutionReference,reviewReferenceImageDelivery}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-reference-delivery-review.ts");
 const sharp=require("sharp"),{createHash}=require("node:crypto"),hash=b=>createHash("sha256").update(b).digest("hex");
 (async()=>{
  const source=await sharp({create:{width:1200,height:800,channels:4,background:{r:45,g:55,b:65,alpha:0.5}}}).png().toBuffer();
  const maskRaw=Buffer.alloc(1200*800);maskRaw.fill(255,0,400*1200);
  const mask=await sharp(maskRaw,{raw:{width:1200,height:800,channels:1}}).png().toBuffer();
  const prep=await prepareFullResolutionReference(source,hash(source),mask);
  assert.equal(prep.proof.width,1200);assert.equal(prep.proof.height,800);assert.equal(prep.proof.hasAlpha,true);assert.equal(prep.proof.maskSha256,hash(prep.maskBytes));
  assert.equal((await sharp(prep.bytes).metadata()).hasAlpha,true);
  await assert.rejects(()=>prepareFullResolutionReference(source,"a".repeat(64),mask));
  await assert.rejects(()=>prepareFullResolutionReference(source,hash(source),source));
  const white=await sharp({create:{width:1200,height:800,channels:3,background:"#ffffff"}}).png().toBuffer();
  await assert.rejects(()=>prepareFullResolutionReference(source,hash(source),white));
  const owner="11111111-1111-4111-8111-111111111111",jobId="22222222-2222-4222-8222-222222222222";
  const binding={owner,jobId,quoteHash:"a".repeat(64),stagePlanHash:"b".repeat(64),operation:"upscale",sourceSha256:hash(source),width:1200,height:800,maximumProviderMicroUSD:50000};
  const artifact=await sharp(source).resize(2400,1600).png().toBuffer();
  const receipt={provider:"stability",model:"upscale/fast",providerRequestId:"fixture-request-123",imageCount:1,sha256:hash(artifact),width:2400,height:1600,mime:"image/png",costState:"pending_reconciliation"};
  const evidence={owner,jobId,quoteHash:binding.quoteHash,stagePlanHash:binding.stagePlanHash,provider:"stability",model:"upscale/fast",providerRequestId:receipt.providerRequestId,source:"reviewed_provider_usage",evidenceRef:"synthetic-fixture-123",evidenceSha256:"c".repeat(64),currency:"USD",actualMicroUSD:20000};
  assert.equal((await reviewReferenceImageDelivery(binding,receipt,artifact,null)).state,"cost_evidence_required");
  assert.equal((await reviewReferenceImageDelivery(binding,receipt,artifact,{...evidence,actualMicroUSD:50001})).state,"cost_over_budget");
  assert.equal((await reviewReferenceImageDelivery(binding,receipt,artifact,{...evidence,providerRequestId:"wrong-request-123"})).state,"cost_evidence_mismatch");
  const verified=await reviewReferenceImageDelivery(binding,receipt,artifact,evidence);assert.equal(verified.state,"reviewed_evidence_candidate");assert.equal(verified.settlementReady,false);assert.equal(verified.dispatchEnabled,false);
  await assert.rejects(()=>reviewReferenceImageDelivery(binding,{...receipt,sha256:"d".repeat(64)},artifact,evidence));
  const sameReceipt={...receipt,width:1200,height:800,sha256:hash(source)};
  await assert.rejects(()=>reviewReferenceImageDelivery(binding,sameReceipt,source,evidence));
  const transparentRaw=Buffer.alloc(32*32*4,255);for(let i=3;i<32*16*4;i+=4)transparentRaw[i]=0;
  const transparent=await sharp(transparentRaw,{raw:{width:32,height:32,channels:4}}).png().toBuffer();
  const bgBinding={...binding,operation:"remove_background"},bgReceipt={...receipt,model:"edit/remove-background",width:32,height:32,sha256:hash(transparent)};
  assert.equal((await reviewReferenceImageDelivery(bgBinding,bgReceipt,transparent,null)).technicalArtifactValid,true);
  await assert.rejects(()=>reviewReferenceImageDelivery(bgBinding,{...bgReceipt,width:1200,height:800,sha256:hash(source)},source,null));
  console.log("PASS full-resolution 1200x800 alpha/mask preparation, 2400x1600 upscale proof and reviewed-cost evidence gates (synthetic offline only)");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const {rasterizeImageMask}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-mask-raster.ts"),sharp=require("sharp");
 (async()=>{
 const strokes=[{radius:.05,points:[{x:.2,y:.3},{x:.6,y:.3}]},{radius:.025,points:[{x:.8,y:.8}]}];
 const m=await rasterizeImageMask(1200,800,strokes);
 assert(m.selectedPixels>0&&m.selectedPixels<m.totalPixels);assert.equal(m.totalPixels,960000);
 const meta=await sharp(m.png).metadata();assert.equal(meta.width,1200);assert.equal(meta.height,800);assert.equal(meta.hasAlpha,false);
 const data=await sharp(m.png).greyscale().raw().toBuffer();assert(data.every(x=>x===0||x===255));assert.equal(data[240*1200+480],255);assert.equal(data[0],0);
 assert.deepEqual((await rasterizeImageMask(1200,800,strokes)).png,m.png);
 await assert.rejects(()=>rasterizeImageMask(4097,800,strokes));
 await assert.rejects(()=>rasterizeImageMask(1200,800,[]));
 await assert.rejects(()=>rasterizeImageMask(1200,800,[{radius:.05,points:[{x:2,y:.5}]}]));
 await assert.rejects(()=>rasterizeImageMask(1200,800,Array.from({length:33},()=>strokes[0])));
 const editor=fs.readFileSync("src/components/studio/ImageReferenceMaskEditor.tsx","utf8");
 assert(editor.includes("setPointerCapture")&&editor.includes('touchAction:"none"')&&editor.includes("sourceSha256!==preview.sourceSha256"));
 assert(editor.includes("Undo brush stroke")&&editor.includes("Validate full-resolution mask"));
 console.log("PASS full-resolution binary brush mask raster, deterministic output, bounds and private source hash UI wiring");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const api=fs.readFileSync("src/app/api/studio/image-library/route.ts","utf8"),editor=fs.readFileSync("src/components/studio/ImageReferenceMaskEditor.tsx","utf8");
 assert(api.includes('CRELAVO_STUDIO_IMAGE_MASK_STORAGE_TEST_ENABLED')&&api.includes("mask_proof_changed")&&api.includes('upsert:false'));
 assert(api.includes("studio_image_reference_preparation_finish")&&api.includes("readback_unconfirmed")&&api.includes('eq("state","uploading")'));
 assert(editor.includes("Save verified source + mask (test)")&&editor.includes("maskSha256:proof.maskSha256")&&editor.includes("sourceSha256:preview.sourceSha256"));
 console.log("PASS private mask preparation explicit confirmation, exact proof and immutable upload wiring (source assertions)");
}

{
 const {buildPreparedMaskDraftQuote}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-prepared-mask-quote.ts");
 const owner="11111111-1111-4111-8111-111111111111",preparationId="22222222-2222-4222-8222-222222222222",itemId="33333333-3333-4333-8333-333333333333",mediaId="44444444-4444-4444-8444-444444444444";
 const p={owner,preparationId,itemId,mediaId,version:1,sourceSha256:"a".repeat(64),preparedSha256:"b".repeat(64),maskSha256:"c".repeat(64),width:1200,height:800,selectedPixels:5000};
 const t={version:"fixture",credits:10,maxMicroUSD:10000,editCredits:20,editMaxMicroUSD:50000},d={category:"image",operation:"erase_object",brief:""};
 const q=buildPreparedMaskDraftQuote(p,d,t);
 assert.equal(q.model,"edit/erase");assert.equal(q.credits,20);assert.equal(q.approvalEnabled,false);assert.equal(q.dispatchEnabled,false);assert.equal(q.settlementReady,false);
 assert.equal(buildPreparedMaskDraftQuote(p,d,t).quoteHash,q.quoteHash);
 assert.notEqual(buildPreparedMaskDraftQuote({...p,maskSha256:"d".repeat(64)},d,t).quoteHash,q.quoteHash);
 assert.notEqual(buildPreparedMaskDraftQuote(p,{...d,operation:"inpaint",brief:"A new original object"},t).quoteHash,q.quoteHash);
 assert.throws(()=>buildPreparedMaskDraftQuote(p,{...d,operation:"inpaint"},t));
 assert.throws(()=>buildPreparedMaskDraftQuote({...p,selectedPixels:960000},d,t));
 assert.throws(()=>buildPreparedMaskDraftQuote(p,d,{version:"fixture",credits:10,maxMicroUSD:10000}));
 const api=fs.readFileSync("src/app/api/studio/image-library/route.ts","utf8"),editor=fs.readFileSync("src/components/studio/ImageReferenceMaskEditor.tsx","utf8");
 assert(api.includes("existingPreparation")&&api.includes("preparation_raster_changed")&&api.includes("buildPreparedMaskDraftQuote"));
 assert(editor.includes("Reopen mask")&&editor.includes("Review masked draft quote"));
 console.log("PASS stored mask replay and exact masked operation draft quote binding (offline only)");
}

{
 const {prepareExactMaskedStabilityForm}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-full-resolution-stability.ts"),sharp=require("sharp"),{createHash}=require("node:crypto");
 (async()=>{
 const source=await sharp({create:{width:1200,height:800,channels:3,background:"#345678"}}).png().toBuffer();
 const raw=Buffer.alloc(960000);raw.fill(255,120000,240000);
 const mask=await sharp(raw,{raw:{width:1200,height:800,channels:1}}).png().toBuffer();
 const digest=b=>createHash("sha256").update(b).digest("hex");
 const v={operation:"erase_object",prompt:"",sourceSha256:digest(source),maskSha256:digest(mask),width:1200,height:800};
 const p=await prepareExactMaskedStabilityForm(v,source,mask);
 assert.equal(p.url,"https://api.stability.ai/v2beta/stable-image/edit/erase");assert.equal(p.dispatchEnabled,false);assert.equal(p.actualCostVerified,false);
 assert.deepEqual(Buffer.from(await p.form.get("image").arrayBuffer()),source);assert.deepEqual(Buffer.from(await p.form.get("mask").arrayBuffer()),mask);
 assert.equal(p.form.get("grow_mask"),"0");assert.equal(p.form.has("prompt"),false);
 const replacement=await prepareExactMaskedStabilityForm({...v,operation:"inpaint",prompt:"A red cube"},source,mask);assert.equal(replacement.form.get("prompt"),"A red cube");
 await assert.rejects(()=>prepareExactMaskedStabilityForm({...v,width:1201},source,mask));
 await assert.rejects(()=>prepareExactMaskedStabilityForm({...v,maskSha256:"a".repeat(64)},source,mask));
 await assert.rejects(()=>prepareExactMaskedStabilityForm({...v,operation:"inpaint"},source,mask));
 console.log("PASS exact full-resolution mask multipart bytes, fixed provider routes, hash and geometry guards (no provider call)");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const {inspectMaskedImageChange}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-masked-quality.ts"),sharp=require("sharp"),{createHash}=require("node:crypto");
 (async()=>{
 const width=128,height=96,maskRaw=Buffer.alloc(width*height);maskRaw.fill(255,0,width*48);
 const mask=await sharp(maskRaw,{raw:{width,height,channels:1}}).png().toBuffer();
 const original=Buffer.alloc(width*height*3,40),local=Buffer.from(original);local.fill(180,0,width*48*3);
 const png=raw=>sharp(raw,{raw:{width,height,channels:3}}).png().toBuffer(),source=await png(original),result=await png(local),global=await png(Buffer.alloc(original.length,180));
 const h=b=>createHash("sha256").update(b).digest("hex"),v={sourceSha256:h(source),maskSha256:h(mask),outputSha256:h(result),width,height};
 const review=await inspectMaskedImageChange(v,source,mask,result);assert.equal(review.state,"technical_review_candidate");assert.equal(review.changedInside,1);assert.equal(review.changedOutside,0);assert.equal(review.deliveryEnabled,false);assert.equal(review.settlementReady,false);
 assert.equal((await inspectMaskedImageChange({...v,outputSha256:h(source)},source,mask,source)).state,"no_visible_mask_change");
 assert.equal((await inspectMaskedImageChange({...v,outputSha256:h(global)},source,mask,global)).state,"outside_mask_change_review");
 await assert.rejects(()=>inspectMaskedImageChange({...v,outputSha256:"a".repeat(64)},source,mask,result));
 console.log("PASS masked result comparison, unchanged and excessive outside-change flags; no semantic or billing approval");
 })().catch(e=>{console.error(e);process.exitCode=1});
 const api=fs.readFileSync("src/app/api/studio/image-library/route.ts","utf8"),editor=fs.readFileSync("src/components/studio/ImageReferenceMaskEditor.tsx","utf8");
 assert(api.includes("studio_masked_image_jobs")&&api.includes("masked_quote_changed_or_underbudget")&&api.includes('creditsReserved:false,charged:false'));
 assert(editor.includes("Record draft job for review")&&editor.includes('data.job?.quoteHash!==maskQuote?.quoteHash'));
}

{
 const api=fs.readFileSync("src/app/api/studio/image-library/route.ts","utf8"),editor=fs.readFileSync("src/components/studio/ImageReferenceMaskEditor.tsx","utf8");
 assert(api.includes("studio_masked_image_review_status")&&api.includes('eq("user_id",owner).in("preparation_id",ids)'));
 assert(editor.includes("Refresh masked job history")&&editor.includes("Check result and cost review")&&editor.includes("v.settlementReady!==false||v.deliveryEnabled!==false"));
 console.log("PASS masked held job review status owner scope and fail-closed UI wiring (source assertions)");
}

{
 const {inspectStabilityBalance,rehearseMaskedStabilityResponse}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-masked-transport.ts"),sharp=require("sharp"),{createHash}=require("node:crypto");
 (async()=>{
 let calls=0;
 const balance=await inspectStabilityBalance("fixture",async(url,req)=>{calls++;assert.equal(url,"https://api.stability.ai/v1/user/balance");assert.equal(req.method,"GET");assert.equal(req.redirect,"error");return Response.json({credits:5});});
 assert.equal(balance.state,"balance_read");assert.equal(balance.sufficientForOneEdit,true);assert.equal(balance.actualCostVerified,false);assert(!Object.hasOwn(balance,"credits"));
 assert.equal((await inspectStabilityBalance("fixture",async()=>Response.json({credits:4.99}))).sufficientForOneEdit,false);
 assert.equal((await inspectStabilityBalance("",async()=>{throw Error("unexpected");})).state,"key_missing");
 assert.equal((await inspectStabilityBalance("fixture",async()=>Response.json({credits:"5"}))).state,"balance_unconfirmed");
 assert.equal((await inspectStabilityBalance("fixture",async()=>new Response("x",{status:401}))).state,"http_401");
 assert.equal(calls,1);
 for(const invalid of ["bad key","bad\nkey","a".repeat(4097),"bad\u0000key"]){
  assert.equal((await inspectStabilityBalance(invalid,async()=>{calls++;throw Error("unexpected network");})).state,"key_invalid");
 }
 assert.equal(calls,1);
 assert.equal((await inspectStabilityBalance("  fixture  ",async(url,req)=>{assert.equal(req.headers.Authorization,"Bearer fixture");return Response.json({credits:5});})).state,"balance_read");
 const w=128,h=96,raw=Buffer.alloc(w*h);raw.fill(255,0,w*48);
 const mask=await sharp(raw,{raw:{width:w,height:h,channels:1}}).png().toBuffer();
 const src=Buffer.alloc(w*h*3,20),dst=Buffer.from(src);dst.fill(200,0,w*48*3);
 const png=x=>sharp(x,{raw:{width:w,height:h,channels:3}}).png().toBuffer(),source=await png(src),output=await png(dst);
 const digest=x=>createHash("sha256").update(x).digest("hex");
 const spec={owner:"11111111-1111-4111-8111-111111111111",jobId:"22222222-2222-4222-8222-222222222222",quoteHash:"a".repeat(64),operation:"erase_object",prompt:"",sourceSha256:digest(source),maskSha256:digest(mask),width:w,height:h,maximumProviderMicroUSD:50000};
 const headers={"x-request-id":"fixture-response-123","finish-reason":"SUCCESS","content-type":"image/png"};
 const result=await rehearseMaskedStabilityResponse(spec,source,mask,async(url,req)=>{assert.equal(url,"https://api.stability.ai/v2beta/stable-image/edit/erase");assert.equal(req.method,"POST");assert.equal(req.headers.Authorization,"Bearer synthetic-fixture-only");assert.deepEqual(Buffer.from(await req.body.get("mask").arrayBuffer()),mask);return new Response(output,{headers});});
 assert.equal(result.state,"synthetic_artifact_review");assert.equal(result.review.changedInside,1);assert.equal(result.review.changedOutside,0);assert.equal(result.actualCostVerified,false);assert.equal(result.deliveryEnabled,false);
 assert.equal((await rehearseMaskedStabilityResponse(spec,source,mask,async()=>new Response(output,{headers:{"content-type":"image/png"}}))).state,"response_review_required");
 assert.equal((await rehearseMaskedStabilityResponse(spec,source,mask,async()=>new Response(output,{headers:{...headers,"content-length":"12582913"}}))).state,"response_review_required");
 assert.equal((await rehearseMaskedStabilityResponse(spec,source,mask,async()=>{throw Error("timeout");})).state,"response_review_required");
 await assert.rejects(()=>rehearseMaskedStabilityResponse(spec,source,mask,fetch));
 console.log("PASS read-only provider balance and bounded synthetic masked response, exact bytes, quality, missing receipt and timeout gates");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const {assertLibrarySignedUrl}=require("./studio-agent-test-loader.cjs").load("src/lib/studio-image-library-download.ts");
 const owner="11111111-1111-4111-8111-111111111111",media="22222222-2222-4222-8222-222222222222";
 const url="https://bwzxdxqgrgbsvndinmrv.supabase.co/storage/v1/object/sign/model-original-quarantine/"+owner+"/"+media+"/original?token=synthetic-fixture";
 assert.equal(assertLibrarySignedUrl(url,owner,media),url);
 for(const bad of [url.replace("bwzxdxqgrgbsvndinmrv","yahegfagwxvixjnybkaw"),url.replace(media,owner),url.replace("/sign/","/public/"),url+"&token=duplicate",url+"&download=x",url+"#fragment",url.split("?")[0]])assert.throws(()=>assertLibrarySignedUrl(bad,owner,media));
 const api=fs.readFileSync("src/app/api/studio/image-library/route.ts","utf8"),helper=fs.readFileSync("src/lib/studio-image-library-download.ts","utf8"),mask=fs.readFileSync("src/components/studio/ImageReferenceMaskEditor.tsx","utf8");
 assert(api.includes("createSignedUrl(row.objectKey,60)")&&api.includes("signed_delivery_required"));
 assert(helper.includes('credentials:"omit"')&&helper.includes('redirect:"error"')&&helper.includes("digest!==d.sha256"));
 assert(source.includes("fetchVerifiedLibraryBlob(query,owner,selected.mediaId")&&mask.includes("fetchVerifiedLibraryBlob(query,uid,reference.mediaId"));
 console.log("PASS private signed library delivery scope and editor integration guards");
}
