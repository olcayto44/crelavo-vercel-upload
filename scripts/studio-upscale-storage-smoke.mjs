import assert from "node:assert/strict";
import {ensureUpscaleBuckets} from "./studio-upscale-storage.mjs";
const rows=[];let writes=0;
const storage={listBuckets:async()=>({data:rows}),createBucket:async(id,o)=>{writes++;rows.push({id,public:o.public,file_size_limit:o.fileSizeLimit,allowed_mime_types:o.allowedMimeTypes});return {data:{name:id}};},getBucket:async id=>({data:rows.find(x=>x.id===id)})};
assert.deepEqual((await ensureUpscaleBuckets(storage)).map(r=>r.state),["missing","missing"]);assert.equal(writes,0);
assert.deepEqual((await ensureUpscaleBuckets(storage,true)).map(r=>r.state),["private_verified","private_verified"]);assert.equal(writes,2);
await ensureUpscaleBuckets(storage,true);assert.equal(writes,2);
rows[0].public=true;await assert.rejects(()=>ensureUpscaleBuckets(storage,true),/BUCKET_CONFIGURATION_REVIEW/);
console.log("PASS private bucket API contract; no network or live writes");
