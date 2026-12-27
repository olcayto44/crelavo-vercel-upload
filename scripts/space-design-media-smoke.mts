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
 const modules=["space-design-narration.server.ts","space-design-narration.ts","space-design-edit-frame.server.ts","space-design-transition.server.ts","space-design-video-quality.server.ts","space-design-delivery.ts","space-design-render.server.ts","space-design-pdf.server.ts","space-design-presentation.server.ts","space-design-video-plan.ts","space-design-presenter.server.ts","space-design-presenter.ts","space-design-product.ts","space-design-i18n.ts"];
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
 const {assembleSpaceNarration}=await load("space-design-narration.server.ts");
 const {buildSpaceSpeechPlan}=await load("space-design-narration.ts");
 const {renderSpacePresenter}=await load("space-design-presenter.server.ts");
 const {spacePresenterRect}=await load("space-design-presenter.ts");
 const {validateSpaceAnimationVideo}=await load("space-design-video-quality.server.ts");
 const {renderSpaceImage,renderSpacePlannedImage}=await load("space-design-render.server.ts");
 const {renderSpacePresentation,fitSpacePresentationText}=await load("space-design-presentation.server.ts");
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
 let baseForPresenter:Buffer|undefined;
 for(const [id,ratio,duration,hasVoice] of [["residential","16:9",5,false],["room-kitchen","9:16",5,true],["retail","1:1",10,true]] as const){
  const sample=samples.get(id)!;
  const video=await renderSpaceCurtain(sample.original,sample.design,"left",{ratio,duration,...(hasVoice?{narration:voiceFixture(2)}:{})});
  if(id==="residential")baseForPresenter=video.bytes;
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
 const narration=buildSpaceSpeechPlan("tr",10,[{id:"a",label:"Banyo",text:"Banyo."},{id:"b",label:"Salon",text:"Salon."},{id:"c",label:"Mutfak",text:"Mutfak."}]);
 const assembled=await assembleSpaceNarration(narration,[voiceFixture(1),voiceFixture(2),voiceFixture(1)]);
 assert.equal(assembled.wav.length,44+10*96000);assert.deepEqual(assembled.durations,[1,2,1]);assert.equal(assembled.cues[1].start,narration.segments[1].start);assert.equal(assembled.cues[1].end,narration.segments[1].start+2);
 assert.equal(assembled.wav.subarray(44+96000,44+Math.round(narration.segments[1].start*48000)*2).some(b=>b!==0),false);
 await assert.rejects(assembleSpaceNarration(narration,[voiceFixture(4),voiceFixture(2),voiceFixture(1)]),/scene_speech_duration_mismatch/);
 await assert.rejects(assembleSpaceNarration(narration,[Buffer.from("invalid media"),voiceFixture(2),voiceFixture(1)]),/invalid_scene_speech/);
 const tour=await renderSpaceTour(tourIds.map(id=>samples.get(id)!),{ratio:"16:9",duration:10,narration:assembled.wav,captions:{language:"tr",cues:assembled.cues}});
 assert.equal(tour.subtitles?.srt,assembled.srt);assert.equal(tour.subtitles?.vtt,assembled.vtt);
 const tourInfo=await validateSpaceAnimationVideo(tour.bytes,10,{ratio:"16:9",narration:true});
 assert.equal(tourInfo.decoded,true);assert.equal(tourInfo.hasAudio,true);assert.equal(tour.scenes.reduce((n,s)=>n+s.frames,0),300);
 const tourPath=join(tmp,"tour.mp4");await writeFile(tourPath,tour.bytes);
 const extracted=await run(process.env.FFMPEG_PATH||"ffmpeg",["-nostdin","-v","error","-i",tourPath,"-map","0:s:0","-f","srt","pipe:1"],{timeout:30000});
 assert.match(extracted.stdout,/Banyo\./);assert.match(extracted.stdout,/Salon\./);assert.match(extracted.stdout,/Mutfak\./);
 console.log("Space Design per-scene audio assembly, exact silence padding, subtitle mux and extraction passed");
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
 const presenterPhoto=await sharp({create:{width:240,height:320,channels:3,background:"#e71930"}}).png().toBuffer();
 const layout={position:"top-left",size:"small",useVideoAudio:false} as const;
 const imageVideo=await renderSpacePresenter(baseForPresenter!,{kind:"image",bytes:presenterPhoto,layout},{ratio:"16:9",duration:5});
 assert.equal((await validateSpaceAnimationVideo(imageVideo.bytes,5,{ratio:"16:9",narration:false})).decoded,true);
 assert.equal(imageVideo.presenterEnd,5);
 const rect=spacePresenterRect(240,320,1920,1080,layout);assert.deepEqual(imageVideo.rect,rect);
 async function pixel(bytes:Buffer,time:number,x:number,y:number,id:string){
  const file=join(tmp,id+".mp4"),frame=join(tmp,id+".rgb");await writeFile(file,bytes);
  await run(process.env.FFMPEG_PATH||"ffmpeg",["-nostdin","-v","error","-ss",String(time),"-i",file,"-frames:v","1","-vf","crop=2:2:"+Math.floor(x/2)*2+":"+Math.floor(y/2)*2,"-pix_fmt","rgb24","-f","rawvideo",frame],{timeout:30000});
  const rgb=await readFile(frame);return Array.from(rgb.subarray(0,3))
 }
 const red=await pixel(imageVideo.bytes,4.5,rect.x+rect.width/2,rect.y+rect.height/2,"presenter-image");
 assert.ok(red[0]>180&&red[1]<80&&red[2]<100,"image presenter missing");
 const clipPath=join(tmp,"presenter-clip.mp4");
 // Synthetic colored test clip and non-musical tone, not a real person or customer asset.
 await run(process.env.FFMPEG_PATH||"ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","color=c=0xE71930:s=240x320:r=30:d=2","-f","lavfi","-i","sine=frequency=250:sample_rate=48000:duration=2","-vf","drawbox=x=0:y=0:w=iw:h=ih:color=0x173DE7:t=fill:enable=gte(t\\,1)","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-t","2",clipPath],{timeout:30000});
 const clip=await readFile(clipPath),clipLayout={position:"bottom-right",size:"medium",useVideoAudio:true} as const;
 const clipVideo=await renderSpacePresenter(baseForPresenter!,{kind:"video",bytes:clip,layout:clipLayout},{ratio:"16:9",duration:5});
 const clipInfo=await validateSpaceAnimationVideo(clipVideo.bytes,5,{ratio:"16:9",narration:true});assert.equal(clipInfo.hasAudio,true);assert.ok(Math.abs(clipVideo.presenterEnd-2)<.15);
 const c=clipVideo.rect,x=c.x+c.width/2,y=c.y+c.height/2;
 const during=await pixel(clipVideo.bytes,.5,x,y,"presenter-during"),second=await pixel(clipVideo.bytes,1.5,x,y,"presenter-second"),after=await pixel(clipVideo.bytes,3,x,y,"presenter-after"),background=await pixel(baseForPresenter!,3,x,y,"presenter-base");
 assert.ok(during[0]>180&&during[1]<80&&during[2]<100,"video presenter missing");assert.ok(second[2]>180&&second[0]<80,"presenter frames did not advance");assert.ok(after.reduce((n,z,i)=>n+Math.abs(z-background[i]),0)<45,"short presenter clip not removed");
 const audioPath=join(tmp,"audio-presence.mp4");await writeFile(audioPath,clipVideo.bytes);
 async function audioRms(time:number,id:string){const out=join(tmp,id+".pcm");await run(process.env.FFMPEG_PATH||"ffmpeg",["-nostdin","-v","error","-ss",String(time),"-i",audioPath,"-t","0.4","-map","0:a:0","-ar","48000","-ac","1","-f","s16le",out],{timeout:30000});const pcm=await readFile(out);let energy=0;for(let i=0;i+1<pcm.length;i+=2){const x=pcm.readInt16LE(i);energy+=x*x}return Math.sqrt(energy/(pcm.length/2))}
 assert.ok(await audioRms(.5,"speaker-during")>100,"presenter sound not carried");assert.ok(await audioRms(3,"speaker-after")<20,"presenter sound did not end");
 await assert.rejects(renderSpacePresenter(baseForPresenter!,{kind:"image",bytes:presenterPhoto,layout:{...layout,useVideoAudio:true}},{ratio:"16:9",duration:5}),/invalid_presenter_audio/);
 await assert.rejects(renderSpacePresenter(baseForPresenter!,{kind:"video",bytes:Buffer.from("invalid video"),layout:clipLayout},{ratio:"16:9",duration:5}),/invalid_presenter_video/);
 await assert.rejects(renderSpaceTour([samples.get("residential")!],{ratio:"16:9",duration:5,narration:voiceFixture(2),presenter:{kind:"video",bytes:clip,layout:clipLayout}}),/ambiguous_presenter_audio/);
 console.log("Space Design photo and moving video presenter overlay, original clip sound, short clip disappearance and audio conflict checks passed");
 const photo=samples.get("room-kitchen")!.design;
 for(const [id,longEdge] of [["hd",1920],["2k",2560],["4k",3840]] as const){
  const result=await renderSpaceImage(photo,id),m=await sharp(result.bytes).metadata();
  assert.equal(m.format,"jpeg");assert.equal(Math.max(m.width!,m.height!),longEdge);assert.equal(result.method,"standard-resampling");
  await sharp(result.bytes).stats();
  console.log("Space Design image export passed:",id,m.width,m.height);
 }
 const {resolveSpaceDelivery}=await load("space-design-product.ts");
 for(const [resolution,longEdge] of [["HD",1920],["2K",2560],["4K",3840]] as const){
  for(const imageFormat of ["PNG","JPG"] as const){
   const result=await renderSpacePlannedImage(photo,resolveSpaceDelivery({output:"views",resolution,imageFormat}));
   const m=await sharp(result.bytes).metadata();
   assert.equal(m.format,imageFormat==="PNG"?"png":"jpeg");
   assert.equal(result.mime,imageFormat==="PNG"?"image/png":"image/jpeg");
   assert.equal(Math.max(m.width!,m.height!),longEdge);
   await sharp(result.bytes).stats();
  }
 }
 const portraitResult=await renderSpacePlannedImage(rotated,resolveSpaceDelivery({output:"single",resolution:"4K",imageFormat:"PNG"}));
 const portraitMeta=await sharp(portraitResult.bytes).metadata();
 assert.equal(portraitMeta.height,3840);assert.equal(portraitMeta.width,Math.round(703/1001*3840));
 assert.throws(()=>renderSpacePlannedImage(photo,resolveSpaceDelivery({output:"presentation"})),/Invalid still image plan/);
 assert.throws(()=>renderSpacePlannedImage(photo,resolveSpaceDelivery({output:"video"})),/Invalid still image plan/);
 await assert.rejects(renderSpaceImage(photo,"hd","WEBP"),/Invalid image export/);
 console.log("Space Design PNG/JPG plan-driven exports at all three resolutions passed");
 const pdf=await renderSpacePresentation({projectTitle:"Mekân Tasarımı",brandName:"Crelavo",spaceType:"Konut / Ticari",area:"Örnek mekânlar",style:"Modern",level:"Orta sınıf",language:"tr"},["residential","room-kitchen","retail"].map(id=>({...samples.get(id)!,label:id})));
 const body=pdf.toString("latin1");assert.ok(body.startsWith("%PDF-1.4"));assert.ok(body.trimEnd().endsWith("%%EOF"));assert.equal((body.match(/\/Type\s*\/Page\b/g)||[]).length,3);assert.match(body,/\/Count 3\b/);
 const xref=Number(body.match(/startxref\n(\d+)\n%%EOF/)?.[1]);assert.equal(body.slice(xref,xref+4),"xref");
 console.log("Space Design 3-page Turkish presentation PDF structure passed");
 // Longer localized headings must stay inside the PDF text region and never overlap the logo.
 const longTitles=["Long property presentation ".repeat(6),"Çok uzun mekân tasarımı ".repeat(6),"Präsentationspaket".repeat(8),"Présentation du projet ".repeat(6),"Presentación del espacio ".repeat(6),"تصميم المساحة والعرض التقديمي ".repeat(6),"空间设计与项目演示文稿".repeat(12)];
 for(const [index,language] of ["en","tr","de","fr","es","ar","zh"].entries()){
  const title=longTitles[index].slice(0,120);
  for(const [value,width,height,font] of [[title,1360,85,"sans bold 42"],[title,1360,45,"sans 26"],[title.repeat(3),1626,69,"sans 24"]] as const){
   const fitted=await fitSpacePresentationText(value,width,height,font,language==="ar");
   assert(fitted&&fitted.width<=width&&fitted.height<=height,language+" presentation text overflow");
   assert((await sharp(fitted.input).stats()).channels[3].max>0,language+" blank presentation text");
  }
  const longPdf=await renderSpacePresentation({projectTitle:title,brandName:"Crelavo & <Demo>",spaceType:title,area:title,style:title,level:title,language},[{...samples.get("residential")!,label:title}],samples.get("room-kitchen")!.design);
  assert(longPdf.toString("latin1").includes("/Count 1"));
 }
 console.log("Space Design 7 localized PDF presentation layout and logo isolation checks passed");
}finally{await rm(tmp,{recursive:true,force:true});}

