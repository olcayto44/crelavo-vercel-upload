import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {existsSync} from "node:fs";
// Match Next's extensionless local TS resolution in the offline Node runner.
registerHooks({resolve(specifier,context,next){if(specifier.startsWith(".")&&context.parentURL?.startsWith("file:")){const candidate=new URL(specifier+".ts",context.parentURL);if(existsSync(candidate))return next(candidate.href,context);}return next(specifier,context);}});
import type {SpacePhotoPlan} from "../src/lib/space-design-photo-plan.ts";
const {spaceGroups,spaceStyles,isSpaceSelection,getSpaceAreas,getSpaceGroup,resolveSpaceSelection}=await import("../src/lib/space-design-options.ts");
const {calculateSpaceTariff}=await import("../src/lib/space-design-pricing.ts");
const {catalogLocales,hasSpaceCatalogLabel,spaceCatalogLabel}=await import("../src/lib/space-design-catalog-labels.ts");
const {spaceDesignPrompt}=await import("../src/lib/space-design-prompt.ts");
const {levels}=await import("../src/lib/staging-levels.ts");
const types=spaceGroups.flatMap(g=>Array.from(g.types));
assert.equal(new Set(types).size,types.length);
assert.equal(spaceGroups.length,8);
assert.equal(types.length,46);
assert.equal(spaceStyles.length,9);
assert.deepEqual(levels.map(l=>l.id),["economy","standard","luxury","ultra"]);
let combinations=0;
for(const group of spaceGroups){
 for(const property of group.types){
  assert.equal(getSpaceGroup(property),group.id);
  for(const area of getSpaceAreas(property)){
   combinations++;
   for(const style of spaceStyles)assert.equal(isSpaceSelection(property,area,style),true);
   for(const key of [group.en,property,area,...spaceStyles]){
    assert.equal(hasSpaceCatalogLabel(key),true,key);
    for(const lang of catalogLocales)assert.ok(spaceCatalogLabel(lang,key),lang+": "+key);
   }
  }
 }
}
assert.equal(combinations,446);
assert.equal(isSpaceSelection("Supermarket","Fitting room","Modern"),false);
for(const property of ["Apartment","Villa","House"]){
 for(const area of ["Living room","Sitting room","Kitchen","Bathroom","En-suite bathroom","Primary bedroom","Children's bedroom","Dressing room","Home library","Study room","Home office","Veranda"]){
  assert.ok(isSpaceSelection(property,area,"Modern"),property+": "+area);
  assert.equal(resolveSpaceSelection(property,area).area,area);
  for(const lang of catalogLocales)assert.ok(hasSpaceCatalogLabel(area)&&spaceCatalogLabel(lang,area));
 }
}
assert.equal(isSpaceSelection("Office","Private office","Modern"),true);
assert.equal(isSpaceSelection("Office","Staff kitchenette","Modern"),true);
assert.equal(isSpaceSelection("Commercial unit","Back office","Modern"),true);
assert.equal(isSpaceSelection("Factory","En-suite bathroom","Modern"),false);
assert.equal(isSpaceSelection("School","Classroom","Modern"),true);
assert.equal(isSpaceSelection("Kindergarten","Commercial kitchen","Modern"),false);
assert.deepEqual(resolveSpaceSelection("School","Classroom"),{property:"School",area:"Classroom",group:"education"});
assert.equal(resolveSpaceSelection("Supermarket","Fitting room").area,"Sales floor");
assert.equal(resolveSpaceSelection("unknown","unknown").property,"Apartment");
assert.match(spaceDesignPrompt("School","Classroom","Modern",levels[0].brief),/student desks|learning furniture/i);
assert.match(spaceDesignPrompt("Factory","Production floor","Modern",levels[0].brief),/machine guarding/i);
assert.throws(()=>spaceDesignPrompt("Factory","Bedroom","Modern","economy"));
assert.equal(isSpaceSelection("Factory","Bedroom","Modern"),false);
assert.equal(isSpaceSelection("Unknown","Garden","Modern"),false);
assert.equal(isSpaceSelection("Garden","Garden","Unknown"),false);
console.log("Space design catalog checks passed");

// Tariff calculation is only an estimate: no live price is activated by these assertions.
const now=Date.parse("2026-12-26T00:00:00Z");
const cost={providerMicroUsd:1000,computeMicroUsd:200,storageMicroUsd:100,reviewMicroUsd:100,retryMicroUsd:100,verified:true,verifiedAt:new Date(now).toISOString()};
const policy={netMicroUsdPerCredit:1000,targetMarginBps:2500,verified:true};
assert.equal(calculateSpaceTariff("hd",cost,policy,now).credits,2);
assert.equal(calculateSpaceTariff("hd",cost,policy,now).enabled,false);
assert.equal(calculateSpaceTariff("hd",{...cost,verified:false},policy,now).reason,"unverified_cost_or_policy");
assert.equal(calculateSpaceTariff("hd",cost,{...policy,netMicroUsdPerCredit:0},now).reason,"unverified_cost_or_policy");
assert.equal(calculateSpaceTariff("hd",cost,policy,now+8*86400000).reason,"unverified_cost_or_policy");
console.log("Space design tariff checks passed");

const {publicProviderRates,estimateImageUsage,estimateReviewUsage,estimateMagiListPrice}=await import("../src/lib/provider-public-rates.ts");
const {previewSpaceTariff}=await import("../src/lib/space-design-tariff-preview.ts");
assert.equal(publicProviderRates.image.model,"gpt-image-2.6-sunburst");
assert.deepEqual([5,10,15].map(s=>estimateMagiListPrice(s)?.estimatedMicroUsd),[350000,700000,1050000]);
assert.equal(estimateMagiListPrice(5)?.providerCredits,70);
assert.equal(estimateMagiListPrice(3),null);
assert.equal(estimateMagiListPrice(4.5),null);
assert.equal(estimateImageUsage({input_tokens:120,input_tokens_details:{text_tokens:20,image_tokens:100},output_tokens:100,total_tokens:220})?.estimatedMicroUsd,3900);
assert.equal(estimateImageUsage({input_tokens:120,input_tokens_details:{text_tokens:20,image_tokens:100},output_tokens:100,total_tokens:221}),null);
assert.equal(estimateImageUsage(null),null);
assert.equal(estimateReviewUsage({prompt_tokens:101,completion_tokens:11,total_tokens:112})?.estimatedMicroUsd,16);
assert.equal(estimateReviewUsage({prompt_tokens:101,completion_tokens:11,total_tokens:100}),null);
assert.equal(estimateReviewUsage({prompt_tokens:272001,completion_tokens:11,total_tokens:272012})?.estimatedMicroUsd,54409);
assert.equal(publicProviderRates.review.model,"gpt-6-luna");
const scenario={grossMicroUsdPerCredit:4916,revenueHaircutBps:1000,targetMarginBps:2500};
const draft=(seconds:number)=>previewSpaceTariff({providerMicroUsd:estimateMagiListPrice(seconds)!.estimatedMicroUsd,computeMicroUsd:0,storageMicroUsd:0,reviewMicroUsd:0,retryMicroUsd:0},scenario);
assert.deepEqual([5,10,15].map(s=>draft(s)?.credits),[106,211,317]);
assert.equal(draft(5)?.enabled,false);
assert.equal(draft(5)?.verified,false);
assert.equal(previewSpaceTariff({providerMicroUsd:-1,computeMicroUsd:0,storageMicroUsd:0,reviewMicroUsd:0,retryMicroUsd:0},scenario),null);
console.log("Space design public rate and disabled draft tariff checks passed");


const {resolveSpaceConfiguration,spaceStudioHref}=await import("../src/lib/space-design-public-config.ts");
const {spacePageCopy}=await import("../src/lib/space-design-page-copy.ts");
import {readFileSync} from "node:fs";
const choice=resolveSpaceConfiguration({property:"School",area:"Classroom",style:"Natural",level:"luxury",purpose:"rent"});
assert.deepEqual(choice,{property:"School",area:"Classroom",group:"education",style:"Natural",level:"luxury",purpose:"rent"});
const target=new URL(spaceStudioHref("tr",choice),"https://example.test");
assert.equal(target.pathname,"/dashboard/real-estate");
assert.deepEqual(Object.fromEntries(target.searchParams),{lang:"tr",property:"School",area:"Classroom",style:"Natural",level:"luxury",purpose:"rent"});
assert.deepEqual(resolveSpaceConfiguration({property:"Factory",area:"Bedroom",style:"???",level:"???",purpose:"???"}),{...resolveSpaceSelection("Factory"),style:"Modern",level:"standard",purpose:"concept"});
for(const locale of catalogLocales){
 const copy=spacePageCopy[locale];
 assert.equal(copy.budgetNames.length,4);
 assert.equal(copy.budgetDetails.length,4);
 assert.equal(copy.qa.length,3);
 assert.ok(copy.loginNote&&copy.gate&&copy.continue);
}
for(const id of [...spaceGroups.map(g=>g.id),...levels.map(l=>l.id)]){
 const data=readFileSync(new URL("../public/space-design/"+id+".webp",import.meta.url));
 assert.ok(data.length>1000 && data.subarray(0,4).toString()==="RIFF" && data.subarray(8,12).toString()==="WEBP",id);
}
console.log("Space Design public selection and 12 optimized concept images passed");


const {spaceStudioPreviewHref}=await import("../src/lib/space-design-public-config.ts");
const {spaceOutputs,spacePackages,spaceDeliverySpec,resolveSpaceDelivery,spaceVideoDurations,spaceCommercialPlanning}=await import("../src/lib/space-design-product.ts");
const {studioText,spaceStudioKeys}=await import("../src/lib/space-studio-copy.ts");
const preview=new URL(spaceStudioPreviewHref("ar",choice),"https://example.test");
assert.equal(preview.pathname,"/ai-space-design/preview");
assert.equal(preview.searchParams.get("area"),"Classroom");
assert.equal(preview.searchParams.get("lang"),"ar");
assert.deepEqual(spaceOutputs.map(output=>spaceDeliverySpec(resolveSpaceDelivery({output,views:6})).count),[1,4,4,6,1,1,1]);
assert.deepEqual(spacePackages.map(p=>p.id),["starter","professional","business"]);
for(const p of spacePackages)assert.ok(p.price===null&&p.credits===null&&!p.checkoutEnabled);
assert.deepEqual(spaceVideoDurations,[5,10,15,30,60]);
for(const lang of catalogLocales)for(const key of spaceStudioKeys)assert.ok(studioText(lang,key));
for(const lang of catalogLocales){
 const video=resolveSpaceDelivery({output:"video",language:lang,duration:60,ratio:"9:16",presenter:"self",narration:"recording",lipSync:true,subtitles:true,resolution:"4K"});
 assert.equal(video.language,lang);
 assert.equal(video.resolution,"HD");
 assert.equal(video.lipSync,true);
 assert.equal(spaceDeliverySpec(video).format,"MP4");
 assert.equal(spaceDeliverySpec(video).dispatchEnabled,false);
}
const invalid=resolveSpaceDelivery({output:"unknown",language:"unknown",duration:7,views:100,lipSync:true,subtitles:true});
assert.equal(invalid.output,"single");assert.equal(invalid.language,"en");assert.equal(invalid.duration,15);assert.equal(invalid.views,2);assert.equal(invalid.lipSync,false);assert.equal(invalid.subtitles,false);
assert.equal(spaceCommercialPlanning.checkoutEnabled,false);
console.log("Space Design independent planning, seven languages, delivery outputs and closed packages passed");

const {spaceExampleIds,spaceExample,spaceExampleText}=await import("../src/lib/space-design-examples.ts");
assert.equal(spaceExampleIds.length,8);
for(const id of spaceExampleIds){
 for(const lang of catalogLocales){
  const example=spaceExample(lang,id);
  assert.ok(example.title&&example.description&&spaceExampleText(lang,"before")&&spaceExampleText(lang,"after"));
  for(const phase of ["before","after"] as const){
   const data=readFileSync(new URL("../public"+example[phase],import.meta.url));
   assert.ok(data.length>1000&&data.subarray(0,4).toString()==="RIFF"&&data.subarray(8,12).toString()==="WEBP",example[phase]);
  }
 }
}
console.log("Space Design matched concept pairs, descriptive seven-language text and image paths passed");

const {roomExampleIds,roomExample,findRoomExample,roomExampleText}=await import("../src/lib/space-design-room-examples.ts");
assert.equal(roomExampleIds.length,8);
for(const lang of catalogLocales){
 for(const id of roomExampleIds){
  const example=roomExample(lang,id);
  assert.ok(example.title&&example.description&&roomExampleText(lang,"unfurnished"));
  assert.ok(isSpaceSelection(example.property,example.area,"Modern"));
  assert.equal(findRoomExample(lang,example.property,example.area)?.id,id);
  assert.equal(findRoomExample(lang,"Factory",example.area),undefined);
  const url=new URL(spaceStudioPreviewHref(lang,resolveSpaceConfiguration({property:example.property,area:example.area})),"https://example.test");
  assert.equal(url.searchParams.get("area"),example.area);
  for(const phase of ["before","after"] as const){
   const data=readFileSync(new URL("../public"+example[phase],import.meta.url));
   assert.ok(data.length>1000&&data.subarray(0,4).toString()==="RIFF"&&data.subarray(8,12).toString()==="WEBP",example[phase]);
  }
 }
}
assert.equal(findRoomExample("tr","Apartment","Nursery"),undefined);
assert.match(spaceDesignPrompt("Apartment","Kitchen","Modern",levels[0].brief),/fixed cabinetry/);
assert.match(spaceDesignPrompt("Apartment","En-suite bathroom","Modern",levels[0].brief),/fixed plumbing/);
assert.match(spaceDesignPrompt("House","Veranda","Modern",levels[0].brief),/roof, columns/);
assert.match(spaceDesignPrompt("Villa","Children's bedroom","Modern",levels[0].brief),/age-appropriate/);
console.log("Space Design eight room-specific pairs, localized preselection and fixture-preserving prompts passed");

const {spaceCreditDrafts,spaceCreditPackPolicy,resolveSpaceCreditPack,spaceCreditPreviewHref,spaceContactHref,illustrativeImageCount,spaceSubscriptionQuote,resolveSpaceBillingPeriod,spaceMoney,SPACE_ANNUAL_DISCOUNT}=await import("../src/lib/space-design-credit-packs.ts");
const {spaceBatchDelivery,validateSpaceSource,SPACE_SOURCE_LIMIT}=await import("../src/lib/space-design-photo-plan.ts");
const {spaceCreditText}=await import("../src/lib/space-design-credit-copy.ts");
const {spaceFlowText}=await import("../src/lib/space-design-flow-copy.ts");
assert.equal(SPACE_SOURCE_LIMIT,6);
assert.deepEqual(spaceCreditDrafts.map(p=>[p.usd,p.credits]),[[19,1500],[49,4500],[99,10000]]);
assert.equal(SPACE_ANNUAL_DISCOUNT,25);
assert.equal(spaceCreditPackPolicy.billingMode,"subscription");
assert.equal(spaceCreditPackPolicy.monthlyAutoRenew,true);
assert.equal(spaceCreditPackPolicy.annualAutoRenew,false);
assert.equal(spaceCreditPackPolicy.annualCreditGrant,"monthly");
assert.equal(resolveSpaceBillingPeriod("invalid"),"monthly");
assert.deepEqual(spaceCreditDrafts.map(p=>spaceSubscriptionQuote(p.id,"annual").totalCents),[17100,44100,89100]);
assert.deepEqual(spaceCreditDrafts.map(p=>spaceSubscriptionQuote(p.id,"annual").monthlyEquivalentCents),[1425,3675,7425]);
assert.deepEqual(spaceCreditDrafts.map(p=>spaceSubscriptionQuote(p.id,"annual").termCredits),[18000,54000,120000]);
for(const p of spaceCreditDrafts){
 const monthly=spaceSubscriptionQuote(p.id,"monthly"),annual=spaceSubscriptionQuote(p.id,"annual");
 assert.equal(monthly.totalCents,p.usd*100);assert.equal(monthly.termCredits,p.credits);assert.equal(monthly.autoRenew,true);assert.equal(annual.autoRenew,false);
 assert.equal(annual.totalCents,monthly.totalCents*9);assert.equal(annual.savingsCents,monthly.totalCents*3);assert.equal(annual.monthlyCredits,monthly.monthlyCredits);
 assert.equal(annual.checkoutEnabled,false);assert.equal(monthly.checkoutEnabled,false);
}
assert.equal(spaceCreditPackPolicy.checkoutEnabled,false);
assert.equal(spaceCreditPackPolicy.wallet,"space-design");
assert.equal(spaceCreditPackPolicy.provider,"whop");
assert.equal(resolveSpaceCreditPack("unknown").id,"starter");
assert.deepEqual(spaceCreditDrafts.map(p=>illustrativeImageCount(p.id)),[15,45,100]);
assert.equal(illustrativeImageCount("starter",0),null);
for(const lang of catalogLocales){
 assert.match(spaceContactHref(lang),/^\/ai-space-design\/contact\?lang=/);
 assert.ok(spaceCreditPreviewHref(lang,"professional").includes("pack=professional"));
 const annualLink=new URL(spaceCreditPreviewHref(lang,"professional","annual"),"https://example.test");
 assert.equal(annualLink.searchParams.get("lang"),lang);assert.equal(annualLink.searchParams.get("billing"),"annual");
 for(const key of ["monthly","annual","discount","billedMonthly","billedAnnual","monthlyCredits","annualGrant","termCredits","creditTerms","language"] as const)assert.ok(spaceCreditText(lang,key));
 assert.ok(spaceMoney(lang,1425));assert.ok(spaceFlowText(lang,"noSources"));
 assert.ok(spaceCreditText(lang,"previewNote")&&spaceCreditText(lang,"notTariff")&&spaceFlowText(lang,"originalGuard"));
}
assert.ok(validateSpaceSource({type:"image/jpeg",size:100},1800,1200));
assert.equal(validateSpaceSource({type:"image/svg+xml",size:100},1800,1200),false);
assert.equal(validateSpaceSource({type:"image/jpeg",size:100},8000,1000),false);
assert.equal(validateSpaceSource({type:"image/jpeg",size:100},5000,5000),false);
assert.equal(validateSpaceSource({type:"image/jpeg",size:100},1500,1000,47_000_000),false);
const roomA=resolveSpaceConfiguration({property:"Apartment",area:"Kitchen",style:"Modern",level:"economy"});
const roomB=resolveSpaceConfiguration({property:"Apartment",area:"Dressing room",style:"Natural",level:"luxury"});
const photo=(id:string,configuration:ReturnType<typeof resolveSpaceConfiguration>):SpacePhotoPlan=>({id,name:id+".jpg",width:1800,height:1200,configuration});
const photos=[photo("A",roomA),photo("B",roomB),photo("C",roomA)];
assert.equal(spaceBatchDelivery(resolveSpaceDelivery({output:"single"}),photos).count,3);
assert.equal(spaceBatchDelivery(resolveSpaceDelivery({output:"alternatives"}),photos).count,12);
assert.equal(spaceBatchDelivery(resolveSpaceDelivery({output:"comparison"}),photos).count,3);
assert.equal(spaceBatchDelivery(resolveSpaceDelivery({output:"presentation"}),photos).count,1);
assert.equal(spaceBatchDelivery(resolveSpaceDelivery({output:"video"}),photos).count,1);
assert.equal(spaceBatchDelivery(resolveSpaceDelivery({output:"views",views:3}),photos).valid,false);
assert.equal(spaceBatchDelivery(resolveSpaceDelivery({output:"views",views:2}),[photos[0],photos[2]]).valid,true);
assert.equal(spaceBatchDelivery(resolveSpaceDelivery({output:"views",views:2}),[photos[0]]).valid,false);
assert.match(spaceDesignPrompt("Apartment","Kitchen","Modern",levels[0].brief),/Never crop, outpaint, rotate, mirror, zoom, shift/);
assert.match(spaceDesignPrompt("Apartment","Kitchen","Modern",levels[0].brief),/Do not replace the source photograph/);
console.log("Space Design multi-photo plan, strict origin, package proposal and purchase gate checks passed");

const {spaceHeaderText,spaceNavigationLabel}=await import("../src/lib/space-design-header-copy.ts");
for(const lang of [...catalogLocales,"nl","it","el","ro","az"] as const){
 for(const key of ["create","tools","pricing","assistant","dashboard","space","signIn","account","signOut","menu","openMenu","closeMenu","close","spaceCredits"] as const)assert.ok(spaceHeaderText(lang,key),lang+" "+key);
}
const headerSource=readFileSync(new URL("../src/components/Header.tsx",import.meta.url),"utf8"),mobileSource=readFileSync(new URL("../src/components/MobileSiteHeader.tsx",import.meta.url),"utf8"),landingSource=readFileSync(new URL("../src/components/StagingPublic.tsx",import.meta.url),"utf8");
assert.match(headerSource,/<div className="nav-session-bar"[^>]*>\s*\{categoryMode \? <SpaceLandingLanguage/);
assert.match(mobileSource,/<div className=\{styles.actions\}>\{categoryLocale&&<SpaceLandingLanguage/);
for(const lang of ["nl","it","el","ro","az"] as const){assert.notEqual(spaceHeaderText(lang,"signIn"),spaceHeaderText("en","signIn"));assert.notEqual(spaceNavigationLabel(lang,"Video Editor"),spaceNavigationLabel("en","Video Editor"));}
assert.doesNotMatch(landingSource,/<SpaceLandingLanguage/);
assert.match(spaceDesignPrompt("Apartment","Living room","Modern",levels[0].brief),/existing curtains, blinds and their mounting hardware/);
console.log("Space Design header-only language placement, twelve-language header copy and existing curtain retention passed");

const {spacePilotEvidence,pilotEvidenceHeaders,parsePilotEvidence}=await import("../src/lib/space-design-pilot-evidence.ts");
assert.deepEqual(parsePilotEvidence(new Headers(pilotEvidenceHeaders(spacePilotEvidence(25000,1050,true)))),{generationMicroUsd:25000,reviewMicroUsd:1050,totalMicroUsd:26050,geometry:"approved",verified:false});
assert.equal(spacePilotEvidence(25000,null,false).totalMicroUsd,null);
assert.equal(spacePilotEvidence(-1,1050,false).generationMicroUsd,null);
assert.equal(parsePilotEvidence(new Headers()),null);
assert.equal(spacePilotEvidence(1,1,false).geometry,"rejected");
console.log("Owner test cost estimate completeness, unknown amounts and failed geometry states passed");

const {minimumDraftSpaceCreditValue,previewPackageBoundSpaceTariff}=await import("../src/lib/space-design-tariff-preview.ts");
assert.deepEqual(minimumDraftSpaceCreditValue(),{pack:"business",period:"annual",grossMicroUsdPerCredit:7425});
const packageBound=previewPackageBoundSpaceTariff({providerMicroUsd:350000,computeMicroUsd:0,storageMicroUsd:0,reviewMicroUsd:0,retryMicroUsd:0},{revenueHaircutBps:1000,targetMarginBps:2500});
assert.equal(packageBound?.credits,70);assert.equal(packageBound?.providerOnlyLowerBound,true);assert.equal(packageBound?.enabled,false);assert.equal(packageBound?.verified,false);
const packageWithCosts=previewPackageBoundSpaceTariff({providerMicroUsd:350000,computeMicroUsd:10000,storageMicroUsd:10000,reviewMicroUsd:10000,retryMicroUsd:10000},{revenueHaircutBps:1000,targetMarginBps:2500});
assert.equal(packageWithCosts?.credits,78);assert.equal(packageWithCosts?.providerOnlyLowerBound,false);assert.equal(packageWithCosts?.enabled,false);
assert.match(spaceDesignPrompt("Apartment","Living room","Modern",levels[0].brief),/gray padding.*outside the source photo/);
const ownerRoute=readFileSync(new URL("../src/app/api/studio/real-estate/route.ts",import.meta.url),"utf8"),productionGenerator=readFileSync(new URL("../src/lib/space-design-generate.server.ts",import.meta.url),"utf8");
for(const route of [ownerRoute,productionGenerator]){assert.match(route,/await prepareSpaceEditFrame\(/);assert.match(route,/await extractSpaceEditFrame\(/);assert.match(route,/await reviewSpaceImages\(/)}
console.log("Space Design derived package credit floor and shared pilot/worker geometry pipeline passed");

const {spaceVideoDimensions,spaceVideoContain,spaceVideoTimeline,spaceVideoProgress,spaceVoiceFits,isSpaceVoiceFile}=await import("../src/lib/space-design-video-plan.ts");
const {videoText}=await import("../src/lib/space-design-video-copy.ts");
assert.deepEqual(spaceVideoDimensions("16:9"),{width:1920,height:1080});
assert.deepEqual(spaceVideoDimensions("9:16"),{width:1080,height:1920});
assert.deepEqual(spaceVideoDimensions("1:1"),{width:1080,height:1080});
assert.deepEqual(spaceVideoContain(1024,1024,1920,1080),{x:420,y:0,width:1080,height:1080});
assert.deepEqual(spaceVideoTimeline(5),{duration:5,transition:3,offset:1});
assert.equal(spaceVideoProgress(2.5,5),.5);
assert.equal(spaceVoiceFits(4.9,5),true);assert.equal(spaceVoiceFits(5.2,5),false);
assert.ok(isSpaceVoiceFile({name:"voice.webm",type:"audio/webm;codecs=opus",size:5000}));
assert.ok(!isSpaceVoiceFile({name:"voice.html",type:"text/html",size:5000}));
for(const lang of catalogLocales)for(const key of ["preview","record","stop","recording","voiceLong","voiceLocal","localNote","play","pause","restart"] as const)assert.ok(videoText(lang,key));
const configuratorSource=readFileSync(new URL("../src/components/SpaceDeliveryConfigurator.tsx",import.meta.url),"utf8");
assert.match(configuratorSource,/<SpaceVoiceInput/);assert.match(configuratorSource,/<SpaceVideoPreview/);assert.match(configuratorSource,/voiceValid/);
const localVoiceSource=readFileSync(new URL("../src/components/SpaceVoiceInput.tsx",import.meta.url),"utf8");
assert.match(localVoiceSource,/getUserMedia/);assert.match(localVoiceSource,/getTracks\(\).*stop/);assert.doesNotMatch(localVoiceSource,/fetch\(/);
console.log("Space Design local video ratios, narration duration, microphone cleanup and seven-language copy passed");


const {spaceVideoScenes,spaceVideoSceneAt,spaceVideoMinimumDuration}=await import("../src/lib/space-design-video-plan.ts");
for(const count of [1,2,3,4,5,6]){
 const min=spaceVideoMinimumDuration(count)!;
 for(const duration of [5,10,15,30,60] as const){
  if(duration<min){assert.throws(()=>spaceVideoScenes(duration,count),/invalid_scene_duration/);continue}
  const scenes=spaceVideoScenes(duration,count);
  assert.equal(scenes.length,count);assert.equal(scenes.reduce((n,x)=>n+x.frames,0),duration*30);
  assert.equal(scenes[0].start,0);assert.equal(scenes.at(-1)?.end,duration);
  for(const scene of scenes){assert.ok(scene.frames>=60);assert.equal(spaceVideoSceneAt(scene.start,duration,count).index,scene.index);}
  assert.equal(spaceVideoSceneAt(duration,duration,count).index,count-1);
 }
}
for(const lang of catalogLocales)for(const key of ["scenes","sceneReady","sceneMissing","sceneMinimum","scenesIncomplete","moveUp","moveDown","sampleTour","roomSaved"] as const)assert.ok(videoText(lang,key));
assert.match(configuratorSource,/moveScene/);assert.match(configuratorSource,/videoScenes:video&&!sample/);
const workspaceSource=readFileSync(new URL("../src/components/SpaceDesignWorkspace.tsx",import.meta.url),"utf8");
assert.match(workspaceSource,/setRoomEdits\(old=>\(\{\.\.\.old,\[sourceId\]/);assert.match(workspaceSource,/setDesigns\(saved\?\.designs/);
console.log("Space Design multi-room timeline, separate saved edits, ordered delivery plan and seven-language scene copy passed");

const {spacePresenterRect,spacePresenterEnd,spacePresenterFileKind,spacePresenterMediaValid,spacePresenterPositions,spacePresenterSizes,defaultSpacePresenterLayout}=await import("../src/lib/space-design-presenter.ts");
const {presenterText}=await import("../src/lib/space-design-presenter-copy.ts");
for(const ratio of ["16:9","9:16","1:1"] as const){
 const {width,height}=spaceVideoDimensions(ratio);
 for(const position of spacePresenterPositions)for(const size of spacePresenterSizes){
  const r=spacePresenterRect(720,1280,width,height,{position,size,useVideoAudio:false});
  assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height);
  assert.ok(Math.abs(r.width/r.height-720/1280)<.02);
  assert.ok(r.width%2===0&&r.height%2===0);
 }
}
assert.equal(spacePresenterEnd("image",null,10),10);assert.equal(spacePresenterEnd("video",3,10),3);assert.equal(spacePresenterEnd("video",20,10),10);
assert.equal(spacePresenterFileKind({size:1000,type:"video/mp4"}),"video");assert.equal(spacePresenterFileKind({size:1000,type:"text/html"}),null);assert.equal(spacePresenterFileKind({size:101*1024*1024,type:"video/mp4"}),null);
assert.ok(spacePresenterMediaValid("video",1080,1920,20));assert.ok(!spacePresenterMediaValid("video",1080,1920,121));assert.ok(!spacePresenterMediaValid("image",10000,10000,null));
for(const lang of catalogLocales)for(const key of ["title","upload","hint","position","size","videoAudio","imageHint","clipHint","localOnly","ready","missing","playbackError"] as const)assert.ok(presenterText(lang,key));
assert.match(configuratorSource,/<SpacePresenterInput/);assert.match(configuratorSource,/presenterPlacement/);assert.match(configuratorSource,/presenterRequested/);
const presenterInputSource=readFileSync(new URL("../src/components/SpacePresenterInput.tsx",import.meta.url),"utf8");
assert.match(presenterInputSource,/createObjectURL/);assert.match(presenterInputSource,/revokeObjectURL/);assert.doesNotMatch(presenterInputSource,/fetch\(/);
console.log("Space Design localized presenter placement, input limits, private media and duration contract passed");

const {buildSpaceSpeechPlan,suggestSpaceSpeech,buildSpaceCaptionCues,validateSpaceCaptionCues,encodeSpaceCaptions,matchesSpaceLocalVoice,spaceSpeechLocales,spaceCaptionAt}=await import("../src/lib/space-design-narration.ts");
const {narrationText}=await import("../src/lib/space-design-narration-copy.ts");
for(const lang of catalogLocales){
 const plan=buildSpaceSpeechPlan(lang,15,[1,2,3].map(i=>({id:String(i),label:String(i),text:suggestSpaceSpeech(lang,"",5)})));
 assert.ok(plan.valid,lang);assert.equal(plan.segments.length,3);assert.equal(plan.segments[2].start,10);
 assert.ok(encodeSpaceCaptions(plan.cues,15,"srt").startsWith("1\n00:00:00,000 --> "));
 assert.ok(encodeSpaceCaptions(plan.cues,15,"vtt").startsWith("WEBVTT\n\n"));
 assert.ok(matchesSpaceLocalVoice({lang:spaceSpeechLocales[lang],localService:true},lang));
 assert.ok(!matchesSpaceLocalVoice({lang:spaceSpeechLocales[lang],localService:false},lang));
 const actual=buildSpaceCaptionCues(plan.segments,lang,[1,2,3]);assert.equal(actual.at(-1)?.end,13);
 assert.ok(spaceCaptionAt(actual,5.5));assert.equal(spaceCaptionAt(actual,4),"");
 assert.ok(narrationText(lang,"aiVoice"));assert.ok(narrationText(lang,"noVoice"));
 assert.throws(()=>validateSpaceCaptionCues([{sceneId:"1",start:9,end:16,text:"test"}],15),/invalid_caption_cues/);
}
const tooLong=buildSpaceSpeechPlan("en",5,[{id:"1",label:"1",text:"word ".repeat(48)}]);assert.equal(tooLong.valid,false);
const sixPlan=buildSpaceSpeechPlan("tr",30,Array.from({length:6},(_,i)=>({id:String(i),label:"Salon",text:"Salon."})));assert.ok(sixPlan.valid);assert.equal(sixPlan.segments.length,6);
console.log("Space Design seven-language narration, duration guards, actual scene-aligned captions and local-only voices passed");
