const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {planSmartVerticalFraming}=load("src/lib/studio-clipping-smart-framing.ts");
const p={sourceSha256:"a".repeat(64),width:1920,height:1080,durationMs:1000,samples:[{atMs:0,left:300,top:200,right:600,bottom:800},{atMs:500,left:500,top:200,right:800,bottom:800},{atMs:1000,left:700,top:200,right:1000,bottom:800}]};
const r=planSmartVerticalFraming(p);assert.equal(r.mode,"tracked_crop");assert.equal(r.width/r.height,9/16);assert.equal(r.executionReady,false);
assert(r.points.every((v,i)=>v.x<=p.samples[i].left&&v.x+r.width>=p.samples[i].right&&v.y<=p.samples[i].top&&v.y+r.height>=p.samples[i].bottom));
assert.equal(planSmartVerticalFraming({...p,samples:[p.samples[0],p.samples[2]]}).mode,"blur_preserve");
assert.equal(planSmartVerticalFraming({...p,samples:p.samples.map(s=>({...s,left:10,right:1800}))}).mode,"blur_preserve");
assert.throws(()=>planSmartVerticalFraming({...p,samples:[{...p.samples[0],right:2000},p.samples[1],p.samples[2]]}));
console.log("PASS subject-box smart framing: 9:16, bounds, coverage, motion and full-frame fallback");
