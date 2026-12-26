// Offline exercise of the actual image framing, image export, PDF, MP4 and decoder.
 // Existing Crelavo example assets are AI concept fixtures, not customer jobs or provider responses.
import assert from "node:assert/strict";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import sharp from "sharp";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const run=promisify(execFile);
const tmp=await mkdtemp(join(process.cwd(),".space-design-media-test-"));
try{
 const modules=["space-design-edit-frame.server.ts","space-design-transition.server.ts","space-design-video-quality.server.ts","space-design-delivery.ts","space-design-render.server.ts","space-design-pdf.server.ts","space-design-presentation.server.ts","space-design-video-plan.ts","space-design-product.ts","space-design-i18n.ts"];
 for(const name of modules){
  let source=await readFile(join(process.cwd(),"src/lib",name),"utf8");
  // Next's server-only sentinel is unnecessary in this offline Node test.
  source=source.replace(/^import "server-only";\n/,"").replace(/from "(\.\/space-design-[^"]+?)"/g,(_m,p)=>'from "'+p+(p.endsWith(".ts")?"":".ts")+'"');
  if(process.env.FFMPEG_PATH)source=source.replace('import ffmpeg from "ffmpeg-static";','const ffmpeg=process.env.FFMPEG_PATH;');
  await writeFile(join(tmp,name),source);
 }
 const load=(name:string)=>import(pathToFileURL(join(tmp,name)).href);
 const {prepareSpaceEditFrame,extractSpaceEditFrame,spaceEditFrame}=await load("space-design-edit-frame.server.ts");
 const {renderSpaceCurtain,renderSpaceTour}=await load("space-design-transition.server.ts");
 const {validateSpaceAnimationVideo}=await load("space-design-video-quality.server.ts");
 const {renderSpaceImage}=await load("space-design-render.server.ts");
 const {renderSpacePresentation}=await load("space-design-presentation.server.ts");
 const {spaceVideoDimensions,spaceVideoTimeline,spaceVideoProgress,spaceVoiceFits}=await load("space-design-video-plan.ts");
 const ids=["residential","office","retail","hospitality","industrial","outdoor","services","education","room-kitchen","room-bathroom","room-ensuite","room-child-bedroom","room-dressing-room","room-home-library","room-study-room","room-veranda"];
 const samples=new Map<string,{original:Buffer;design:Buffer}>();
 for(const id of ids){
  const original=await readFile(join(process.cwd(),"public/space-design",id+"-empty.webp")),design=await readFile(join(process.cwd(),"public/space-design",id+".webp"));
  samples.set(id,{original,design});
  // Round-trip the exact unchanged source through the provider-canvas contract.
  // This verifies the framing math only, not any AI provider's visual output.
  const {input,frame}=await prepareSpaceEditFrame(original);
  const recovered=await extractSpaceEditFrame(input,frame);
  const expected=await sharp(original).autoOrient().resize(frame.width,frame.height,{fit:"fill"}).flatten({background:"#888888"}).toColourspace("srgb").removeAlpha().raw().toBuffer();
  const actual=await sharp(recovered).removeAlpha().raw().toBuffer();
  assert.deepEqual(actual,expected,id+" source pixels changed in the frame round trip");
  assert.equal((await sharp(recovered).metadata()).width,frame.width);
  assert.equal((await sharp(recovered).metadata()).height,frame.height);
  const a=await sharp(original).metadata(),b=await sharp(design).metadata();
  assert.ok(Math.abs((a.width!/a.height!)/(b.width!/b.height!)-1)<=.01,id+" comparison ratio");
 }
 console.log("Space Design 16 room/business fixture frames passed exact resized-pixel comparison");
 // Odd dimensions, portrait EXIF, malformed or resized responses, and outpainted padding.
 for(const [w,h] of [[997,701],[701,997],[901,901],[1800,900],[900,1800]]){
  const bytes=await sharp({create:{width:w,height:h,channels:3,background:"#52728d"}}).jpeg().toBuffer();
  const {input,frame}=await prepareSpaceEditFrame(bytes);
  const clean=await extractSpaceEditFrame(input,frame),m=await sharp(clean).metadata();
  assert.equal(m.width,frame.width);assert.equal(m.height,frame.height);
  assert.ok(Math.abs(frame.width/frame.height-w/h)<.004);
  await assert.rejects(extractSpaceEditFrame(input,{...frame,left:frame.left+1}),/invalid_generation_frame/);
 }
 const rotated=await sharp({create:{width:1001,height:703,channels:3,background:"#52728d"}}).jpeg().withMetadata({orientation:6}).toBuffer();
 assert.equal((await prepareSpaceEditFrame(rotated)).frame.sourceWidth,703);
 assert.equal((await prepareSpaceEditFrame(rotated)).frame.sourceHeight,1001);
 assert.throws(()=>spaceEditFrame(2500,1000),/source_geometry/);
 const {frame}=await prepareSpaceEditFrame(await sharp({create:{width:1800,height:900,channels:3,background:"#52728d"}}).jpeg().toBuffer());
 const painted=await sharp({create:{width:frame.canvasWidth,height:frame.canvasHeight,channels:3,background:"#1d406b"}}).png().toBuffer();
 await assert.rejects(extractSpaceEditFrame(painted,frame),/generation_padding_changed/);
 const wrong=await sharp({create:{width:100,height:100,channels:3,background:"#888888"}}).png().toBuffer();
 await assert.rejects(extractSpaceEditFrame(wrong,frame),/invalid_generation_dimensions/);
 const transparent=await sharp({create:{width:frame.canvasWidth,height:frame.canvasHeight,channels:4,background:{r:136,g:136,b:136,alpha:0}}}).png().toBuffer();
 await assert.rejects(extractSpaceEditFrame(transparent,frame),/generation_transparency/);
 console.log("Space Design odd dimensions, EXIF rotation and fail-closed altered padding checks passed");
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
 // Technical non-musical audio signal for encoder/decoder verification only, not a human narration.
 function voiceFixture(seconds:number){
  const rate=48000,frames=rate*seconds,bytes=Buffer.alloc(44+frames*2);
  bytes.write("RIFF",0);bytes.writeUInt32LE(bytes.length-8,4);bytes.write("WAVEfmt ",8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write("data",36);bytes.writeUInt32LE(frames*2,40);
  for(let i=0;i<frames;i++)bytes.writeInt16LE(Math.round(1800*Math.sin(2*Math.PI*250*i/rate)*(i%12000<5000?1:0)),44+i*2);
  return bytes;
 }
 for(const [id,ratio,duration,hasVoice] of [["residential","16:9",5,false],["room-kitchen","9:16",5,true],["retail","1:1",10,true]] as const){
  const sample=samples.get(id)!;
  const video=await renderSpaceCurtain(sample.original,sample.design,"left",{ratio,duration,...(hasVoice?{narration:voiceFixture(2)}:{})});
  const info=await validateSpaceAnimationVideo(video.bytes,duration,{ratio,narration:hasVoice});
  assert.equal(info.decoded,true);assert.equal(info.hasAudio,hasVoice);
  assert.ok(Math.abs(info.duration-duration)<.1);
  assert.deepEqual({width:info.width,height:info.height},spaceVideoDimensions(ratio));
  console.log("Space Design selected-ratio MP4 passed:",id,ratio,info.width,info.height,info.duration,"audio:",info.hasAudio);
 }
 const testPair=samples.get("residential")!;
 await assert.rejects(renderSpaceCurtain(testPair.original,testPair.design,"left",{ratio:"16:9",duration:5,narration:voiceFixture(6)}),/narration_duration_mismatch/);
 await assert.rejects(renderSpaceCurtain(testPair.original,testPair.design,"left",{ratio:"16:9",duration:5,narration:Buffer.from("not an audio file")}),/invalid_narration_file/);
 for(const duration of [5,10,15,30,60]){
  const timeline=spaceVideoTimeline(duration);
  assert.equal(timeline.duration,duration);assert.equal(spaceVideoProgress(0,duration),0);assert.equal(spaceVideoProgress(duration,duration),1);
  assert.equal(spaceVideoProgress(timeline.offset+timeline.transition/2,duration),.5);
  assert.ok(spaceVoiceFits(duration-.1,duration));assert.equal(spaceVoiceFits(duration+1,duration),false);
 }
 console.log("Space Design timing and invalid/overlong voice rejection checks passed");
 // Actual three-room tour; verify duration, audio and the frame of each ordered room.
 const tourIds=["room-bathroom","residential","room-kitchen"];
 const tour=await renderSpaceTour(tourIds.map(id=>samples.get(id)!),{ratio:"16:9",duration:10,narration:voiceFixture(2)});
 const tourInfo=await validateSpaceAnimationVideo(tour.bytes,10,{ratio:"16:9",narration:true});
 assert.equal(tourInfo.decoded,true);assert.equal(tourInfo.hasAudio,true);assert.equal(tour.scenes.reduce((n,s)=>n+s.frames,0),300);
 const tourPath=join(tmp,"tour.mp4");await writeFile(tourPath,tour.bytes);
 const expectedFrames=await Promise.all(tourIds.map(async id=>sharp(await sharp(samples.get(id)!.design).resize(1920,1080,{fit:"contain",background:"#101827"}).png().toBuffer()).resize(24,24,{fit:"fill"}).removeAlpha().raw().toBuffer()));
 // Compare extracted room images against reference thumbnails; test chronological sequence, not only metadata.
 for(let i=0;i<tour.scenes.length;i++){
  const at=tour.scenes[i].end-.12,framePath=join(tmp,"frame-"+i+".rgb");
  await run(process.env.FFMPEG_PATH||"ffmpeg",["-nostdin","-v","error","-ss",String(at),"-i",tourPath,"-frames:v","1","-vf","scale=24:24","-f","rawvideo","-pix_fmt","rgb24",framePath],{timeout:30000});
  const actual=await readFile(framePath);
  const distances=expectedFrames.map(expected=>actual.reduce((sum,b,j)=>sum+Math.abs(b-expected[j]),0));
  assert.equal(distances.indexOf(Math.min(...distances)),i,"tour room at "+at+" seconds");
 }
 await assert.rejects(renderSpaceTour(Array.from({length:6},()=>samples.get("residential")!),{ratio:"16:9",duration:10}),/invalid_scene_duration/);
 await assert.rejects(renderSpaceTour([{original:samples.get("residential")!.original,design:await sharp({create:{width:200,height:400,channels:3,background:"#fff"}}).png().toBuffer()}],{ratio:"16:9",duration:5}),/mismatched_tour_geometry/);
 console.log("Space Design ordered three-room MP4, whole-video voice, decoded frame order and fail-closed scene timing passed");
 const photo=samples.get("room-kitchen")!.design;
 for(const [id,longEdge] of [["hd",1920],["2k",2560],["4k",3840]] as const){
  const result=await renderSpaceImage(photo,id),m=await sharp(result.bytes).metadata();
  assert.equal(m.format,"jpeg");assert.equal(Math.max(m.width!,m.height!),longEdge);assert.equal(result.method,"standard-resampling");
  await sharp(result.bytes).stats();
  console.log("Space Design image export passed:",id,m.width,m.height);
 }
 const pdf=await renderSpacePresentation({projectTitle:"Mekân Tasarımı",brandName:"Crelavo",spaceType:"Konut / Ticari",area:"Örnek mekânlar",style:"Modern",level:"Orta sınıf",language:"tr"},["residential","room-kitchen","retail"].map(id=>({...samples.get(id)!,label:id})));
 const body=pdf.toString("latin1");assert.ok(body.startsWith("%PDF-1.4"));assert.ok(body.trimEnd().endsWith("%%EOF"));assert.equal((body.match(/\/Type\s*\/Page\b/g)||[]).length,3);assert.match(body,/\/Count 3\b/);
 const xref=Number(body.match(/startxref\n(\d+)\n%%EOF/)?.[1]);assert.equal(body.slice(xref,xref+4),"xref");
 console.log("Space Design 3-page Turkish presentation PDF structure passed");
}finally{await rm(tmp,{recursive:true,force:true});}

