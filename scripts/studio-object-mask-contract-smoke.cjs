const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),Module=require("node:module"),path=require("node:path");
(async()=>{
 const filename=path.resolve("src/lib/studio-object-mask-contract.ts"),m=new Module(filename,module);m.filename=filename;m.paths=module.paths;m._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
 const {objectMaskIdentity,prepareObjectMaskPayload,objectMaskModel}=m.exports,{inspectMaskPlane}=await import("./studio-object-mask-proof.mjs");
 const id=n=>`${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`,media={asset:id(4),sha256:"a".repeat(64),width:640,height:360,durationMs:2000,fps:24,bytes:20000,hasAudio:true};
 const raw={owner:id(1),project:id(2),id:id(3),source:media,mask:{...media,asset:id(5),sha256:"b".repeat(64),hasAudio:false},maskProofSha:"c".repeat(64),quoteHash:"d".repeat(64)};
 const prefix="https://yahegfagwxvixjnybkaw.supabase.co/storage/v1/object/sign/studio-video-edit-transfer/"+raw.owner+"/"+raw.project+"/"+raw.id+"/",source=prefix+media.sha256+".mp4?token=fixture",mask=prefix+"mask-"+raw.mask.sha256+".mp4?token=fixture";
 const p=prepareObjectMaskPayload(raw,source,mask);assert.equal(p.model,objectMaskModel);assert.equal(p.dispatchEnabled,false);assert.equal(p.input.preserve_audio,true);assert.equal(p.input.mask_video_url,mask);
 assert.notEqual(objectMaskIdentity({...raw,maskProofSha:"e".repeat(64)}).requestHash,p.requestHash);
 for(const bad of [{...raw.mask,hasAudio:true},{...raw.mask,width:320},{...raw.mask,durationMs:2600},{...raw.mask,fps:30},{...raw.mask,sha256:media.sha256}])assert.throws(()=>objectMaskIdentity({...raw,mask:bad}));
 assert.throws(()=>prepareObjectMaskPayload(raw,source,mask.replace(raw.owner,id(6))));assert.throws(()=>prepareObjectMaskPayload(raw,source,mask.replace("?token=fixture","?token=fixture&x=1")));
 const plane=Buffer.alloc(14400);plane.fill(255,1000,2500);assert(inspectMaskPlane(plane,160,90).coverage>.1);
 for(const b of [Buffer.alloc(14400),Buffer.alloc(14400,255),Buffer.alloc(14400,120)])assert.throws(()=>inspectMaskPlane(b,160,90));
 console.log("PASS exact private source/mask identity, mask coverage, geometry, no provider dispatch");
})().catch(e=>{console.error(e);process.exitCode=1});
