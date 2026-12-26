import assert from "node:assert/strict";
import {spaceGroups,spaceStyles,isSpaceSelection,getSpaceAreas,getSpaceGroup,resolveSpaceSelection} from "../src/lib/space-design-options.ts";
import {calculateSpaceTariff} from "../src/lib/space-design-pricing.ts";
import {catalogLocales,hasSpaceCatalogLabel,spaceCatalogLabel} from "../src/lib/space-design-catalog-labels.ts";
import {spaceDesignPrompt} from "../src/lib/space-design-prompt.ts";
import {levels} from "../src/lib/staging-levels.ts";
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
assert.equal(combinations,230);
assert.equal(isSpaceSelection("Supermarket","Fitting room","Modern"),false);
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

import {publicProviderRates,estimateImageUsage,estimateReviewUsage,estimateMagiListPrice} from "../src/lib/provider-public-rates.ts";
import {previewSpaceTariff} from "../src/lib/space-design-tariff-preview.ts";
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


import {resolveSpaceConfiguration,spaceStudioHref} from "../src/lib/space-design-public-config.ts";
import {spacePageCopy} from "../src/lib/space-design-page-copy.ts";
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
