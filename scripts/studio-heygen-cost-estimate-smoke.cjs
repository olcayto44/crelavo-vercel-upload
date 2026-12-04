const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {estimateHeyGenCost}=load("src/lib/studio-agent/heygen-cost-estimate.ts");
const av=(engine,avatarType,durationSeconds=5)=>estimateHeyGenCost({operation:"avatar_video",engine,avatarType,durationSeconds});
assert.equal(av("avatar_iv","photo_avatar").estimatedMicroUSD,192500);
assert.equal(av("avatar_iv","studio_avatar").estimatedMicroUSD,402500);
assert.equal(av("avatar_v","digital_twin").estimatedMicroUSD,600000);
assert.equal(av("avatar_iii","digital_twin").routeAvailable,false);
assert.throws(()=>av("avatar_v","photo_avatar"));assert.throws(()=>av("avatar_iv","photo_avatar",0));assert.throws(()=>av("avatar_iv","photo_avatar",61));
for(const [operation,mode,expected] of [["audio_lipsync","speed",70000],["audio_lipsync","precision",145000],["video_translate","speed",67500],["video_translate","precision",125000],["video_translate","audio_only",47500]]){
 const x=estimateHeyGenCost({operation,mode,durationSeconds:5});assert.equal(x.estimatedMicroUSD,expected);assert.equal(x.dispatchEnabled,false);assert.equal(x.actualCostVerified,false);assert.equal(x.customerChargeAuthorized,false);assert.equal(x.providerCapVerified,false);
}
console.log("PASS HeyGen published rate estimates: engine/type separation, distinct lipsync vs translation, no implied spending authority");
