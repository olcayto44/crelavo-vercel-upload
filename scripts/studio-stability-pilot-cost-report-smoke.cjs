"use strict";
const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {summarizeStabilityPilot}=load("src/lib/studio-stability-pilot-cost-report.ts");
const a={operation:"core",state:"artifact_verified",expected_provider_credits:3,evidence:{receipt:{provider:"stability",model:"core",providerRequestId:"fixture-id-001",sha256:"a".repeat(64),width:1024,height:1024},privateReadback:true,signedReadback:true,actualCostVerified:false,customerCreditsChanged:false,observedAccountCreditDelta:8}};
const good=summarizeStabilityPilot([a]);assert.equal(good.estimatedTotalMicroUSD,150000);assert.equal(good.actualTotalMicroUSD,null);assert.equal(good.rows[0].balanceSample,8);assert.equal(good.rows[0].actualMicroUSD,null);assert.equal(good.rows[0].technicalState,"artifact_verified");assert.equal(good.rows[1].technicalState,"not_started");assert.equal(good.settlementEnabled,false);assert.equal(good.dispatchEnabled,false);
assert.equal(summarizeStabilityPilot([a,a]),null);
for(const evidence of [{...a.evidence,actualCostVerified:true},{...a.evidence,privateReadback:false},{...a.evidence,receipt:{...a.evidence.receipt,model:"wrong"}}])assert.equal(summarizeStabilityPilot([{...a,evidence}]).rows[0].technicalState,"review_required");
assert.equal(summarizeStabilityPilot([a,{...a,operation:"upscale",expected_provider_credits:2,evidence:{...a.evidence,receipt:{...a.evidence.receipt,model:"upscale/fast"}}}]),null);
console.log("PASS Stability pilot review: fixed operation estimates, unique request binding, missing invoice remains unknown, no dispatch or settlement");
