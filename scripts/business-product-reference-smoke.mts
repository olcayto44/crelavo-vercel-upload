import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {bindProductPlan,verifyProductReferenceBytes} from "../src/lib/business-product-reference.ts";
const product="11111111-1111-4111-8111-111111111111",mediaId="22222222-2222-4222-8222-222222222222",base="a".repeat(64);
const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const ref={mediaId,sha256:"b".repeat(64),version:1};
const q=bindProductPlan(base,"image",product,ref);
assert.equal(q,bindProductPlan(base,"image",product,ref));
assert.notEqual(q,bindProductPlan(base,"video",product,ref));
assert.notEqual(q,bindProductPlan(base,"image",product,{...ref,version:2}));
assert.notEqual(q,bindProductPlan(base,"image",product,{...ref,sha256:"c".repeat(64)}));
assert.notEqual(q,bindProductPlan(base,"image","33333333-3333-4333-8333-333333333333",ref));
assert.throws(()=>bindProductPlan(base,"image",product,{...ref,url:"https://example.com/image.png"}));
const source=sharp({create:{width:512,height:512,channels:3,background:"#236789"}});
for(const mime of ["image/png","image/jpeg","image/webp"]){
 const bytes=await (mime==="image/png"?source.clone().png():mime==="image/jpeg"?source.clone().jpeg():source.clone().webp()).toBuffer();
 const input={expectedSha256:hash(bytes),expectedBytes:bytes.length,mime};
 const proof=await verifyProductReferenceBytes(bytes,input);
 assert.equal(proof.technicalFileVerified,true);assert.equal(proof.providerUseEnabled,false);
 await assert.rejects(()=>verifyProductReferenceBytes(bytes,{...input,expectedSha256:"f".repeat(64)}),/hash_mismatch/);
 await assert.rejects(()=>verifyProductReferenceBytes(bytes,{...input,expectedBytes:bytes.length+1}));
 await assert.rejects(()=>verifyProductReferenceBytes(bytes,{...input,mime:mime==="image/png"?"image/jpeg":"image/png"}));
}
const corrupt=Buffer.from("not an image");
await assert.rejects(()=>verifyProductReferenceBytes(corrupt,{expectedSha256:hash(corrupt),expectedBytes:corrupt.length,mime:"image/png"}));
const bytes=await source.png().toBuffer(),truncated=bytes.subarray(0,Math.floor(bytes.length/2));
await assert.rejects(()=>verifyProductReferenceBytes(truncated,{expectedSha256:hash(truncated),expectedBytes:truncated.length,mime:"image/png"}));
console.log("PASS Business product reference: plan identity, original PNG/JPEG/WebP decode, hash, size and format checks.");
