import assert from "node:assert/strict";
import {visualEvidence,visualPrompt,subtitleEvidence} from "./studio-independent-review-contract.mjs";
const bg=Array.from({length:5},(_,i)=>({index:i+1,subjectPreserved:true,backgroundRemoved:true,noVisibleArtifacts:true}));
const obj=Array.from({length:5},(_,i)=>({index:i+1,targetRemoved:true,outsideMaskPreserved:true,plausibleFill:true}));
for(const [op,rows,field] of [["background",bg,"backgroundRemoved"],["object",obj,"targetRemoved"]]){
 assert.equal(visualEvidence(op,JSON.stringify({frames:rows}),5).decision,"candidate");
 const altered=structuredClone(rows);altered[2][field]=false;
 assert.equal(visualEvidence(op,JSON.stringify({frames:altered}),5).decision,"manual_review");
 assert.equal(visualEvidence(op,JSON.stringify({frames:rows.slice(0,4)}),5).decision,"manual_review");
 assert.equal(visualEvidence(op,JSON.stringify({frames:rows.map(r=>({...r,extra:true}))}),5).decision,"manual_review");
 assert.equal(visualEvidence(op,"not JSON",5).decision,"manual_review");
 assert.match(visualPrompt(op,5),/all 5 rows/);
}
assert.equal(subtitleEvidence([{text:"Today we test captions."}],"Today we test captions").decision,"candidate");
assert.equal(subtitleEvidence([{text:"Today we test captions."}],"Today we reject captions").decision,"manual_review");
assert.equal(subtitleEvidence([{text:"Pay 15 dollars now"}],"Pay 50 dollars now").decision,"manual_review");
assert.equal(subtitleEvidence([{text:"I am here"}],"").decision,"manual_review");
console.log("Independent review contract: positive, wrong mask, missing rows, invalid JSON, wrong words, wrong amounts and empty transcript checks passed");

// The production image is intentionally allowlisted; verify both reviewer imports ship.
const {readFileSync}=await import("node:fs");
const docker=readFileSync(new URL("../Dockerfile.upscale-worker",import.meta.url),"utf8");
assert.match(docker,/^COPY[^\n]*scripts\/studio-independent-review-pilot\.mjs[^\n]*scripts\/studio-independent-review-contract\.mjs[^\n]*\.\/scripts\//m);

const pilot=readFileSync(new URL("../scripts/studio-independent-review-pilot.mjs",import.meta.url),"utf8");
assert.ok(pilot.includes('audio:"fal-ai/cohere-transcribe"'));
assert.ok(!pilot.includes('audio:"fal-ai/speech-to-text"'));
assert.ok(pilot.includes('gate="special_independent_review_cohere_pilot_v1"'));
assert.ok(pilot.includes('if(!config.data)return;'));
assert.ok(pilot.includes('retired.httpStatus!==410'));
assert.ok(pilot.includes('typeof out.text!=="string"'));

const bridge=readFileSync(new URL("../src/app/api/internal/independent-review-pilot/route.ts",import.meta.url),"utf8");
assert.ok(bridge.includes('const model = "gpt-transcribe"'));
assert.ok(bridge.includes('timingSafeEqual'));
assert.ok(bridge.includes('key:k+":dispatch"'));
assert.ok(bridge.includes('hash(wav)!==audioSha'));
assert.ok(bridge.includes('semanticApproval:false'));
assert.ok(bridge.includes('actualMicroUSD:null'));
assert.ok(pilot.includes('const token=randomBytes(32).toString("hex")'));
assert.ok(pilot.includes('tokenHash:sha(token)'));
assert.ok(pilot.includes('if(prior.data)return;'));

const {speechWindow,timingEvidence,montage}=await import("./studio-independent-media-evidence.mjs");
const pcm=Buffer.alloc(16000*2*3);for(let i=3200;i<22400;i++)pcm.writeInt16LE(Math.round(12000*Math.sin(i/5)),i*2);
const w=speechWindow(pcm);assert.equal(w.start,.2);assert.equal(w.end,1.4);
assert.equal(timingEvidence([{start:.2,end:1.4,text:"test speech"}],w,3).decision,"candidate");
assert.equal(timingEvidence([{start:2.5,end:3,text:"test speech"}],w,3).decision,"manual_review");
assert.equal(timingEvidence([{start:.2,end:1.4}],null,3).decision,"manual_review");
assert.equal(speechWindow(Buffer.alloc(96000)),null);
const frames=Array.from({length:3},(_,y)=>Array.from({length:3},(_,x)=>Buffer.alloc(320*180*3,y*3+x)));
const grid=montage(frames);assert.equal(grid.length,960*540*3);assert.equal(grid[(180*960+640)*3],5);assert.throws(()=>montage([]));
const mediaPilot=readFileSync(new URL("./studio-independent-media-pilot.mjs",import.meta.url),"utf8");
const vision=readFileSync(new URL("../src/app/api/internal/independent-visual-review-pilot/route.ts",import.meta.url),"utf8");
assert.ok(mediaPilot.includes('cfg.enabled!==true'));assert.ok(mediaPilot.includes('variant==="negative"'));assert.ok(mediaPilot.includes('claims.length>=4'));assert.ok(mediaPilot.includes('verifyObjectMask'));
assert.ok(vision.includes('key:k+":dispatch"'));assert.ok(vision.includes('semanticApproval:false'));assert.ok(vision.includes('fullVideoVerified:false'));assert.ok(vision.includes('actualMicroUSD:null'));assert.ok(vision.includes('max_output_tokens:512'));
assert.match(docker,/^COPY[^\n]*scripts\/studio-independent-media-evidence\.mjs[^\n]*scripts\/studio-independent-media-pilot\.mjs[^\n]*\.\/scripts\//m);
console.log("Synthetic timing and montage positive/negative contract checks passed");
