const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {approvedUpscaleStorageSetup,privateUpscaleBucketProof}=load("src/lib/studio-agent/upscale-storage-setup.ts");
const now=Date.parse("2026-12-07T00:00:00Z"),p={state:"approved",scope:"upscale-private-buckets-v1",requestId:"11111111-1111-4111-8111-111111111111",expiresAt:new Date(now+60000).toISOString()};
assert(approvedUpscaleStorageSetup(p,now));for(const x of [null,{...p,state:"claimed"},{...p,state:"verified"},{...p,scope:"other"},{...p,expiresAt:new Date(now).toISOString()},{...p,expiresAt:new Date(now+86400001).toISOString()}])assert.equal(approvedUpscaleStorageSetup(x,now),null);
const b={id:"studio-video-edit-transfer",public:false,file_size_limit:50000000,allowed_mime_types:["video/mp4"]};assert(privateUpscaleBucketProof(b,b.id));assert(!privateUpscaleBucketProof({...b,public:true},b.id));assert(!privateUpscaleBucketProof({...b,allowed_mime_types:["video/mp4","image/png"]},b.id));assert(!privateUpscaleBucketProof(b,"studio-private"));
console.log("PASS one-time private storage setup authorization and exact bucket proof");
