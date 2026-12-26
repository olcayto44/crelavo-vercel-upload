import "server-only";
import sharp from "sharp";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import ffmpeg from "ffmpeg-static";
const run=promisify(execFile);
export async function renderSpaceCurtain(original:Buffer,design:Buffer,direction:"left"|"right"="left"){
 const binary=process.env.FFMPEG_PATH||ffmpeg;
 if(!binary||!["left","right"].includes(direction))throw new Error("Transition unavailable");
 for(const b of [original,design])if(!b.length||b.length>25000000)throw new Error("Invalid source");
 const a=await sharp(original,{limitInputPixels:24000000}).autoOrient().png().toBuffer({resolveWithObject:true});
 const b=await sharp(design,{limitInputPixels:24000000}).autoOrient().png().toBuffer({resolveWithObject:true});
 const ratio=a.info.width/a.info.height;
 if(Math.abs(ratio/(b.info.width/b.info.height)-1)>.01)throw new Error("Mismatched image geometry");
 const scale=Math.min(1920/a.info.width,1920/a.info.height);
 const w=Math.max(2,Math.round(a.info.width*scale/2)*2),h=Math.max(2,Math.round(a.info.height*scale/2)*2);
 const dir=await mkdtemp(join(tmpdir(),"space-curtain-"));
 try{
 const paths=[join(dir,"original.png"),join(dir,"design.png")],out=join(dir,"transition.mp4");
 await Promise.all([a.data,b.data].map(async(bytes,i)=>writeFile(paths[i],await sharp(bytes).resize(w,h,{fit:"fill"}).flatten({background:"#ffffff"}).png().toBuffer())));
 const filter="[0:v]fps=30,setsar=1,format=yuv444p,settb=1/30[a];[1:v]fps=30,setsar=1,format=yuv444p,settb=1/30[b];[a][b]xfade=transition="+(direction==="left"?"wipeleft":"wiperight")+":duration=3:offset=1,format=yuv420p[v]";
 await run(binary,["-nostdin","-hide_banner","-loglevel","error","-filter_complex_threads","1","-loop","1","-framerate","30","-t","4","-i",paths[0],"-loop","1","-framerate","30","-t","4","-i",paths[1],"-filter_complex",filter,"-map","[v]","-t","5","-an","-c:v","libx264","-preset","fast","-crf","20","-threads","2","-movflags","+faststart",out],{timeout:90000,maxBuffer:1048576});
 return {bytes:await readFile(out),mime:"video/mp4",width:w,height:h,duration:5};
 }finally{await rm(dir,{recursive:true,force:true});}
}
// Internal worker renderer; only use geometry-approved private assets and settled-credit delivery.
