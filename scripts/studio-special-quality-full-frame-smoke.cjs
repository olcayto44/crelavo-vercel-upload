const assert=require("node:assert/strict"),fs=require("node:fs");
(async()=>{
 const {evaluateFullFrame}=await import("./studio-special-quality-full-frame.mjs");
 const good={ssim:.99,mae:2,largeChange:.01,sourceDetail:4,detailRatio:1.08,edgeError:1,colorMae:2,colorLargeChange:.01};
 const audio={pass:true,correlation:.99,energyRatio:1,lagSamples:0};
 const run=(frames,changes={})=>evaluateFullFrame({frames,timingPassed:true,geometryPassed:true,hasAudio:true,audio,...changes});
 const frames=Array.from({length:60},()=>({...good}));assert.equal(run(frames).decision,"eligible");
 assert.equal(run(frames.map(f=>({...f,detailRatio:1}))).decision,"manual_review");
 const bad=frames.map(f=>({...f}));bad[31].ssim=.6;assert.equal(run(bad).decision,"manual_review");
 assert.equal(run(frames,{timingPassed:false}).decision,"manual_review");
 assert.equal(run(frames,{audio:{pass:false}}).decision,"manual_review");
 assert.equal(run(Array(153).fill(good)).decision,"manual_review");
 assert.equal(run(frames,{geometryPassed:false}).decision,"manual_review");
 assert.equal(run(frames,{hasAudio:false,audio:null}).decision,"eligible");
 const w=fs.readFileSync("scripts/studio-special-customer-worker.mjs","utf8"),m=fs.readFileSync("docs/sql/enhance-full-frame-machine-review.sql","utf8");
 assert(w.includes('CRELAVO_ENHANCE_FULL_FRAME_AUTO_APPROVAL==="1"')&&w.includes('special_full_frame_quality_v2:'));
 assert(m.includes("providerAcceptanceVerified")&&m.includes("machine_policy_closed")&&m.includes("operation='enhance'")&&m.includes("'kind','machine'"));
 console.log("PASS full-frame eligibility, single damaged frame, no gain, timing/audio/scope, closed machine approval guard");
})().catch(e=>{console.error(e);process.exitCode=1});
