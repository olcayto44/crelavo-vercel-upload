// Exercise the actual renderer and decoder against synthetic image fixtures only.
import assert from "node:assert/strict";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import sharp from "sharp";
const tmp=await mkdtemp(join(process.cwd(),".space-design-media-test-"));
try{
 for(const name of ["space-design-transition.server.ts","space-design-video-quality.server.ts"]){
  const source=await readFile(join(process.cwd(),"src/lib",name),"utf8");
  // Next's server-only sentinel is unnecessary in this offline Node test.
  await writeFile(join(tmp,name),source.replace(/^import "server-only";\n/,""));
 }
 const {renderSpaceCurtain}=await import(pathToFileURL(join(tmp,"space-design-transition.server.ts")).href);
 const {validateSpaceAnimationVideo}=await import(pathToFileURL(join(tmp,"space-design-video-quality.server.ts")).href);
 for(const [width,height,direction] of [[960,540,"left"],[540,960,"right"]] as const){
  const a=await sharp({create:{width,height,channels:3,background:"#c0d8e8"}}).png().toBuffer();
  const b=await sharp({create:{width,height,channels:3,background:"#d8c0a8"}}).png().toBuffer();
  const video=await renderSpaceCurtain(a,b,direction);
  const info=await validateSpaceAnimationVideo(video.bytes,5);
  assert.equal(info.width,video.width);assert.equal(info.height,video.height);
  assert.ok(Math.abs(info.duration-5)<0.1);assert.equal(info.decoded,true);
  assert.deepEqual([info.width,info.height],direction==="left"?[1920,1080]:[1080,1920]);
  console.log("Space design MP4 check passed:",direction,info.width,info.height);
 }
}finally{await rm(tmp,{recursive:true,force:true});}
