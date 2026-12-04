"use strict";
const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {createComfyStabilityCompatibilityTransport}=load("src/lib/studio-agent/comfy-stability-compatibility.ts");
(async()=>{
 const key="comfyui-fixture_key_123",body=new FormData();body.set("prompt","fixture");
 let calls=0;const transport=createComfyStabilityCompatibilityTransport(key,async(u,o)=>{calls++;assert(u.startsWith("https://stability.comfy.org/v2beta/stable-image/"));assert.equal(o.headers.get("authorization"),"Bearer "+key);assert.equal(o.redirect,"error");return new Response(null,{status:429});});
 const opts={method:"POST",body,headers:{Authorization:"Bearer "+key},redirect:"error"};
 for(const p of ["generate/core","edit/remove-background","edit/erase","upscale/fast","upscale/conservative"])assert.equal((await transport("https://api.stability.ai/v2beta/stable-image/"+p,opts)).status,429);
 assert.equal(calls,5);
 for(const u of ["https://api.stability.ai/v1/user/balance","https://api.stability.ai/v2beta/stable-image/upscale/creative","https://example.test/v2beta/stable-image/generate/core","https://api.stability.ai/v2beta/stable-image/generate/core?secret=x"])await assert.rejects(()=>transport(u,opts));
 await assert.rejects(()=>transport("https://api.stability.ai/v2beta/stable-image/generate/core",{...opts,headers:{Authorization:"Bearer legacy-key"}}));
 await assert.rejects(()=>transport("https://api.stability.ai/v2beta/stable-image/generate/core",{...opts,method:"GET"}));assert.equal(calls,5);
 assert.throws(()=>createComfyStabilityCompatibilityTransport("legacy-key"));
 console.log("PASS Comfy migration transport: five exact routes, distinct key, unsupported balance/async denial, no retries");
})().catch(e=>{console.error(e);process.exitCode=1;});
