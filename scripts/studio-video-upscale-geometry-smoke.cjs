const assert=require("node:assert/strict"),{load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {upscaleGeometryEligible}=load("src/lib/studio-video-edit-provider-plan.ts");
const {quoteVerifiedVideoEdit}=load("src/lib/studio-video-edit-quote.ts");
const owner="11111111-1111-4111-8111-111111111111",projectId="22222222-2222-4222-8222-222222222222",assetId="33333333-3333-4333-8333-333333333333";
const proof={owner,projectId,assetId,sha256:"a".repeat(64),kind:"video",mime:"video/mp4",durationMs:4240,width:1920,height:1080,bytes:10000,verification:"worker_verified",proofVersion:1};
function quote(operation,target,width,height){return quoteVerifiedVideoEdit({projectId,assetId,operation,target},{...proof,width,height},owner,1000,{version:"fixture",operation,model:"fal-ai/bytedance-upscaler/upscale/video",target,microUsdPerSecond:7200,creditsPerSecond:10,minBillableSeconds:1,maxSeconds:5,enabled:true});}
for(const [w,h,t,ok] of [[1280,720,"1080p",true],[720,1280,"1080p",true],[1920,1080,"1080p",false],[1920,1080,"2k",true],[2560,1440,"1080p",false],[2560,1440,"2k",false],[1920,1080,"4k",true],[3840,2160,"4k",false],[0,1080,"2k",false],[null,720,"1080p",false]])assert.equal(upscaleGeometryEligible(w,h,t),ok);
assert.equal(quote("upscale","1080p",1920,1080).reason,"upscale_requires_higher_resolution");
assert.equal(quote("upscale","1080p",1920,1080).quoteAvailable,false);
assert.equal(quote("upscale","1080p",1280,720).quoteAvailable,true);
assert.equal(quote("upscale","2k",1920,1080).quoteAvailable,true);
assert.equal(quote("upscale","4k",1920,1080).quoteAvailable,true);
assert.equal(quote("enhance","1080p",1280,720).reason,"enhance_provider_validation_required");
assert.equal(quote("enhance","1080p",1280,720).quoteAvailable,false);
console.log("PASS geometry gate: equal/lower resolution blocked, validated upscale choices, Enhance disabled, no API requests");
