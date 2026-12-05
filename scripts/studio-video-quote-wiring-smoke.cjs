const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {centralVideoQuote,videoModels}=load("src/lib/studio-agent/central-video-policy.ts");
const {getCategory}=load("src/lib/crelavo/categoryCatalog.ts");
const {studioConversationClientScript}=load("src/lib/studio-agent/conversation-client.ts");
new Function(studioConversationClientScript);
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
const packs=getCategory("video").packs;
assert.equal(videoModels.length,4);
for(const model of videoModels)for(const pack of packs){
 const brief={modelId:model.id,packId:pack.id,prompt:"A synthetic product scene",duration:5,aspect:"16:9"};
 if(!model.quoteReady){assert.throws(()=>centralVideoQuote(brief,owner,0,{}),/video_model_contract_review/);continue;}
 const q=centralVideoQuote(brief,owner,0,{});
 assert.equal(q.packageCredits,pack.credits);assert.equal(q.creditCheck.status,402);assert.equal(q.dispatchEnabled,false);
 assert.notEqual(q.planHash,centralVideoQuote(brief,other,0,{}).planHash);
 assert.notEqual(q.planHash,centralVideoQuote({...brief,prompt:"A revised synthetic scene"},owner,0,{}).planHash);
 assert.notEqual(q.planHash,centralVideoQuote({...brief,aspect:"9:16"},owner,0,{}).planHash);
 assert.notEqual(q.planHash,centralVideoQuote({...brief,duration:6},owner,0,{}).planHash);
 assert.throws(()=>centralVideoQuote({...brief,referenceUrls:["https://example.test/ref.png"]},owner,0,{}));
}
const route=fs.readFileSync("src/app/api/studio/video-quote/route.ts","utf8");
assert(route.includes('CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED==="1"'));
assert(route.includes('CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID!==owner'));
assert(route.includes('bwzxdxqgrgbsvndinmrv.supabase.co'));
assert(route.includes('req.headers.get("origin")!==new URL(req.url).origin'));
for(const part of ["videoModels||[]","videoPacks||[]","/api/studio/video-quote","!Object.keys(d.refs).length","JSON.stringify(d)===identity","q.dispatchEnabled!==false"])assert(studioConversationClientScript.includes(part),part);
console.log("PASS: video Studio quote wiring, client script syntax, owner/model/package/prompt/format/duration hash, test canary and no dispatch. Browser acceptance pending.");
