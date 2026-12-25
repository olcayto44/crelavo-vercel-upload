import assert from "node:assert/strict";
import {spaceGroups,spaceStyles,isSpaceSelection} from "../src/lib/space-design-options.ts";
import {calculateSpaceTariff} from "../src/lib/space-design-pricing.ts";
import {levels} from "../src/lib/staging-levels.ts";
const types=spaceGroups.flatMap(g=>Array.from(g.types));
assert.equal(new Set(types).size,types.length);
assert.equal(spaceGroups.length,7);
assert.equal(spaceStyles.length,9);
assert.deepEqual(levels.map(l=>l.id),["economy","standard","luxury","ultra"]);
for(const group of spaceGroups)for(const property of group.types)for(const area of group.areas)for(const style of spaceStyles)assert.equal(isSpaceSelection(property,area,style),true);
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
