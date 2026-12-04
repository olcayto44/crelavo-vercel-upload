"use strict";
const assert=require("node:assert/strict"),{createHash}=require("node:crypto"),{load}=require("./studio-agent-test-loader.cjs");
const {fetchStabilityPilotBlob}=load("src/lib/studio-stability-pilot-download.ts");
(async()=>{
 const bytes=Buffer.alloc(32,1),sha256=createHash("sha256").update(bytes).digest("hex");
 const url="https://bwzxdxqgrgbsvndinmrv.supabase.co/storage/v1/object/sign/studio-stability-pilot-private/stability-acceptance-20261204-v1/core-"+sha256+".png?token=fixture";
 const good={ok:true,fixtureOnly:true,settlementReady:false,dispatchEnabled:false,delivery:{operation:"core",url,sha256,bytes:bytes.length,mime:"image/png",width:1,height:1}};
 let calls=0;
 const transport=(data=good,body=bytes)=>async(u,o)=>{
  calls++;if(u.startsWith("/api/")){assert.equal(o.headers.Authorization,"Bearer fixture");return Response.json(data);}
  assert.equal(o.credentials,"omit");assert.equal(o.referrerPolicy,"no-referrer");assert.equal(o.redirect,"error");assert.equal(o.headers,undefined);return new Response(body,{headers:{"content-type":"image/png"}});
 };
 const a=await fetchStabilityPilotBlob("core","fixture",undefined,transport());assert.equal(a.blob.size,32);assert.equal(calls,2);
 for(const data of [{...good,settlementReady:true},{...good,fixtureOnly:false},{...good,delivery:{...good.delivery,url:url.replace("bwzxdxqgrgbsvndinmrv.supabase.co","example.com")}},{...good,delivery:{...good.delivery,url:url+"&token=duplicate"}},{...good,delivery:{...good.delivery,url:url.replace("/core-","/upscale-")}}]){const before=calls;await assert.rejects(()=>fetchStabilityPilotBlob("core","fixture",undefined,transport(data)));assert.equal(calls-before,1);}
 await assert.rejects(()=>fetchStabilityPilotBlob("core","fixture",undefined,transport(good,Buffer.alloc(32,2))));
 await assert.rejects(()=>fetchStabilityPilotBlob("core","fixture",undefined,transport(good,Buffer.alloc(33,1))));
 console.log("PASS Stability fixture editor import: exact signed scope, no credential forwarding, bounded size, hash, non-settlement fence");
})().catch(e=>{console.error(e);process.exitCode=1;});
