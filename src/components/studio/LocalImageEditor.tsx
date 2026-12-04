"use client";
import {fetchVerifiedLibraryBlob} from "@/lib/studio-image-library-download";
import {fetchStabilityPilotBlob,stabilityPilotOps,type StabilityPilotOp} from "@/lib/studio-stability-pilot-download";
import { useEffect, useRef, useState } from "react";
import {supabaseBrowser} from "@/lib/supabase";
import {encodeImageProject,decodeImageProject} from "@/lib/studio-local-image-project";
import {retainedImageLayerIds,imageDecodeBudget} from "@/lib/studio-image-layer-budget";
import ImageLibraryProductionPanel from "./ImageLibraryProductionPanel";
import {listCloudImageProjects,saveCloudImageProject,openCloudImageProject,type CloudImageSnapshot} from "@/lib/studio-cloud-image-project";

type ImageRatio = "original" | "1:1" | "16:9" | "9:16" | "4:5";
type ImageLayer={id:string;name:string;x:number;y:number;size:number;opacity:number;visible:boolean};
const maxSourceBytes = 25_000_000;
const ratioValues: Record<Exclude<ImageRatio,"original">,number> = {"1:1":1,"16:9":16/9,"9:16":9/16,"4:5":4/5};

function adjustedCrop(sourceWidth:number,sourceHeight:number,ratio:ImageRatio,rotated:boolean){
 const goal = ratio==="original" ? (rotated?sourceHeight/sourceWidth:sourceWidth/sourceHeight) : ratioValues[ratio];
 // The output ratio reflects the image *after* rotation.
 const sourceRatio=rotated?1/goal:goal;
 let width=sourceWidth,height=sourceHeight;
 if(width/height>sourceRatio)width=height*sourceRatio;
 else height=width/sourceRatio;
 return {x:(sourceWidth-width)/2,y:(sourceHeight-height)/2,width,height};
}
export default function LocalImageEditor({cloudEnabled=false,libraryEnabled=false,libraryQuoteEnabled=false}:{cloudEnabled?:boolean;libraryEnabled?:boolean;libraryQuoteEnabled?:boolean}={}){
  const [studioReturnCategory,setStudioReturnCategory]=useState("image");
  useEffect(()=>{
    const candidate=new URLSearchParams(window.location.search).get("studioCategory");
    if(candidate&&["image","brand_kit","visual_clone","virtual_model_studio"].includes(candidate))setStudioReturnCategory(candidate);
  },[]);
 const canvas=useRef<HTMLCanvasElement>(null);
 const picker=useRef<HTMLInputElement>(null),projectPicker=useRef<HTMLInputElement>(null);
 const originalFile=useRef<File|null>(null),layerFiles=useRef(new Map<string,File>());
 const bitmap=useRef<ImageBitmap|null>(null);
 const alive=useRef(true),sourceEpoch=useRef(0),layerLock=useRef(false),sourcePending=useRef(false);
 const [loading,setLoading]=useState(false);
 const [cloudBusy,setCloudBusy]=useState(false),[cloudRows,setCloudRows]=useState<CloudImageSnapshot[]>([]),[cloudSelection,setCloudSelection]=useState("");
 const cloudLock=useRef(false),cloudOwner=useRef<string|null>(null),authOwner=useRef<string|null>(null);
 const cloudProject=useRef<{owner:string;category:string;projectId:string}|null>(null);
 const [cloudRevision,setCloudRevision]=useState<number|null>(null);
 const [filename,setFilename]=useState("");
 const [status,setStatus]=useState("Choose an image. It stays in your browser.");
 const [rotation,setRotation]=useState(0);
 const [flipped,setFlipped]=useState(false);
 const [brightness,setBrightness]=useState(100);
 const [contrast,setContrast]=useState(100);
 const [saturation,setSaturation]=useState(100);
 const [ratio,setRatio]=useState<ImageRatio>("original");
 const [compare,setCompare]=useState(false);
 const [dragOver,setDragOver]=useState(false);
 const [ready,setReady]=useState(false);
 const [sourceVersion,setSourceVersion]=useState(0),[format,setFormat]=useState<"png"|"jpeg"|"webp">("png"),[resolution,setResolution]=useState(2048),[overlay,setOverlay]=useState(""),[overlayColor,setOverlayColor]=useState("#ffffff"),[overlaySize,setOverlaySize]=useState(5);
 const layerImages=useRef(new Map<string,ImageBitmap>()),layerHistory=useRef<ImageLayer[][]>([]),layerFuture=useRef<ImageLayer[][]>([]);
 const [layers,setLayers]=useState<ImageLayer[]>([]),[background,setBackground]=useState("transparent"),[layerHistoryTick,setLayerHistoryTick]=useState(0);
 const [mediaTray,setMediaTray]=useState<{id:string;name:string;url:string;eligible:boolean}[]>([]);
 type LibraryImage={itemId:string;version:number;mediaId:string;name:string;kind:string;mime:string;bytes:number};
 const [libraryRows,setLibraryRows]=useState<LibraryImage[]>([]),[librarySelection,setLibrarySelection]=useState(""),[libraryBusy,setLibraryBusy]=useState(false);
 const libraryLock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;sourceEpoch.current++;bitmap.current?.close();bitmap.current=null;for(const image of layerImages.current.values())image.close();layerImages.current.clear();layerFiles.current.clear();originalFile.current=null;};},[]);
 function clearLayers(){for(const image of layerImages.current.values())image.close();layerImages.current.clear();layerFiles.current.clear();layerHistory.current=[];layerFuture.current=[];setLayers([]);setLayerHistoryTick(v=>v+1);}
 function releaseUnusedLayers(next:ImageLayer[]){const retained=retainedImageLayerIds(next,layerHistory.current,layerFuture.current);for(const [id,image] of layerImages.current)if(!retained.has(id)){image.close();layerImages.current.delete(id);layerFiles.current.delete(id);}}
 function updateLayers(next:ImageLayer[]){layerHistory.current.push(layers.map(l=>({...l})));if(layerHistory.current.length>30)layerHistory.current.shift();layerFuture.current=[];releaseUnusedLayers(next);setLayers(next);setLayerHistoryTick(v=>v+1);}
 function undoLayer(){const previous=layerHistory.current.pop();if(!previous)return;layerFuture.current.push(layers.map(l=>({...l})));setLayers(previous);setLayerHistoryTick(v=>v+1);}
 function redoLayer(){const next=layerFuture.current.pop();if(!next)return;layerHistory.current.push(layers.map(l=>({...l})));setLayers(next);setLayerHistoryTick(v=>v+1);}
 function updateLayer(id:string,patch:Partial<ImageLayer>){updateLayers(layers.map(l=>l.id===id?{...l,...patch}:l));}
 function moveLayer(id:string,delta:number){const i=layers.findIndex(l=>l.id===id),next=i+delta;if(i<0||next<0||next>=layers.length)return;const copy=[...layers];[copy[i],copy[next]]=[copy[next],copy[i]];updateLayers(copy);}
 async function addLayer(file:File|null,verifiedOwner?:string){
  if(!file||!ready||sourcePending.current||layerLock.current||layers.length>=8||layerImages.current.size>=30)return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size<1||file.size>maxSourceBytes){setStatus("Choose a PNG, JPEG or WebP image under 25 MB.");return;}
  const epoch=sourceEpoch.current;layerLock.current=true;setLoading(true);
  const historyAtStart=layerHistory.current.length,layerSnapshot=layers;
  let img:ImageBitmap|null=null;
  try{
   img=await createImageBitmap(file);
   if(!alive.current||epoch!==sourceEpoch.current||sourcePending.current||layerHistory.current.length!==historyAtStart)return;
   if(verifiedOwner){const auth=await supabaseBrowser().auth.getUser();if(auth.error||auth.data.user?.id!==verifiedOwner||authOwner.current!==verifiedOwner||!alive.current||epoch!==sourceEpoch.current)return;cloudOwner.current=verifiedOwner;}
   const retainedPixels=Array.from(layerImages.current.values()).reduce((n,asset)=>n+asset.width*asset.height,0);
   const sourcePixels=bitmap.current?bitmap.current.width*bitmap.current.height:0;
   if(!imageDecodeBudget(sourcePixels,retainedPixels,img.width*img.height))throw Error("Layer memory limit");
   const id=crypto.randomUUID();layerImages.current.set(id,img);layerFiles.current.set(id,file);img=null;
   updateLayers([...layerSnapshot,{id,name:file.name.slice(0,80),x:50,y:50,size:40,opacity:100,visible:true}]);setStatus("Image layer added.");
  }catch{if(alive.current&&epoch===sourceEpoch.current)setStatus("Layer could not be loaded. Image or editor memory limit may be exceeded.");}
  finally{img?.close();layerLock.current=false;if(alive.current&&!sourcePending.current)setLoading(false);}
 }
 useEffect(()=>{
  if(!ready){setMediaTray([]);return;}
  const entries=[...(originalFile.current?[{id:"source",file:originalFile.current}]:[]),...Array.from(layerFiles.current,([id,file])=>({id,file}))];
  const seen=new Set<File>();const rows=entries.filter(e=>{if(seen.has(e.file))return false;seen.add(e.file);return true;}).map(e=>({id:e.id,name:e.file.name.slice(0,80)||"Image",url:URL.createObjectURL(e.file),eligible:["image/png","image/jpeg","image/webp"].includes(e.file.type)&&(e.id==="source"?!!bitmap.current&&bitmap.current.width*bitmap.current.height<=16000000:true)}));
  setMediaTray(rows);return()=>{for(const row of rows)URL.revokeObjectURL(row.url);};
 },[ready,sourceVersion,layerHistoryTick]);
 async function loadFile(file:File|null,expectedEpoch?:number,verifiedOwner?:string){
  if(!file||!alive.current||expectedEpoch!==undefined&&sourceEpoch.current!==expectedEpoch)return;
  if(!["image/png","image/jpeg","image/webp","image/gif","image/avif"].includes(file.type)||file.size<1||file.size>maxSourceBytes){setStatus("Use a supported image file smaller than 25 MB.");return;}
  const epoch=++sourceEpoch.current;sourcePending.current=true;setLoading(true);
  let image:ImageBitmap|null=null;
  try{
   image=await createImageBitmap(file);
   if(!alive.current||epoch!==sourceEpoch.current)return;
   if(image.width*image.height>70_000_000){setStatus("Image dimensions are too large.");return;}
   if(verifiedOwner){const auth=await supabaseBrowser().auth.getUser();if(auth.error||auth.data.user?.id!==verifiedOwner||authOwner.current!==verifiedOwner||!alive.current||epoch!==sourceEpoch.current)return;}
   cloudOwner.current=verifiedOwner||null;cloudProject.current=null;setCloudRevision(null);
   bitmap.current?.close();bitmap.current=image;originalFile.current=file;image=null;clearLayers();setBackground("transparent");
   setFilename(file.name.slice(0,120));setSourceVersion(v=>v+1);setOverlay("");
   setRotation(0);setFlipped(false);setBrightness(100);setContrast(100);setSaturation(100);setRatio("original");setCompare(false);setReady(true);
   setStatus("Image loaded. All edits are local and do not spend AI credits.");
  }catch{if(alive.current&&epoch===sourceEpoch.current)setStatus("This image could not be decoded in your browser.");}
  finally{image?.close();if(alive.current&&epoch===sourceEpoch.current){sourcePending.current=false;setLoading(layerLock.current);}}
 }

 useEffect(()=>{
  const image=bitmap.current,output=canvas.current;
  if(!image||!output)return;
  const rotated=!compare&&rotation%180!==0;
  const crop=adjustedCrop(image.width,image.height,ratio,rotated);
  const intendedWidth=rotated?crop.height:crop.width;
  const intendedHeight=rotated?crop.width:crop.height;
  const scale=Math.min(2,resolution/Math.max(intendedWidth,intendedHeight));
  const width=Math.max(1,Math.round(intendedWidth*scale));
  const height=Math.max(1,Math.round(intendedHeight*scale));
  output.width=width;output.height=height;
  const ctx=output.getContext("2d",{alpha:true});if(!ctx)return;
  ctx.clearRect(0,0,width,height);if(background!=="transparent"&&!compare){ctx.fillStyle=background;ctx.fillRect(0,0,width,height);}
  ctx.save();ctx.translate(width/2,height/2);ctx.rotate((compare?0:rotation)*Math.PI/180);
  ctx.scale(!compare&&flipped?-1:1,1);
  ctx.filter=compare?"none":`brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
  const drawW=crop.width*scale,drawH=crop.height*scale;
  ctx.drawImage(image,crop.x,crop.y,crop.width,crop.height,-drawW/2,-drawH/2,drawW,drawH);
  ctx.restore();
  if(!compare){for(const layer of layers){const asset=layerImages.current.get(layer.id);if(!asset||!layer.visible)continue;const w=width*layer.size/100,h=w*asset.height/asset.width;ctx.save();ctx.globalAlpha=layer.opacity/100;ctx.filter="none";ctx.drawImage(asset,width*layer.x/100-w/2,height*layer.y/100-h/2,w,h);ctx.restore();}}
  if(!compare&&overlay.trim()){ctx.save();ctx.filter="none";ctx.fillStyle=overlayColor;ctx.font="600 "+Math.max(12,Math.round(width*overlaySize/100))+"px Arial";ctx.textAlign="center";ctx.textBaseline="bottom";ctx.shadowColor="rgba(0,0,0,.6)";ctx.shadowBlur=5;ctx.fillText(overlay.trim(),width/2,height*.94,width*.92);ctx.restore();}
 },[rotation,flipped,brightness,contrast,saturation,ratio,compare,ready,sourceVersion,resolution,overlay,overlayColor,overlaySize,layers,background]);
 useEffect(()=>{
  const params=new URLSearchParams(location.search),job=params.get("stageJob"),step=params.get("stageStep");
  if(params.has("stabilityPilot")||!job||!step)return;let active=true;const epoch=sourceEpoch.current,controller=new AbortController(),sb=supabaseBrowser();
  void (async()=>{
   const auth=await sb.auth.getUser(),owner=auth.data.user?.id;
   if(!active||auth.error||!owner)return;
   const {data}=await sb.auth.getSession();if(!active||data.session?.user.id!==owner)return;
   const res=await fetch("/api/studio/stage-jobs?jobId="+encodeURIComponent(job)+"&download="+encodeURIComponent(step),{headers:{Authorization:"Bearer "+data.session.access_token},cache:"no-store",signal:controller.signal});
   if(!res.ok||!res.body)throw Error("Stage artifact not ready");
   const mime=res.headers.get("content-type")?.split(";")[0].trim()||"";
   if(!["image/png","image/jpeg","image/webp"].includes(mime))throw Error("Invalid stage image");
   const reader=res.body.getReader(),chunks:Uint8Array<ArrayBuffer>[]=[];let size=0;
   try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>maxSourceBytes)throw Error("Stage image too large");chunks.push(new Uint8Array(next.value));}}finally{await reader.cancel().catch(()=>{});}
   const latest=await sb.auth.getUser();
   if(!active||latest.error||latest.data.user?.id!==owner||epoch!==sourceEpoch.current)return;
   await loadFile(new File(chunks,"crelavo-stage-"+step+"."+(mime==="image/jpeg"?"jpg":mime.split("/")[1]),{type:mime}),epoch,owner);
  })().catch(()=>{if(active&&epoch===sourceEpoch.current)setStatus("The saved production could not be loaded.");});
  return()=>{active=false;controller.abort();};
 },[]);
 useEffect(()=>{
  const params=new URLSearchParams(location.search),op=params.get("stabilityPilot") as StabilityPilotOp|null;
  if(!op||!stabilityPilotOps.includes(op)||params.has("stageJob"))return;
  let active=true;const epoch=sourceEpoch.current,controller=new AbortController(),sb=supabaseBrowser();
  void(async()=>{
   const auth=await sb.auth.getUser(),owner=auth.data.user?.id;if(!active||auth.error||!owner)throw Error("Test sign-in required");
   const session=await sb.auth.getSession();if(!active||session.data.session?.user.id!==owner)throw Error("Test session changed");
   const result=await fetchStabilityPilotBlob(op,session.data.session.access_token,controller.signal);
   const decoded=await createImageBitmap(result.blob);try{if(decoded.width!==result.width||decoded.height!==result.height)throw Error("Pilot geometry mismatch");}finally{decoded.close();}
   const latest=await sb.auth.getUser();if(!active||latest.error||latest.data.user?.id!==owner||authOwner.current!==owner||epoch!==sourceEpoch.current)return;
   await loadFile(new File([result.blob],"stability-test-"+op+".png",{type:"image/png"}),epoch,owner);
  })().catch(()=>{if(active&&epoch===sourceEpoch.current)setStatus("Isolated Stability test output unavailable. No AI or credit operation was started.");});
  return()=>{active=false;controller.abort();};
 },[]);
 function editableProjectBlob(){
  if(!ready||loading||compare||!originalFile.current)throw Error("Image unavailable");
   const source=originalFile.current,files=layers.map(l=>{const f=layerFiles.current.get(l.id);if(!f)throw Error("Layer missing");return f;});
   const pixels=(bitmap.current?bitmap.current.width*bitmap.current.height:0)+layers.reduce((n,l)=>{const img=layerImages.current.get(l.id);if(!img)throw Error("Layer missing");return n+img.width*img.height;},0);
   if(pixels>80000000)throw Error("Project dimensions");
   const asset=(f:File)=>({name:f.name.slice(0,120)||"image",mime:f.type,bytes:f.size});
   const project=encodeImageProject({version:1,source:asset(source),settings:{rotation,flipped,brightness,contrast,saturation,ratio,format,resolution,overlay,overlayColor,overlaySize,background},layers:layers.map((l,i)=>({...l,asset:asset(files[i])}))},source,files);
   return project;
 }
 function saveEditableProject(){
  try{const project=editableProjectBlob();
   const url=URL.createObjectURL(project),link=document.createElement("a");link.href=url;link.download="crelavo-"+(filename.replace(/\.[^.]+$/,"").replace(/[^a-z0-9_-]/gi,"-").slice(0,55)||"image")+".crelavoimg";document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
   setStatus("Editable project downloaded. Keep it private; it includes the original images and layers.");
  }catch{setStatus("Could not save project. Limit: 75 MB and 80 million total pixels.");}
 }
 async function reopenEditableProject(file:File|null,expectedOwner?:string,projectId?:string,revision?:number){
  if(!file||!alive.current||sourcePending.current||layerLock.current)return;
  if(ready&&!window.confirm("Replace the current editor project? Save it first if needed."))return;
  const epoch=++sourceEpoch.current;sourcePending.current=true;setLoading(true);
  let sourceBitmap:ImageBitmap|null=null;const decodedLayers=new Map<string,ImageBitmap>();
  try{
   const p=await decodeImageProject(file),m=p.manifest;
   if(!alive.current||epoch!==sourceEpoch.current)return;
   sourceBitmap=await createImageBitmap(p.source);
   let pixels=sourceBitmap.width*sourceBitmap.height;
   if(pixels>70000000)throw Error("Source dimensions");
   for(let i=0;i<m.layers.length;i++){
    if(!alive.current||epoch!==sourceEpoch.current)return;
    const image=await createImageBitmap(p.layers[i]);decodedLayers.set(m.layers[i].id,image);pixels+=image.width*image.height;
    if(image.width*image.height>16000000||pixels>80000000)throw Error("Project dimensions");
   }
   if(expectedOwner){const auth=await supabaseBrowser().auth.getUser();if(auth.error||auth.data.user?.id!==expectedOwner||authOwner.current!==expectedOwner)throw Error("Session changed");}
   if(!alive.current||epoch!==sourceEpoch.current)return;
   cloudOwner.current=expectedOwner||null;
   cloudProject.current=expectedOwner&&projectId?{owner:expectedOwner,category:studioReturnCategory,projectId}:null;setCloudRevision(revision??null);
   bitmap.current?.close();bitmap.current=sourceBitmap;sourceBitmap=null;
   originalFile.current=new File([p.source],m.source.name,{type:m.source.mime});
   clearLayers();
   for(let i=0;i<m.layers.length;i++){const l=m.layers[i];layerImages.current.set(l.id,decodedLayers.get(l.id)!);decodedLayers.delete(l.id);layerFiles.current.set(l.id,new File([p.layers[i]],l.asset.name,{type:l.asset.mime}));}
   setLayers(m.layers.map(({asset,...l})=>l));setFilename(m.source.name);setSourceVersion(v=>v+1);const a=m.settings;
   setRotation(a.rotation);setFlipped(a.flipped);setBrightness(a.brightness);setContrast(a.contrast);setSaturation(a.saturation);setRatio(a.ratio);setFormat(a.format);setResolution(a.resolution);setOverlay(a.overlay);setOverlayColor(a.overlayColor);setOverlaySize(a.overlaySize);setBackground(a.background);setCompare(false);setReady(true);
   setStatus("Editable project reopened with original images and layers. Undo history starts fresh.");
  }catch{if(alive.current&&epoch===sourceEpoch.current)setStatus("Invalid or oversized project. Existing editor project kept.");}
  finally{sourceBitmap?.close();for(const image of decodedLayers.values())image.close();if(alive.current&&epoch===sourceEpoch.current){sourcePending.current=false;setLoading(layerLock.current);}}
 }
 useEffect(()=>{
  if(!cloudEnabled&&!libraryEnabled&&!new URLSearchParams(location.search).has("stageJob")&&!new URLSearchParams(location.search).has("stabilityPilot"))return;
  const sb=supabaseBrowser();const {data:{subscription}}=sb.auth.onAuthStateChange((_event,session)=>{
   const next=session?.user.id||null;
   if(authOwner.current!==next){authOwner.current=next;setCloudRows([]);setCloudSelection("");setLibraryRows([]);setLibrarySelection("");if(cloudOwner.current&&cloudOwner.current!==next){sourceEpoch.current++;cloudOwner.current=null;cloudProject.current=null;setCloudRevision(null);sourcePending.current=false;bitmap.current?.close();bitmap.current=null;originalFile.current=null;clearLayers();setReady(false);setMediaTray([]);setLoading(false);setFilename("");setOverlay("");setStatus("Cloud project closed because the account changed.");}}
  });return()=>subscription.unsubscribe();
 },[cloudEnabled,libraryEnabled]);
 async function libraryAction(mode:"list"|"source"|"layer"){
  if(!libraryEnabled||libraryLock.current||loading||cloudBusy)return;
  libraryLock.current=true;setLibraryBusy(true);const epoch=sourceEpoch.current;
  try{
   const sb=supabaseBrowser(),auth=await sb.auth.getUser(),owner=auth.data.user?.id,session=await sb.auth.getSession();
   if(auth.error||!owner||authOwner.current!==owner||session.data.session?.user.id!==owner)throw Error("Sign in to the test account.");
   const options={headers:{Authorization:"Bearer "+session.data.session.access_token},cache:"no-store" as const,signal:AbortSignal.timeout(45000)};
   if(mode==="list"){const res=await fetch("/api/studio/image-library",options),data=await res.json();if(!res.ok||!data.ok||!Array.isArray(data.items))throw Error("Library unavailable.");if(alive.current&&authOwner.current===owner)setLibraryRows(data.items);return;}
   const selected=libraryRows.find(r=>r.itemId+":"+r.version+":"+r.mediaId===librarySelection);if(!selected)throw Error("Select a verified image.");
   if(mode==="source"&&ready&&!window.confirm("Replace the current source and layers?"))return;
   const query=new URLSearchParams({item:selected.itemId,version:String(selected.version),media:selected.mediaId}),download=await fetchVerifiedLibraryBlob(query,owner,selected.mediaId,options,{bytes:selected.bytes,mime:selected.mime});
   const latest=await sb.auth.getUser();if(download.bytes>maxSourceBytes||!alive.current||epoch!==sourceEpoch.current||latest.error||latest.data.user?.id!==owner||authOwner.current!==owner)throw Error("Project or session changed.");
   const file=new File([download.blob],selected.name.slice(0,100)+"."+ (selected.mime==="image/jpeg"?"jpg":selected.mime.split("/")[1]),{type:selected.mime});
   if(mode==="source")await loadFile(file,epoch,owner);else await addLayer(file,owner);
  }catch(e){if(alive.current)setStatus(e instanceof Error?e.message:"Library unavailable.");}finally{libraryLock.current=false;if(alive.current)setLibraryBusy(false);}
 }
 async function cloudAction(mode:"list"|"save"|"open"){
  if(!cloudEnabled||cloudLock.current||loading)return;
  cloudLock.current=true;setCloudBusy(true);const epoch=sourceEpoch.current;
  try{
   const auth=await supabaseBrowser().auth.getUser(),owner=auth.data.user?.id;
   if(auth.error||!owner||authOwner.current!==owner)throw Error("Sign in to the test account.");
   if(mode==="save"){
    if(!alive.current||epoch!==sourceEpoch.current)throw Error("Project changed");
    const current=cloudProject.current,existing=current?.owner===owner&&current.category===studioReturnCategory?current.projectId:undefined;
    if(!window.confirm(existing?"Save a new private revision of this project?":"Save a private cloud copy of this project, including original media?"))return;
    const saved=await saveCloudImageProject(studioReturnCategory,owner,filename,editableProjectBlob(),existing);
    if(alive.current&&authOwner.current===owner&&epoch===sourceEpoch.current){cloudProject.current={owner,category:studioReturnCategory,projectId:saved.projectId};setCloudRevision(saved.revision);setCloudSelection(saved.id);setStatus("Verified cloud revision "+saved.revision+" saved.");}
   }
   if(mode==="open"){const file=await openCloudImageProject(studioReturnCategory,owner,cloudSelection);if(!alive.current||authOwner.current!==owner||epoch!==sourceEpoch.current)throw Error("Project or session changed");await reopenEditableProject(file.file,owner,file.projectId,file.revision);}
   const rows=await listCloudImageProjects(studioReturnCategory,owner);if(alive.current&&authOwner.current===owner)setCloudRows(rows);
  }catch(e){if(alive.current)setStatus(e instanceof Error?e.message:"Cloud project unavailable.");}finally{cloudLock.current=false;if(alive.current)setCloudBusy(false);}
 }
 function exportImage(){
  const output=canvas.current;if(!output||!ready||loading||compare||sourcePending.current||layerLock.current)return;
  const exportCanvas=format==="jpeg"?document.createElement("canvas"):output;if(format==="jpeg"){exportCanvas.width=output.width;exportCanvas.height=output.height;const ctx=exportCanvas.getContext("2d");if(!ctx)return;ctx.fillStyle="#fff";ctx.fillRect(0,0,exportCanvas.width,exportCanvas.height);ctx.drawImage(output,0,0);}
  const epoch=sourceEpoch.current;
  exportCanvas.toBlob(blob=>{
   if(!alive.current||epoch!==sourceEpoch.current)return;
   if(!blob){setStatus("Could not export this image.");return;}
   const url=URL.createObjectURL(blob);
   const link=document.createElement("a");link.href=url;
   link.download="crelavo-edited-"+(filename.replace(/\.[^.]+$/,"").replace(/[^a-z0-9_-]/gi,"-").slice(0,55)||"image")+"."+(format==="jpeg"?"jpg":format);
   document.body.append(link);link.click();link.remove();
   window.setTimeout(()=>URL.revokeObjectURL(url),1000);
   setStatus("Edited "+format.toUpperCase()+" ready. No server upload or charge.");
  },"image/"+format,.95);
 }
 const reset=()=>{
  setRotation(0);setFlipped(false);setBrightness(100);setContrast(100);setSaturation(100);setRatio("original");setCompare(false);setOverlay("");setOverlayColor("#ffffff");setOverlaySize(5);setResolution(2048);setBackground("transparent");updateLayers([]);
 };
 return <section className="studio-compact-image-editor" style={{minHeight:"100%",background:"#120e1b",color:"#f4eefe",padding:"12px 16px",maxWidth:1250,margin:"0 auto",fontFamily:"Inter,system-ui,sans-serif"}}>

  <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
   <div><a href={"/dashboard/studio-v2?category="+encodeURIComponent(studioReturnCategory)+"&uiLang=en"} style={{display:"inline-block",color:"#dec8f5",fontSize:12,marginBottom:6}}>← Back to Studio V2</a><h1 style={{fontSize:18,margin:"0 0 4px"}}>Image Editor</h1><p style={{fontSize:12,color:"#b9accb",margin:0}}>Rotate, flip, center crop, adjust color, add text, resize and export PNG/JPG/WebP. Local editor.</p></div>
   <label style={{background:"#7134b8",padding:"9px 14px",borderRadius:9,cursor:"pointer"}}>+ Add image
    <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden aria-label="Select local image" onChange={e=>{void loadFile(e.target.files?.[0]||null);e.currentTarget.value=""}}/>
   </label>
  </header>
  <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}><input ref={projectPicker} hidden type="file" accept=".crelavoimg" aria-label="Open editable image project" onChange={e=>{void reopenEditableProject(e.target.files?.[0]||null);e.currentTarget.value="";}}/><button type="button" disabled={loading} onClick={()=>projectPicker.current?.click()}>Open project</button><button type="button" disabled={!ready||loading||compare} onClick={saveEditableProject}>Save editable project</button><small style={{alignSelf:"center"}}>Local project file · max 75 MB · includes original media</small></div>
  {cloudEnabled&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}><button type="button" disabled={loading||cloudBusy||!ready||compare} onClick={()=>void cloudAction("save")}>{cloudRevision===null?"Save private cloud copy (test)":"Save new cloud revision (test)"}</button><button type="button" disabled={loading||cloudBusy} onClick={()=>void cloudAction("list")}>Refresh cloud projects</button><select aria-label="Saved cloud projects" disabled={loading||cloudBusy} value={cloudSelection} onChange={e=>setCloudSelection(e.target.value)}><option value="">Select cloud copy</option>{cloudRows.map(r=><option key={r.id} value={r.id}>{r.title} · v{r.revision} · {new Date(r.created_at).toLocaleString()}</option>)}</select><button type="button" disabled={loading||cloudBusy||!cloudSelection} onClick={()=>void cloudAction("open")}>Open cloud copy</button>{cloudRevision!==null&&<small>Current cloud revision: {cloudRevision}</small>}</div>}
  {libraryEnabled&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}><button type="button" disabled={loading||libraryBusy||cloudBusy} onClick={()=>void libraryAction("list")}>Refresh approved image library</button><select aria-label="Approved library image" disabled={loading||libraryBusy} value={librarySelection} onChange={e=>setLibrarySelection(e.target.value)}><option value="">Select character, object or style</option>{libraryRows.map(r=><option key={r.itemId+":"+r.version+":"+r.mediaId} value={r.itemId+":"+r.version+":"+r.mediaId}>{r.name} · {r.kind} · v{r.version}</option>)}</select><button type="button" disabled={loading||libraryBusy||!librarySelection} onClick={()=>void libraryAction("source")}>Use as source</button><button type="button" disabled={loading||libraryBusy||!ready||layers.length>=8||!librarySelection} onClick={()=>void libraryAction("layer")}>Add as layer</button><small>Approved private images only · no AI call</small></div>}
  {libraryEnabled&&libraryQuoteEnabled&&libraryRows.filter(r=>r.itemId+":"+r.version+":"+r.mediaId===librarySelection).map(r=><ImageLibraryProductionPanel key={studioReturnCategory+":"+librarySelection} reference={r} category={studioReturnCategory}/>)}
  <p role="status" style={{color:"#c2aadb",fontSize:12}}>{status}</p>
  <div className="image-editor-main">
   <div className={"image-editor-dropzone"+(dragOver?" dragging":"")} onDragOver={e=>{e.preventDefault();setDragOver(true)}} onDragLeave={e=>{e.preventDefault();setDragOver(false)}} onDrop={e=>{e.preventDefault();setDragOver(false);void loadFile(e.dataTransfer.files?.[0]||null)}} style={{background:"#0a0711",border:"1px solid #4b365d",borderRadius:11,padding:8,minHeight:195,display:"grid",placeItems:"center",minWidth:0}}>
    {ready?<canvas ref={canvas} style={{maxWidth:"100%",maxHeight:"55vh",objectFit:"contain"}} aria-label="Image preview"/>:<div className="image-editor-empty"><p>Choose an image to edit</p><button type="button" onClick={()=>picker.current?.click()}>+ Select image</button><small>PNG, JPEG, WebP, GIF or AVIF · up to 25 MB</small></div>}
   </div>
   <aside aria-busy={loading||libraryBusy} inert={loading||libraryBusy} style={{border:"1px solid #443354",borderRadius:11,padding:12,background:"#20182a",display:"grid",gap:11}}>
    <strong style={{fontSize:13}}>Image controls</strong>
    {!ready&&<div className="image-editor-controls-prompt" role="status"><p>Upload a picture to activate crop, rotate, sliders and export.</p><button type="button" onClick={()=>picker.current?.click()}>+ Add image to enable controls</button></div>}
    {ready&&<p className="image-editor-active-note" role="status">Editing {filename}. Every adjustment updates the preview.</p>}
    <label style={{fontSize:12}}>Aspect ratio <select disabled={!ready} value={ratio} onChange={e=>setRatio(e.target.value as ImageRatio)} style={{width:"100%"}}>
      <option value="original">Original</option><option value="1:1">1:1</option><option value="16:9">16:9</option><option value="9:16">9:16</option><option value="4:5">4:5</option>
    </select></label>
    <div className="image-transform-buttons">
     <button type="button" disabled={!ready} onClick={()=>setRotation(v=>(v+270)%360)}>↶ Rotate</button>
     <button type="button" disabled={!ready} onClick={()=>setRotation(v=>(v+90)%360)}>↷ Rotate</button>
     <button type="button" disabled={!ready} onClick={()=>setFlipped(v=>!v)}>↔ Flip</button>
    </div>
    {([{key:"Brightness",val:brightness,change:setBrightness},{key:"Contrast",val:contrast,change:setContrast},{key:"Saturation",val:saturation,change:setSaturation}]).map(control=>
      <label className="image-editor-slider" key={control.key} style={{fontSize:12}}><span>{control.key} <output>{control.val}%</output></span>
       <input aria-label={control.key} disabled={!ready} type="range" min={control.key==="Brightness"?0:10} max={200} step={5} value={control.val} onChange={e=>control.change(Number(e.currentTarget.value))} style={{width:"100%"}}/>
      </label>)}
    <div style={{display:"flex",flexWrap:"wrap",gap:7}}>
     <button type="button" disabled={!ready} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setCompare(true)}} onPointerUp={()=>setCompare(false)} onPointerCancel={()=>setCompare(false)} onPointerLeave={()=>setCompare(false)}>Hold to compare</button>
     <button type="button" disabled={!ready} onClick={reset}>Reset</button>
    </div>
    <label>Background<select disabled={!ready} value={background} onChange={e=>setBackground(e.target.value)}><option value="transparent">Transparent</option><option value="#ffffff">White</option><option value="#111827">Dark</option><option value="#64748b">Gray</option></select></label>
    <strong>Image layers</strong><label>Add layer<input type="file" accept="image/png,image/jpeg,image/webp" disabled={!ready||loading||layers.length>=8} onChange={e=>{void addLayer(e.target.files?.[0]??null);e.currentTarget.value="";}}/></label>
    {ready&&mediaTray.length>0&&<section style={{display:"grid",gap:6}}><strong style={{fontSize:12}}>Project media · reuse as layer</strong><small>Current project only. No new upload or AI charge.</small><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(86px,1fr))",gap:6}}>{mediaTray.map(asset=><button type="button" key={asset.id} disabled={loading||layers.length>=8||!asset.eligible} onClick={()=>void addLayer(asset.id==="source"?originalFile.current:layerFiles.current.get(asset.id)||null)} title={asset.name} style={{display:"grid",gap:4,minWidth:0,padding:5,textAlign:"left"}}><img src={asset.url} alt="" style={{width:"100%",height:54,objectFit:"contain"}}/><span style={{whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",fontSize:11}}>{asset.name}</span><small>{asset.eligible?"+ Layer":"Source only"}</small></button>)}</div></section>}
    <div style={{display:"flex",gap:8}} data-history={layerHistoryTick}><button type="button" disabled={!ready||!layerHistory.current.length} onClick={undoLayer}>Undo layer edit</button><button type="button" disabled={!ready||!layerFuture.current.length} onClick={redoLayer}>Redo layer edit</button></div>
    {layers.map((layer,i)=><div key={layer.id} style={{border:"1px solid #594568",padding:8,borderRadius:8,display:"grid",gap:5}}><strong>{layer.name}</strong><label><input type="checkbox" checked={layer.visible} onChange={e=>updateLayer(layer.id,{visible:e.target.checked})}/> Visible</label>{(["x","y","size","opacity"] as const).map(k=><label key={k}>{k} {layer[k]}%<input type="range" min={k==="size"?5:0} max={100} value={layer[k]} onChange={e=>updateLayer(layer.id,{[k]:Number(e.target.value)})}/></label>)}<div style={{display:"flex",gap:5}}><button type="button" disabled={i===0} onClick={()=>moveLayer(layer.id,-1)}>Back</button><button type="button" disabled={i===layers.length-1} onClick={()=>moveLayer(layer.id,1)}>Front</button><button type="button" onClick={()=>updateLayers(layers.filter(l=>l.id!==layer.id))}>Remove</button></div></div>)}
    <label>Text overlay<input disabled={!ready} maxLength={100} value={overlay} onChange={e=>setOverlay(e.target.value)}/></label>
    <label>Text color <input type="color" disabled={!ready} value={overlayColor} onChange={e=>setOverlayColor(e.target.value)}/></label>
    <label>Text size <input type="range" min={2} max={12} value={overlaySize} disabled={!ready} onChange={e=>setOverlaySize(Number(e.target.value))}/></label>
    <label>Export resolution (local resampling, not AI)<select value={resolution} disabled={!ready} onChange={e=>setResolution(Number(e.target.value))}><option value={1024}>1024 px</option><option value={2048}>2048 px</option><option value={4096}>4096 px max</option></select></label>
    <label>Export format<select value={format} disabled={!ready} onChange={e=>setFormat(e.target.value as typeof format)}><option value="png">PNG</option><option value="jpeg">JPG</option><option value="webp">WebP</option></select></label>
    <button type="button" disabled={!ready||loading||compare} onClick={exportImage} style={{padding:11,background:"#7235b9",color:"#fff",border:0,borderRadius:9}}>Download {format.toUpperCase()}</button>
   </aside>
  </div>
  <p style={{fontSize:11,color:"#a99abb",marginTop:13}}>Local editing only. For supported AI production, open the staged production workspace.</p>
 </section>;
}
