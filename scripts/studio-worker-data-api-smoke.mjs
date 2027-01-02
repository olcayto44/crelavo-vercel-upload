import assert from "node:assert/strict";
import {assertWorkerDataApi} from "./studio-worker-data-api.mjs";
let calls=0;
await assertWorkerDataApi(async()=>{calls++;return {status:200,error:null}});
assert.equal(calls,1);
for(const [status,reason] of [[402,"BILLING_OR_QUOTA"],[401,"AUTHORIZATION"],[403,"AUTHORIZATION"],[429,"RATE_LIMITED"],[503,"UNREACHABLE"],[0,"UNREACHABLE"],[400,"UNCONFIRMED"],[200,"UNCONFIRMED"]]){
 let dispatched=0;
 const flow=async()=>{await assertWorkerDataApi(async()=>({status,error:{message:"must not be logged"}}));dispatched++};
 await assert.rejects(flow,{message:"WORKER_DATABASE_"+reason});
 assert.equal(dispatched,0);
}
await assert.rejects(()=>assertWorkerDataApi(async()=>{throw Error("secret detail")}),{message:"WORKER_DATABASE_UNREACHABLE"});
console.log("PASS worker REST preflight: 2xx, billing, auth, rate limit, network, unconfirmed; no dispatch on failures");
