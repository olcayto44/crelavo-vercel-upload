// Explicit staging runtime only. Never run in a build or in production.
const {load:loadTs}=require("./studio-agent-test-loader.cjs");
const load=file=>loadTs(file,{}, {esModuleInterop:true});
const {prepareIsolatedCustomerVideo,queueNextIsolatedCustomerVideo}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
async function main(){
 const mode=process.argv[2];
 if(mode==="--prepare"){console.log("CUSTOMER_ISOLATED_ACCEPTANCE",JSON.stringify(await prepareIsolatedCustomerVideo()));return}
 if(mode!=="--tick")throw Error("explicit_mode_required");
 const q=await queueNextIsolatedCustomerVideo();
 if(q.state==="complete"){console.log("CUSTOMER_ISOLATED_ACCEPTANCE",JSON.stringify(q));return}
 const {videoIsolatedCustomerTick}=load("src/lib/studio-agent/video-live-worker.ts");
 const result=await videoIsolatedCustomerTick();
 console.log("CUSTOMER_ISOLATED_ACCEPTANCE",JSON.stringify({state:result.state,processed:result.processed,queued:q.queued}));
}
main().catch(e=>{const code=e instanceof Error?e.message:"";console.error("CUSTOMER_ISOLATED_ACCEPTANCE",/^fixture_[a-z_]+$|^isolated_[a-z_]+$|^prepare_requires_closed_gates$/.test(code)?code:"unconfirmed");process.exitCode=1});
