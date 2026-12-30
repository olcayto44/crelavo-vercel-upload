const assert=require("node:assert/strict"),{createHash}=require("node:crypto"),{load}=require("./studio-agent-test-loader.cjs");
const {validPrivateVideoImportProof,verifyPrivateVideoImportBytes}=load("src/lib/studio-private-video-import.ts");
(async()=>{const owner="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222",bytes=Buffer.alloc(64,9),sha256=createHash("sha256").update(bytes).digest("hex"),proof={sha256,byteLength:bytes.length};
const url=new URL("https://yahegfagwxvixjnybkaw.supabase.co/storage/v1/object/sign/studio-video-live-private/"+owner+"/"+id+"/"+sha256+".mp4?token=fixture");
assert.equal(validPrivateVideoImportProof(proof,owner,id,url),true);
assert.equal(validPrivateVideoImportProof(proof,id,owner,url),false);
assert.equal(validPrivateVideoImportProof(proof,owner,id,new URL(url.href+"&token=duplicate")),false);
assert.equal(validPrivateVideoImportProof(proof,owner,id,new URL(url.href.replace(sha256,"0".repeat(64)))),false);
assert.equal(validPrivateVideoImportProof({...proof,byteLength:50*1024*1024+1},owner,id,url),false);
assert(await verifyPrivateVideoImportBytes(new Blob([bytes],{type:"video/mp4"}),proof));
assert.equal(await verifyPrivateVideoImportBytes(new Blob([Buffer.alloc(64,8)],{type:"video/mp4"}),proof),false);
assert.equal(await verifyPrivateVideoImportBytes(new Blob([bytes],{type:"video/webm"}),proof),false);
console.log("PASS private MP4 exact scope, byte count and SHA-256 browser import proof")})().catch(e=>{console.error(e);process.exitCode=1});
(async()=>{const {validUpscaleEditorImportProof,verifyPrivateVideoImportBytes}=load("src/lib/studio-private-video-import.ts");
 const owner="11111111-1111-4111-8111-111111111111",project="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333",bytes=Buffer.alloc(64,5),sha256=createHash("sha256").update(bytes).digest("hex"),proof={id,sha256,byteLength:bytes.length,mime:"video/mp4"};
 const url=new URL("https://yahegfagwxvixjnybkaw.supabase.co/storage/v1/object/sign/studio-video-edit-results/"+owner+"/"+project+"/"+id+".mp4?token=fixture");
 assert(validUpscaleEditorImportProof(proof,owner,project,id,url));
 assert(!validUpscaleEditorImportProof(proof,owner,id,project,url));assert(!validUpscaleEditorImportProof({...proof,id:project},owner,project,id,url));
 assert(!validUpscaleEditorImportProof(proof,owner,project,id,new URL(url.href+"&token=duplicate")));
 assert(await verifyPrivateVideoImportBytes(new Blob([bytes],{type:"video/mp4"}),proof));
 assert(!await verifyPrivateVideoImportBytes(new Blob([Buffer.alloc(64,6)],{type:"video/mp4"}),proof));
 console.log("PASS settled Upscale editor handoff scope and byte integrity");
})().catch(e=>{console.error(e);process.exitCode=1});

{
 const {studioConversationClientScript}=load("src/lib/studio-agent/conversation-client.ts");
 const start=studioConversationClientScript.indexOf("function checkedStudioVideoDelivery("),end=studioConversationClientScript.indexOf("const $=",start);
 assert(start>=0&&end>start);
 const validate=new Function(studioConversationClientScript.slice(start,end)+"\nreturn checkedStudioVideoDelivery")();
 new Function(studioConversationClientScript);
 const owner="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222",sha256="a".repeat(64),link="https://yahegfagwxvixjnybkaw.supabase.co/storage/v1/object/sign/studio-video-live-private/"+owner+"/"+id+"/"+sha256+".mp4?token=fixture";
 const out={ok:true,id,sha256,byteLength:1024,mode:"download",url:link+"&download="};
 assert.equal(validate(out,owner,id,"download").href,out.url);
 assert.equal(validate({...out,mode:"preview",url:link},owner,id,"preview").href,link);
 const assembly={...out,spend:false,url:link+"&download=crelavo-film-"+id+".mp4"};
 assert.equal(validate(assembly,owner,id,"assembly").href,assembly.url);
 for(const bad of [
  {...out,ok:false},{...out,id:owner},{...out,sha256:"b".repeat(64)},{...out,byteLength:0},{...out,byteLength:50*1024*1024+1},{...out,mode:"preview"},
  {...out,url:link},{...out,url:out.url+"&token=duplicate"},{...out,url:out.url+"&download="},{...out,url:out.url+"&extra=1"},{...out,url:out.url+"#fragment"},
  {...out,url:out.url.replace("token=fixture","token=")},{...out,url:out.url.replace("https://","https://user@")},{...out,url:out.url.replace(".co/",".co:8443/")},{...out,url:out.url.replace(sha256+".mp4","other.mp4")},
  {...out,url:out.url.replace(owner,id)},{...out,url:out.url.replace(".supabase.co",".supabase.co.example.com")}
 ])assert.throws(()=>validate(bad,owner,id,"download"));
 assert.throws(()=>validate({...out,mode:"preview"},owner,id,"preview"));
 assert.throws(()=>validate({...assembly,spend:true},owner,id,"assembly"));
 assert.throws(()=>validate({...assembly,url:link+"&download=other.mp4"},owner,id,"assembly"));
 assert.equal((studioConversationClientScript.match(/checkedStudioVideoDelivery\(/g)||[]).length,6);
 assert(studioConversationClientScript.includes("encodeURIComponent(id)+'&mode=preview'"));
 console.log("PASS 3 video model downloads, scene preview and assembled MP4 exact proof, mode and signed URL");
 const validateFinal=new Function(studioConversationClientScript.slice(start,end)+"\nreturn checkedStudioFinalDelivery")();
 for(const [lane,ext] of [["flux","png"],["music","mp3"],["speech","mp3"],["voiceclone","wav"],["avatar","mp4"],["bundle","zip"]]){
  const url="https://yahegfagwxvixjnybkaw.supabase.co/storage/v1/object/sign/studio-final-private/"+lane+"/"+owner+"/"+id+"/"+sha256+"."+ext+"?token=fixture&download=";
  const proof={ok:true,id,sha256,byteLength:1024,bytes:1024,mode:"download",ext,url};
  assert.equal(validateFinal(proof,owner,id,lane).href,url);
  for(const bad of [{...proof,sha256:"b".repeat(64)},{...proof,id:owner},{...proof,byteLength:0,bytes:0},{...proof,url:url+"&token=duplicate"},{...proof,url:url.replace("https://","https://user@")},{...proof,url:url.replace("&download=","")},{...proof,url:url.replace("."+ext+"?",".exe?")}])assert.throws(()=>validateFinal(bad,owner,id,lane));
  assert.throws(()=>validateFinal(proof,owner,id,"unknown"));
 }
 assert.equal((studioConversationClientScript.match(/checkedStudioFinalDelivery\(/g)||[]).length,5);
 console.log("PASS PNG, MP3, WAV, avatar MP4 and ZIP exact signed delivery");


}

{
 const {validAssemblyEditorImportProof,studioPrivateImportTarget}=load("src/lib/studio-private-video-import.ts");
 const owner="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222",sha256="a".repeat(64),url=new URL("https://yahegfagwxvixjnybkaw.supabase.co/storage/v1/object/sign/studio-video-live-private/"+owner+"/"+id+"/"+sha256+".mp4?token=fixture"),proof={ok:true,id,kind:"assembly",mode:"preview",spend:false,sha256,byteLength:2048};
 assert(validAssemblyEditorImportProof(proof,owner,id,url));
 for(const patch of [{ok:false},{id:owner},{kind:"video"},{mode:"download"},{spend:true},{byteLength:32},{sha256:"b".repeat(64)}])assert(!validAssemblyEditorImportProof({...proof,...patch},owner,id,url));
 assert(!validAssemblyEditorImportProof(proof,id,owner,url));assert(!validAssemblyEditorImportProof(proof,owner,id,new URL(url.href+"&download=x")));assert(!validAssemblyEditorImportProof(proof,owner,id,new URL(url.href+"&token=duplicate")));
 const parse=s=>studioPrivateImportTarget(new URLSearchParams(s));
 assert.deepEqual(parse("assemblyBatchId="+id),{kind:"assembly",id});
 assert.deepEqual(parse("privateReservationId="+id),{kind:"video",id});
 assert.deepEqual(parse("upscaleReservationId="+id+"&upscaleProjectId="+owner),{kind:"upscale",id,project:owner});
 for(const q of ["assemblyBatchId="+id+"&privateReservationId="+id,"assemblyBatchId="+id+"&assemblyBatchId="+id,"assemblyBatchId=bad","assemblyBatchId="+id+"&upscaleProjectId="+owner,"upscaleReservationId="+id,"upscaleReservationId="+id+"&upscaleProjectId="+owner+"&upscaleProjectId="+owner])assert.equal(parse(q),null,q);
 const fs=require("node:fs"),editor=fs.readFileSync("src/components/studio/LocalVideoEditor.tsx","utf8"),client=fs.readFileSync("src/lib/studio-agent/conversation-client.ts","utf8");
 for(const bit of ["studioPrivateImportTarget(new URLSearchParams","server-scene-batch?download=","validAssemblyEditorImportProof(proof,owner,id,url)","verifyPrivateVideoImportBytes(file,proof)","verified.data.user?.id!==owner","addFiles(transfer.files"])assert(editor.includes(bit),bit);
 for(const bit of ["openAssembly(row.id)","openAssembly(serverBatch.id)","&assemblyBatchId="])assert(client.includes(bit),bit);
 console.log("PASS assembly editor handoff, exact proof and mutually exclusive import targets");
}
