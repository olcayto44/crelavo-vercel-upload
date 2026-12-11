const assert=require("node:assert/strict"),fs=require("node:fs");
(async()=>{
 const {compareLuma,compareRgb,comparePcm,assessEnhancement}=await import("./studio-special-quality-local.mjs");
 const n=160*90,a=Buffer.alloc(n),rgb=Buffer.alloc(n*3);
 for(let i=0;i<n;i++){a[i]=(i%160<80?55:190)+(Math.floor(i/160)%8)*5;rgb[i*3]=a[i];rgb[i*3+1]=a[i];rgb[i*3+2]=a[i];}
 const good={...compareLuma(a,a),...compareRgb(rgb,rgb)},bad={...compareLuma(a,Buffer.from(a.map(x=>255-x))),...compareRgb(rgb,rgb)},color={...good,...compareRgb(rgb,Buffer.from(rgb.map((x,i)=>i%3===0?255-x:x)))};
 const pcm=Buffer.alloc(16000),noise=Buffer.alloc(16000);for(let i=0;i<8000;i++){pcm.writeInt16LE(Math.round(Math.sin(i*.13)*10000),i*2);noise.writeInt16LE((i%2?10000:-10000),i*2);}
 const audio=comparePcm(pcm,pcm);assert(audio.pass);assert(!comparePcm(pcm,noise).pass);assert(!comparePcm(pcm,Buffer.alloc(16000)).pass);
 const check=(frames,sound=audio,hasAudio=true,geometryPassed=true)=>assessEnhancement({frames,audio:sound,hasAudio,geometryPassed}).decision;
 assert.equal(check(Array(5).fill(good)),"eligible");
 for(const frames of [[good],Array(5).fill(bad),Array(5).fill(color),Array(5).fill({...good,sourceDetail:0}),Array(5).fill({...good,detailRatio:.5})])assert.equal(check(frames),"manual_review");
 assert.equal(check(Array(5).fill(good),null),"manual_review");assert.equal(check(Array(5).fill(good),audio,true,false),"manual_review");
 const worker=fs.readFileSync("scripts/studio-special-customer-worker.mjs","utf8"),docker=fs.readFileSync("Dockerfile.upscale-worker","utf8");
 assert(worker.includes('r.operation==="enhance"&&e.CRELAVO_ENHANCE_LOCAL_QUALITY_EVIDENCE==="1"'));
 assert(worker.includes("QUALITY_HASH")&&worker.includes("special_local_quality_v1:")&&!worker.includes('db.rpc("studio_special_customer_review"'));
 assert(docker.includes("studio-special-quality-local.mjs"));
 console.log("PASS local enhancement luminance/color/detail/audio evidence, no false auto-approval or extra inference");
})().catch(e=>{console.error(e);process.exitCode=1});
