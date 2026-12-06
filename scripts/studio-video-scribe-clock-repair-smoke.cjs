const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {reconcileScribeZeroLengthTokens}=load("src/lib/studio-video-scribe-clock-repair.ts");
const {scribeWordsToCaptions}=load("src/lib/studio-video-edit-special-provider.ts");
const a={text:"Hello world.",words:[{type:"word",text:"Hello",start:0,end:.5},{type:"spacing",text:" "},{type:"word",text:"world",start:.5,end:.5},{type:"word",text:".",start:.5,end:.5}]};
const before=JSON.stringify(a),r=reconcileScribeZeroLengthTokens(a,2);
assert.equal(r.repaired,2);assert.equal(JSON.stringify(a),before);assert.equal(scribeWordsToCaptions(r.transcript,2)[0].text,"Hello world.");
assert.throws(()=>reconcileScribeZeroLengthTokens({text:"x",words:[{type:"word",text:"x",start:null,end:null}]},2));
assert.throws(()=>reconcileScribeZeroLengthTokens({text:"x",words:[{type:"word",text:"x",start:1,end:1}]},2));
console.log("PASS Scribe zero-duration token reconciliation; no fabricated timestamps");
