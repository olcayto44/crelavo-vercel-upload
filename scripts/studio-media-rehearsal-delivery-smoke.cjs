const assert=require("node:assert/strict"),{createHash}=require("node:crypto"),{load}=require("./studio-agent-test-loader.cjs");
const {mediaDeliveryBinding,validateMediaSignedURL,verifyMediaSignedRead}=load("src/lib/studio-agent/media-rehearsal-delivery.ts");
const owner="11111111-1111-4111-8111-111111111111",project="22222222-2222-4222-8222-222222222222",job="33333333-3333-4333-8333-333333333333",bytes=Buffer.alloc(128,42),sha=createHash("sha256").update(bytes).digest("hex");
(async()=>{
 for(const op of ["narration","avatar_video","audio_lipsync","video_translate"]){
 const audio=op==="narration",ext=audio?"mp3":"mp4",path=owner+"/"+project+"/"+job+"/"+sha+"."+ext,mime=audio?"audio/mpeg":"video/mp4";
 const row={id:job,user_id:owner,project_id:project,operation:op,state:"settled",approval_hash:"a".repeat(64),identity_binding:null,artifact_sha:sha,artifact_bytes:bytes.length,artifact_path:path,provider_request_id:"fixture"};
 const p=mediaDeliveryBinding(row,owner,job),url="https://bwzxdxqgrgbsvndinmrv.supabase.co/storage/v1/object/sign/studio-media-results-private/"+path+"?token=fixture";
 assert.equal(p.mime,mime);assert.equal(validateMediaSignedURL(url,path),url);
 assert.throws(()=>mediaDeliveryBinding({...row,state:"artifact_review"},owner,job));assert.throws(()=>mediaDeliveryBinding(row,project,job));assert.throws(()=>mediaDeliveryBinding({...row,artifact_path:path.replace(project,job)},owner,job));
 assert.throws(()=>validateMediaSignedURL(url+"&token=duplicate",path));assert.throws(()=>validateMediaSignedURL(url.replace("bwzxdxqgrgbsvndinmrv.supabase.co","example.test"),path));
 await verifyMediaSignedRead(url,p,async(u,o)=>{assert.equal(o.redirect,"error");assert.equal(o.method,"GET");return new Response(bytes,{headers:{"content-type":mime}})});
 await assert.rejects(()=>verifyMediaSignedRead(url,p,async()=>new Response(Buffer.alloc(bytes.length,41),{headers:{"content-type":mime}})));
 await assert.rejects(()=>verifyMediaSignedRead(url,p,async()=>new Response(Buffer.alloc(bytes.length+1),{headers:{"content-type":mime}})));
 }
 console.log("PASS media delivery: settled owner only, exact private path, signed MP3/MP4 readback, size and SHA-256 checks (synthetic)");
})().catch(e=>{console.error(e);process.exitCode=1});
