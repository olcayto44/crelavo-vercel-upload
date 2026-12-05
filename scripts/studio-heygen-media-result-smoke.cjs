"use strict";
const assert=require("node:assert/strict"),{statusPath,readStatus,run}=require("./studio-heygen-media-result-worker.cjs"),{approvedVideoUrl,publicIPv4}=require("./business-video-result-download.cjs");
(async()=>{
 for(const [op,field,endpoint] of [["avatar_video","video_id","videos"],["audio_lipsync","lipsync_id","lipsyncs"]]){
 const id="fixture_id",url="https://media.example.test/result.mp4";
 assert.equal(statusPath(op,id),"/v3/"+endpoint+"/"+id);
 assert.deepEqual(readStatus({data:{[field]:id,status:"processing"}},op,id),{state:"processing"});
 assert.deepEqual(readStatus({data:{[field]:id,status:"failed"}},op,id),{state:"provider_failure_review"});
 assert.deepEqual(readStatus({data:{[field]:id,status:"completed",video_url:url}},op,id),{state:"completed",url});
 assert.throws(()=>readStatus({data:{[field]:"other",status:"completed",video_url:url}},op,id));
 assert.throws(()=>readStatus({data:{[field]:id,status:"completed"}},op,id));
 assert.throws(()=>statusPath(op,"../other"));
 }
 assert.equal(approvedVideoUrl("https://media.example.test/result.mp4","media.example.test").hostname,"media.example.test");
 for(const url of ["http://media.example.test/result.mp4","https://other.example.test/result.mp4","https://media.example.test:8443/result.mp4","https://user@media.example.test/result.mp4"])assert.throws(()=>approvedVideoUrl(url,"media.example.test"));
 for(const ip of ["127.0.0.1","10.0.0.1","169.254.169.254","192.168.0.1","100.64.0.1","::1"])assert.equal(publicIPv4(ip),false);
 assert.deepEqual(await run({VERCEL_ENV:"production"}),{state:"disabled"});
 console.log("PASS HeyGen result worker: receipt-bound avatar/lipsync fixtures, exact media host, unsafe address denial, production disabled");
})().catch(e=>{console.error(e);process.exitCode=1});
