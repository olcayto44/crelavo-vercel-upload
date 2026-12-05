import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {verifyBusinessImageArtifact,businessImageDimensions} from "../src/lib/business-image-artifact.ts";
const owner="11111111-1111-4111-8111-111111111111",jobId="22222222-2222-4222-8222-222222222222";
const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
for(const [aspect,[width,height]] of Object.entries(businessImageDimensions)){
 const bytes=await sharp({create:{width,height,channels:3,background:"#125497"}}).png().toBuffer();
 const proof=await verifyBusinessImageArtifact(bytes,{owner,jobId,aspect:aspect as keyof typeof businessImageDimensions,providerSha256:hash(bytes)});
 assert.equal(proof.width,width);assert.equal(proof.height,height);assert.equal(proof.deliveryVerified,false);
}
const bytes=await sharp({create:{width:1024,height:1024,channels:3,background:"#125497"}}).png().toBuffer(),input={owner,jobId,aspect:"1:1" as const,providerSha256:hash(bytes)};
await assert.rejects(()=>verifyBusinessImageArtifact(bytes,{...input,aspect:"9:16"}),/dimensions_mismatch/);
await assert.rejects(()=>verifyBusinessImageArtifact(bytes,{...input,providerSha256:"a".repeat(64)}),/hash_mismatch/);
const invalid=Buffer.from("not a PNG".repeat(10));await assert.rejects(()=>verifyBusinessImageArtifact(invalid,{...input,providerSha256:hash(invalid)}));
const truncated=bytes.subarray(0,Math.floor(bytes.length/2));await assert.rejects(()=>verifyBusinessImageArtifact(truncated,{...input,providerSha256:hash(truncated)}));
const jpg=await sharp(bytes).jpeg().toBuffer();await assert.rejects(()=>verifyBusinessImageArtifact(jpg,{...input,providerSha256:hash(jpg)}));
console.log("PASS Business image quality: eight formats, PNG full decode, hash, corrupt and wrong format rejection.");
