const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {centralVideoQuote}=load("src/lib/studio-agent/central-video-policy.ts");
const owner="11111111-1111-4111-8111-111111111111",input={modelId:"runway-gen4.5",packId:"controlled_1080p_video_test",prompt:"A synthetic scene",duration:8,aspect:"16:9"};
const a=centralVideoQuote(input,owner,599,{RUNWAY_API_KEY:"fixture"});
assert.equal(a.packageCredits,600);assert.equal(a.creditCheck.status,402);assert.equal(a.creditCheck.shortfall,1);assert.equal(a.providerConfigured,true);assert.equal(a.dispatchEnabled,false);assert.equal(a.providerCostMicroUSD,960000);assert.equal(a.nativeResolution,'720p');assert.equal(a.commercialTariffApproved,false);assert.equal(a.fallbackAllowed,false);
const b=centralVideoQuote(input,owner,600,{});assert.equal(b.creditCheck.ok,true);assert.equal(b.providerConfigured,false);assert.equal(a.planHash,b.planHash);
assert.notEqual(centralVideoQuote({...input,duration:9},owner,600,{}).planHash,a.planHash);
assert.notEqual(centralVideoQuote({...input,modelId:"magi-2"},owner,600,{}).planHash,a.planHash);
assert.throws(()=>centralVideoQuote({...input,credits:1},owner,600,{}));assert.throws(()=>centralVideoQuote({...input,modelId:"unknown"},owner,600,{}));assert.throws(()=>centralVideoQuote({...input,duration:99},owner,600,{}));
const magi=centralVideoQuote({...input,modelId:"magi-2",duration:4},owner,600,{POYO_API_KEY:"fixture"});
assert.equal(magi.provider,"poyo");assert.equal(magi.providerConfigured,true);assert.equal(magi.providerCostMicroUSD,320000);assert.equal(magi.dispatchEnabled,false);
assert.equal(centralVideoQuote({...input,modelId:"magi-2",duration:30},owner,600,{}).providerCostMicroUSD,2400000);
assert.equal(centralVideoQuote({...input,modelId:"magi-2"},owner,600,{}).providerConfigured,false);
console.log("PASS central video quote: explicit model, server tariff, owner-bound hash, insufficient credit, no provider dispatch or fallback");

assert.throws(()=>centralVideoQuote({...input,duration:11},owner,600,{}));assert.throws(()=>centralVideoQuote({...input,aspect:"1:1"},owner,600,{}));assert.throws(()=>centralVideoQuote({...input,modelId:"wan-2.2"},owner,600,{}));assert.throws(()=>centralVideoQuote({...input,modelId:"hailuo-2.3"},owner,600,{}));assert.throws(()=>centralVideoQuote({...input,modelId:"magi-2",duration:2},owner,600,{}));assert.equal(centralVideoQuote({...input,duration:2},owner,600,{}).providerCostMicroUSD,240000);console.log("PASS model-specific resolution, duration, ratio and reviewed list-price boundaries; no commercial dispatch");
