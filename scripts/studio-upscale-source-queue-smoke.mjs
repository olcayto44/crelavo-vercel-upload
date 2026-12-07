import assert from "node:assert/strict";
import {runUpscaleSourceQueue} from "./studio-upscale-source-queue.mjs";
let calls=0;
assert.equal(await runUpscaleSourceQueue({rpc:async()=>{calls++;return {data:{state:"closed"}}}}),"closed");assert.equal(calls,1);
assert.equal(await runUpscaleSourceQueue({rpc:async()=>({data:{state:"idle"}})}),"idle");
await assert.rejects(()=>runUpscaleSourceQueue({rpc:async()=>({data:{state:"claimed",id:"not-uuid"}})}),/SOURCE_QUEUE_SCOPE/);
console.log("PASS source queue closed/idle and malformed claim guard");
