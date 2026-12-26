"use client";
import {SiteBrandLogo} from "@/components/SiteBrandLogo";
import {parsePilotEvidence,type SpacePilotEvidence} from "@/lib/space-design-pilot-evidence";
import {spaceCreditText} from "@/lib/space-design-credit-copy";
import {spaceFlowText} from "@/lib/space-design-flow-copy";
import {validateSpaceSource,SPACE_SOURCE_LIMIT,SPACE_SOURCE_FILE_BYTES,type SpacePhotoPlan} from "@/lib/space-design-photo-plan";
import {useEffect,useRef,useState} from "react";
import {spaceMarkets,marketDesignPrompt} from "@/lib/space-design-markets";
import {spaceDesignPrompt} from "@/lib/space-design-prompt";
import {spaceGroups,spaceStyles,getSpaceAreas,getSpaceGroup,type SpacePurpose} from "@/lib/space-design-options";
import {resolveSpaceConfiguration} from "@/lib/space-design-public-config";
import {spaceCatalogLabel,hasSpaceCatalogLabel} from "@/lib/space-design-catalog-labels";
import {spaceLanguages,spaceLanguageNames,spaceTranslate,parseSpaceLanguage,type SpaceLanguage} from "@/lib/space-design-i18n";
import {levels} from "@/lib/staging-levels";
import css from "./SpaceDesignWorkspace.module.css";
import {StagingDemo} from "./StagingDemo";
import {findRoomExample,roomExampleText} from "@/lib/space-design-room-examples";
import {spaceExample,spaceExampleText} from "@/lib/space-design-examples";
import SpaceDeliveryConfigurator from "./SpaceDeliveryConfigurator";
import type {SpaceVideoScene} from "./SpaceVideoPreview";
import {videoText} from "@/lib/space-design-video-copy";
import {studioText,type SpaceStudioKey} from "@/lib/space-studio-copy";
import {spacePageCopy} from "@/lib/space-design-page-copy";
import {stagingPath} from "@/lib/staging-public";
import SpaceDesignProjects from "@/components/SpaceDesignProjects";
import {supabaseBrowser} from "@/lib/supabase";

const pilotCopy:Record<SpaceLanguage,string[]>={"en":["Last owner test · estimated provider list-price usage (not an invoice)","Image edit","Visual review","Combined estimate","Geometry review","Approved","Rejected","Unverified","Unknown"],"tr":["Son yönetici testi · tahmini sağlayıcı liste fiyatı (fatura değildir)","Görsel düzenleme","Görsel kalite kontrolü","Toplam tahmin","Mimari tutarlılık","Onaylandı","Reddedildi","Doğrulanmadı","Bilinmiyor"],"de":["Letzter Administratortest · geschätzte Listenpreise (keine Rechnung)","Bildbearbeitung","Bildprüfung","Gesamtschätzung","Geometrieprüfung","Bestanden","Abgelehnt","Nicht verifiziert","Unbekannt"],"fr":["Dernier test administrateur · estimation au tarif public (pas une facture)","Retouche","Contrôle visuel","Estimation totale","Contrôle géométrique","Validé","Refusé","Non vérifié","Inconnu"],"es":["Última prueba de administrador · estimación a tarifa pública (no es una factura)","Edición de imagen","Revisión visual","Estimación total","Revisión geométrica","Aprobado","Rechazado","Sin verificar","Desconocido"],"ar":["آخر اختبار للمسؤول · تقدير بسعر المزود المعلن (ليس فاتورة)","تعديل الصورة","المراجعة البصرية","إجمالي التقدير","فحص الهندسة","مقبول","مرفوض","غير متحقق","غير معروف"],"zh":["上次管理员测试 · 按公开价格估算（非账单）","图像编辑","视觉审核","合计估算","几何审核","已通过","已拒绝","未验证","未知"]};
const pair=(v:string)=>[v,spaceCatalogLabel("tr",v)];
const properties=spaceGroups.flatMap(g=>Array.from(g.types,pair));
const styles=spaceStyles.map(pair);
type Source=SpacePhotoPlan&{image:HTMLImageElement;url:string};
type RoomEdit={designs:Record<number,HTMLImageElement|undefined>;items:Layer[];designView?:{blob:Blob;preview:string;tier:number};references:{blob:Blob;preview:string}[]};
type Layer={img:HTMLImageElement;x:number;y:number;size:number;kind?:"logo"|"furniture"};
export default function SpaceDesignWorkspace({localPreview=false,initialLang="en",initialConfiguration=resolveSpaceConfiguration()}:{localPreview?:boolean;initialLang?:SpaceLanguage;initialConfiguration?:ReturnType<typeof resolveSpaceConfiguration>}){
 const [step,setStep]=useState(0);
 const [sources,setSources]=useState<Source[]>([]),[sourceId,setSourceId]=useState<string|null>(null);
 const [roomEdits,setRoomEdits]=useState<Record<string,RoomEdit>>({});
 const urls=useRef(new Set<string>());
 useEffect(()=>()=>{for(const url of urls.current)URL.revokeObjectURL(url);urls.current.clear()},[]);
 const [projectToken,setProjectToken]=useState("");
 const [paidView,setPaidView]=useState<{id:string;token:string}|null>(null);
 const [paidPending,setPaidPending]=useState(false);
 const paidOrder=useRef<{key:string;id:string}|null>(null);
 useEffect(()=>{
  if(localPreview)return;
  let active=true;let changed=false;
  const auth=supabaseBrowser().auth;
  const {data:{subscription}}=auth.onAuthStateChange((_event,session)=>{changed=true;if(active)setProjectToken(session?.access_token||"")});
  auth.getSession().then(({data})=>{if(active&&!changed)setProjectToken(data.session?.access_token||"")}).catch(()=>{});
  return()=>{active=false;subscription.unsubscribe()};
 },[localPreview]);
 const [property,setProperty]=useState(()=>properties.findIndex(v=>v[0]===initialConfiguration.property)),[pilot,setPilot]=useState(false);
 useEffect(()=>{if(localPreview)return;fetch("/api/studio/real-estate",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>setPilot(d?.available===true)).catch(()=>{})},[localPreview]);
 const [lang,setLang]=useState<SpaceLanguage>(initialLang);const tr=lang==="tr";
 const ui=(key:SpaceStudioKey)=>studioText(lang,key);const flow=(key:Parameters<typeof spaceFlowText>[1])=>spaceFlowText(lang,key);const copy=spacePageCopy[lang];
 const [market,setMarket]=useState(""),[regionalStyle,setRegionalStyle]=useState("");
 const selectedMarket=spaceMarkets.find(v=>v.id===market);
 const [purpose,setPurpose]=useState<SpacePurpose>(initialConfiguration.purpose),[room,setRoom]=useState(()=>getSpaceAreas(initialConfiguration.property).indexOf(initialConfiguration.area)),[style,setStyle]=useState(()=>spaceStyles.indexOf(initialConfiguration.style));
 const [base,setBase]=useState<HTMLImageElement>(),[tier,setTier]=useState(()=>levels.findIndex(v=>v.id===initialConfiguration.level)),[designs,setDesigns]=useState<Record<number,HTMLImageElement|undefined>>({}),[items,setItems]=useState<Layer[]>([]),[index,select]=useState(0),[split,setSplit]=useState(50);
 const [busy,setBusy]=useState(false),[error,notify]=useState("");
 const [pilotEvidence,setPilotEvidence]=useState<SpacePilotEvidence|null>(null);
 const [compareAll,setCompareAll]=useState(false);
 const [designView,setDesignView]=useState<{blob:Blob;preview:string;tier:number}>();
 const [references,setReferences]=useState<{blob:Blob;preview:string}[]>([]);
 const [keep,setKeep]=useState(""),[replace,setReplace]=useState(""),[brandColors,setBrandColors]=useState("");
 const palette=brandColors.split(",").map(v=>v.trim()).filter(Boolean).join(",");
 const paletteValid=!palette||/^#[0-9a-f]{6}(,#[0-9a-f]{6}){0,4}$/i.test(palette);
 const canvas=useRef<HTMLCanvasElement>(null),drag=useRef<{x:number;y:number}|null>(null);
 const t=(en:string,tu:string)=>hasSpaceCatalogLabel(en)?spaceCatalogLabel(lang,en):spaceTranslate(lang,en,tu);

 const group=spaceGroups.find(g=>g.id===getSpaceGroup(properties[property][0]))!;
 const rooms=Array.from(getSpaceAreas(properties[property][0]),pair);
 const roomSample=findRoomExample(lang,properties[property][0],rooms[room][0]);
 const example=roomSample??spaceExample(lang,group.id);
 const after=designs[tier],level=levels[tier];
 const configuration=resolveSpaceConfiguration({property:properties[property][0],area:rooms[room][0],style:styles[style][0],level:level.id,purpose});
 const preferences={keep,replace,brandColors,market,regionalStyle};
 const sourcePlans:SpacePhotoPlan[]=sources.map(({image,url,...photo})=>photo.id===sourceId?{...photo,configuration,preferences}:photo);
 const videoScenes:SpaceVideoScene[]=sources.length?sources.map(photo=>{
  const current=photo.id===sourceId,config=current?configuration:photo.configuration,edit=roomEdits[photo.id],selectedTier=levels.findIndex(v=>v.id===config.level);
  return {id:photo.id,label:spaceCatalogLabel(lang,config.area)+" · "+photo.name,base:photo.image,after:current?after:edit?.designs[selectedTier],layers:current?items:edit?.items??[]};
 }):base?[{id:"current",label:spaceCatalogLabel(lang,configuration.area),base,after,layers:items}]:[];
 function applySource(photo:Source){
  const saved=roomEdits[photo.id];setDesigns(saved?.designs??{});setItems(saved?.items??[]);select(0);setSplit(50);
  const c=photo.configuration;
  setProperty(properties.findIndex(v=>v[0]===c.property));setRoom(getSpaceAreas(c.property).indexOf(c.area));setStyle(spaceStyles.indexOf(c.style));setTier(levels.findIndex(v=>v.id===c.level));setPurpose(c.purpose);
  setKeep(photo.preferences?.keep??"");setReplace(photo.preferences?.replace??"");setBrandColors(photo.preferences?.brandColors??"");setMarket(photo.preferences?.market??"");setRegionalStyle(photo.preferences?.regionalStyle??"");
  setDesignView(saved?.designView);setReferences(saved?.references??[]);setCompareAll(false);setBase(photo.image);setSourceId(photo.id);setPaidView(null);notify("");
 }
 function switchSource(photo:Source){
  if(busy||photo.id===sourceId)return;
  if(sourceId)setRoomEdits(old=>({...old,[sourceId]:{designs,items,designView,references}}));
  setSources(old=>old.map(v=>v.id===sourceId?{...v,configuration,preferences}:v));applySource(photo);
 }
 function removeSource(){
  if(busy||!sourceId||!resetDesigns())return;
  setRoomEdits(old=>{const next={...old};delete next[sourceId];return next});
  const removed=sources.find(v=>v.id===sourceId);if(removed){URL.revokeObjectURL(removed.url);urls.current.delete(removed.url)}
  const rest=sources.filter(v=>v.id!==sourceId);setSources(rest);
  if(rest[0])applySource(rest[0]);else{setSourceId(null);setBase(undefined);setDesignView(undefined);setReferences([]);setCompareAll(false);notify("")}
 }
 async function addSources(files:File[]){
  if(busy||!files.length)return;
  setBusy(true);notify("");let pixels=sources.reduce((n,p)=>n+p.width*p.height,0),rejected=false;
  const added:Source[]=[];
  try{
   for(const file of files){
    if(sources.length+added.length>=SPACE_SOURCE_LIMIT||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size<1||file.size>SPACE_SOURCE_FILE_BYTES){rejected=true;continue}
    const url=URL.createObjectURL(file);
    try{
     const image=new Image();image.src=url;await image.decode();
     if(!validateSpaceSource(file,image.naturalWidth,image.naturalHeight,pixels))throw Error("invalid_source");
     pixels+=image.naturalWidth*image.naturalHeight;urls.current.add(url);
     added.push({id:crypto.randomUUID(),name:file.name,width:image.naturalWidth,height:image.naturalHeight,image,url,configuration,preferences:{keep:"",replace:"",brandColors:"",market:"",regionalStyle:""}});
    }catch{URL.revokeObjectURL(url);rejected=true}
   }
   if(added.length&&!sourceId&&base&&!resetDesigns()){for(const p of added){URL.revokeObjectURL(p.url);urls.current.delete(p.url)}return;}
   if(added.length){setSources(old=>[...old.map(v=>v.id===sourceId?{...v,configuration,preferences}:v),...added]);if(!sourceId)applySource(added[0]);}
   if(rejected)notify(flow("sourceError"));
  }finally{setBusy(false)}
 }

 function setAfter(img?:HTMLImageElement){setDesigns(prev=>({...prev,[tier]:img}))}
 function resetDesigns(){
  if((items.length||Object.values(designs).some(Boolean))&&!confirm(t("This clears all previews. Save your work first. Continue?","Tüm önizlemeler silinecek. Önce çalışmalarınızı indirin. Devam edilsin mi?")))return false;
  setDesigns({});setItems([]);select(0);setSplit(50);return true
 }
 const ready=!!after||items.length>0,active=items[index];
 const brief=spaceDesignPrompt(properties[property][0],rooms[room][0],styles[style][0],level.brief,{keep,replace,brandColors:palette})+" "+marketDesignPrompt(market,regionalStyle);
 async function prepareLocalImage(img:HTMLImageElement,limit:number){
  if(Math.max(img.naturalWidth,img.naturalHeight)<=limit)return img;
  const c=document.createElement("canvas"),k=limit/Math.max(img.naturalWidth,img.naturalHeight);
  c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);c.getContext("2d")!.drawImage(img,0,0,c.width,c.height);
  const blob=await new Promise<Blob|null>(r=>c.toBlob(r,"image/webp",.92));if(!blob)throw Error("preview_resize");
  const u=URL.createObjectURL(blob);try{const result=new Image();result.src=u;await result.decode();return result}finally{URL.revokeObjectURL(u)}
 }
 async function load(file:File,kind:string){
  if(busy)return;
  setBusy(true);notify("");const url=URL.createObjectURL(file);
  try{
   if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>12*1024*1024)throw Error();
   const img=new Image();img.src=url;await img.decode();
   const pixels=img.width*img.height;
   if(!pixels||pixels>((kind==="layer"||kind==="logo")?4000000:18000000))throw Error();
   if(kind==="base"){if(resetDesigns()){setBase(img);setPaidView(null)}}
   else if(kind==="after"&&base){
    if(Math.abs(img.width*base.height/(img.height*base.width)-1)>.01){notify(t("Use the original aspect ratio.","Orijinal fotoğrafın en boy oranını kullanın."));return}
    setAfter(localPreview?await prepareLocalImage(img,1920):img);setSplit(50)
   }else if(kind==="layer"||kind==="logo"){if(items.length>=6)return;const layer=localPreview?await prepareLocalImage(img,1024):img;setItems(prev=>[...prev,{img:layer,x:.5,y:kind==="logo"?.25:.6,size:kind==="logo"?.18:.3,kind:kind==="logo"?"logo":"furniture"}]);select(items.length);setSplit(0)}
  }catch{notify(t("Use JPG, PNG or WebP up to 12 MB. Rooms up to 18 MP, furniture up to 4 MP.","JPG, PNG veya WebP yükleyin. En fazla 12 MB, oda 18 MP, mobilya 4 MP."))}
  finally{URL.revokeObjectURL(url);setBusy(false)}
 }
 async function openProjectPhoto(projectId:string,viewId:string){
  if(localPreview||busy||!projectToken)return;
  if(sources.length&&!confirm(flow("leaveLocal")))return;
  setBusy(true);notify("");
  try{
   const q=new URLSearchParams({projectId,viewId});
   const response=await fetch("/api/studio/space-design/projects/views/photo?"+q,{headers:{Authorization:"Bearer "+projectToken},cache:"no-store"});
   if(!response.ok)throw Error();
   const url=URL.createObjectURL(await response.blob());
   try{const img=new Image();img.src=url;await img.decode();if(resetDesigns()){for(const p of sources){URL.revokeObjectURL(p.url);urls.current.delete(p.url)}setSources([]);setRoomEdits({});setSourceId(null);setBase(img);setPaidView({id:viewId,token:projectToken});setDesignView(undefined);setReferences([])}}finally{URL.revokeObjectURL(url)}
  }catch{notify(t("Saved photo unavailable.","Kayıtlı fotoğraf açılamadı."))}
  finally{setBusy(false)}
 }
 async function addReference(file:File,isView=false){
  if(busy||(!isView&&references.length>=3))return;
  setBusy(true);notify("");
  const url=URL.createObjectURL(file);
  try{
   if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>12*1024*1024)throw Error();
   const img=new Image();img.src=url;await img.decode();
   if(!img.width||!img.height||img.width*img.height>4000000)throw Error();
   const c=document.createElement("canvas"),k=Math.min(1,768/Math.max(img.width,img.height));
   c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));
   const ctx=c.getContext("2d")!;ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
   const preview=c.toDataURL("image/jpeg",.82);
   const blob=await new Promise<Blob|null>(resolve=>c.toBlob(resolve,"image/jpeg",.82));
   if(!blob||blob.size>450000)throw Error();
   if(resetDesigns()){if(isView)setDesignView({blob,preview,tier});else setReferences(prev=>[...prev,{blob,preview}].slice(0,3));}
  }catch{notify(t("Invalid reference image. Use JPG, PNG or WebP up to 4 MP.","Geçersiz referans. En fazla 4 MP JPG, PNG veya WebP kullanın."))}
  finally{URL.revokeObjectURL(url);setBusy(false)}
 }
 async function furnish(){
  if(localPreview||!base||busy||!pilot)return;
  if(!confirm(t("Owner test: send this original photo and selected reference images to OpenAI for one paid edit, billed to the project. This replaces the preview and objects. Confirm you have permission to use the photo.","Yönetici testi. Orijinal fotoğraf ve seçili referanslar tek ücretli düzenleme için OpenAI’a gönderilecek. Maliyet projeye aittir. Önizleme ve nesneler değişecek. Fotoğrafı kullanma izniniz varsa onaylayın.")))return;
  setBusy(true);notify("");setPilotEvidence(null);
  try{
   const c=document.createElement("canvas"),k=Math.min(1,1800/Math.max(base.width,base.height));c.width=Math.round(base.width*k);c.height=Math.round(base.height*k);
   c.getContext("2d")!.drawImage(base,0,0,c.width,c.height);
   const body=await new Promise<Blob|null>(resolve=>c.toBlob(resolve,"image/jpeg",.92));
   if(!body||body.size>2500000)throw Error();
   const payload=new FormData();payload.append("original",body,"original.jpg");references.forEach((ref,i)=>payload.append("reference",ref.blob,"reference-"+i+".jpg"));
   if(!paletteValid){notify(t("Enter up to five hex colors.","En fazla beş HEX renk girin."));return;}
   if(designView?.tier===tier)payload.append("designView",designView.blob,"design-view.jpg");
   const params=new URLSearchParams({property:properties[property][0],room:rooms[room][0],style:styles[style][0],level:level.id,market,regionalStyle});
   const r=await fetch("/api/studio/real-estate?"+params,{method:"POST",headers:{"x-stage-confirm":"one-paid-edit","x-space-keep":encodeURIComponent(keep),"x-space-replace":encodeURIComponent(replace),"x-space-colors":palette},body:references.length||designView?.tier===tier?payload:body});
   setPilotEvidence(parsePilotEvidence(r.headers));
   if(!r.ok)throw Error();
   const url=URL.createObjectURL(await r.blob());
   try{const img=new Image();img.src=url;await img.decode();setAfter(img);setItems([]);select(0);setSplit(50)}finally{URL.revokeObjectURL(url)}
  }catch{notify(t("Edit unverified. Check provider usage before retrying.","Düzenleme doğrulanamadı. Tekrar denemeden önce sağlayıcı kullanımını kontrol edin."))}
  finally{setBusy(false)}
 }
 function change(p:Partial<Layer>){setItems(prev=>prev.map((v,i)=>i===index?{...v,...p}:v))}
 function render(c:HTMLCanvasElement,divider:number,preview:boolean){
  if(!base)return;
  const k=Math.min(1,2400/Math.max(base.width,base.height));
  c.width=Math.round(base.width*k);c.height=Math.round(base.height*k);
  const w=c.width,h=c.height,g=c.getContext("2d")!,edge=w*divider/100;
  g.drawImage(base,0,0,w,h);
  if(!ready)return;
  g.save();g.beginPath();g.rect(edge,0,w-edge,h);g.clip();g.drawImage(after||base,0,0,w,h);
  items.forEach(({img,x,y,size},i)=>{
    const width=Math.min(size*w,h*img.width/img.height),height=width*img.height/img.width;
    g.drawImage(img,x*w-width/2,y*h-height/2,width,height);
    if(preview&&i===index){g.strokeStyle="#40edc2";g.lineWidth=w/480;g.strokeRect(x*w-width/2,y*h-height/2,width,height)}
  });
  g.restore();
  if(edge>0&&edge<w){g.fillStyle="white";g.fillRect(edge-1,0,Math.max(2,w/500),h)}
  const font=Math.min(w/36,h/14);
  g.font="bold "+font+"px sans-serif";
  g.fillStyle="rgba(9,20,32,.86)";g.fillRect(0,h-font*2,w,font*2);g.fillStyle="#fff";
  g.fillText(purpose==="concept"?t("DESIGN CONCEPT","TASARIM KONSEPTİ"):t("VIRTUALLY STAGED","SANAL DEKORASYON")+"   /   "+(purpose==="rent"?t("For rent","Kiralık"):t("For sale","Satılık")).toLocaleUpperCase(lang),font*.6,h-font*.65,w-font)
 }
 useEffect(()=>{if(canvas.current)render(canvas.current,split,true)},[base,items,index,split,after,lang,purpose]);
 // Commercial exports remain closed until server-side settlement and private delivery are implemented.
 function save(_n:number){notify(t("Paid image delivery is not available yet.","Kredili görsel teslimatı henüz açık değil."))}
 function saveTransition(){notify(t("Paid video delivery is not available yet.","Kredili video teslimatı henüz açık değil."))}
 function upload(label:string,kind:string){return <label>{label}<input type="file" disabled={busy||((kind==="layer"||kind==="logo")&&items.length>=6)} accept="image/png,image/webp,image/jpeg" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void load(file,kind)}}/></label>}
 return <main className={css.app} lang={lang} dir={lang==="ar"?"rtl":"ltr"}>
 <div className={css.shell}>
 <header className={css.top}><a href={stagingPath(lang)} className={css.brand}><SiteBrandLogo compact/><span className={css.brandSection}>{ui("backSite")}</span></a><div className={css.topLinks}><a href={"/ai-space-design/credits?lang="+lang} target="_blank" rel="noopener noreferrer">{flow("newTab")}</a><select aria-label={spaceCreditText(lang,"language")} value={lang} onChange={e=>{const next=parseSpaceLanguage(e.target.value);setLang(next);const url=new URL(location.href);url.searchParams.set("lang",next);history.replaceState(null,"",url)}}>{spaceLanguages.map(v=><option key={v} value={v}>{spaceLanguageNames[v]}</option>)}</select></div></header>
 <h1>{ui("workspace")}</h1><p className={css.intro}>{localPreview?ui("localNotice"):pilot?t("Owner preview · Check all architectural details before sharing.","Yönetici önizlemesi · Paylaşmadan önce tüm mimari detayları kontrol edin."):ui("localNotice")}</p>
 {!localPreview&&projectToken&&<details className={css.projects}><summary>{ui("saved")}</summary><SpaceDesignProjects key={projectToken} token={projectToken} language={lang} onSelect={(projectId,viewId)=>void openProjectPhoto(projectId,viewId)}/></details>}
 <nav className={css.steps} aria-label={ui("workspace")}>{(["space","design","delivery"] as const).map((key,n)=><button type="button" key={key} aria-current={step===n?"step":undefined} onClick={()=>setStep(n)}><span>{n+1}</span>{ui(key)}</button>)}</nav>
 <div className={css.grid+(step===2?" "+css.deliveryGrid:"")}>
 <div className={css.formPanel}>
 <div hidden={step!==0} className={css.stepPanel}><h2>{ui("space")}</h2>
 <div className={css.sourceUpload}>
 <label>{flow("uploadPhotos")}<input aria-label={flow("uploadPhotos")} type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={busy||sources.length>=SPACE_SOURCE_LIMIT} onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value="";void addSources(files)}}/></label>
 <small>{flow("uploadHint")}</small>
 {sources.length>0&&<><strong>{flow("sourceCount")} · {sources.length}/{SPACE_SOURCE_LIMIT}</strong><small>{flow("selectPhoto")}</small><div className={css.sourceGrid}>{sources.map(photo=>{const c=photo.id===sourceId?configuration:photo.configuration;return <button key={photo.id} type="button" aria-pressed={photo.id===sourceId} disabled={busy} onClick={()=>switchSource(photo)}><img src={photo.url} alt="" width={96} height={65}/><span><strong>{spaceCatalogLabel(lang,c.area)}</strong><small>{copy.budgetNames[levels.findIndex(v=>v.id===c.level)]}</small><small title={photo.name}>{photo.name}</small><small>{videoText(lang,videoScenes.find(s=>s.id===photo.id&&(s.after||s.layers.length))?"sceneReady":"sceneMissing")}</small></span></button>})}</div><button type="button" className={css.secondary} disabled={busy} onClick={removeSource}>{flow("removePhoto")}</button></>}
 <p className={css.geometryNote}>{flow("originalGuard")}</p>
 </div>
 <label>{t("Project purpose","Proje amacı")}<select disabled={busy} value={purpose} onChange={e=>setPurpose(e.target.value as SpacePurpose)}><option value="concept">{t("Personal or business design","Kişisel veya iş yeri tasarımı")}</option><option value="sale">{t("For sale","Satılık")}</option><option value="rent">{t("For rent","Kiralık")}</option></select></label>
 <label>{t("Space category","Mekân kategorisi")}<select disabled={busy} value={group.id} onChange={e=>{const next=spaceGroups.find(g=>g.id===e.target.value);if(!next||!resetDesigns())return;setProperty(properties.findIndex(v=>v[0]===next.types[0]));setRoom(0)}}>{spaceGroups.map(g=><option key={g.id} value={g.id}>{t(g.en,g.tr)}</option>)}</select></label>
 <label>{t("Space type","Mekân türü")}<select disabled={busy} value={property} onChange={e=>{const n=+e.target.value;if(!resetDesigns())return;setProperty(n);setRoom(0)}}>{properties.map((v,i)=>group.types.includes(v[0])?<option key={i} value={i}>{t(v[0],v[1])}</option>:null)}</select></label>
 <label>{roomExampleText(lang,"area")}<select disabled={busy} value={room} onChange={e=>resetDesigns()&&setRoom(+e.target.value)}>{rooms.map((v,i)=><option key={i} value={i}>{t(v[0],v[1])}</option>)}</select></label><small className={css.muted}>{flow("selectPhoto")}</small>
 </div>
 <div hidden={step!==1} className={css.stepPanel}><h2>{ui("design")}</h2>{sources.length>1&&<label>{flow("sourceCount")}<select disabled={busy} value={sourceId??""} onChange={e=>{const photo=sources.find(v=>v.id===e.target.value);if(photo)switchSource(photo)}}>{sources.map(p=><option key={p.id} value={p.id}>{spaceCatalogLabel(lang,p.id===sourceId?configuration.area:p.configuration.area)} · {p.name}</option>)}</select></label>}
 <label>{t("Decoration style","Dekorasyon tarzı")}<select disabled={busy} value={style} onChange={e=>resetDesigns()&&setStyle(+e.target.value)}>{styles.map((v,i)=><option key={i} value={i}>{t(v[0],v[1])}</option>)}</select></label>
 <strong>{copy.budgets}</strong>
 <div className={css.levels}>{levels.map((v,i)=><button key={v.id} type="button" disabled={busy} aria-pressed={tier===i} onClick={()=>{
 if(i===tier)return;
 if(items.length&&!confirm(t("Remove manual objects to switch levels?","Seviye değiştirmek için elle eklenen nesneler kaldırılsın mı?")))return;
 setItems([]);select(0);setTier(i);setSplit(50);notify("")
 }}><img src={"/space-design/"+v.id+".webp"} alt="" width={180} height={110}/><strong>{copy.budgetNames[i]}{designs[i]?" ✓":""}</strong><small>{copy.budgetDetails[i]}</small></button>)}</div>
 <small className={css.muted}>{copy.disclaimer} {roomExampleText(lang,"budget")}</small>
 <details><summary>{ui("advanced")}</summary>{sources.length>1&&<small>{videoText(lang,"roomSaved")} {flow("switchNotice")}</small>}<div className={css.stepPanel}> <label>{t("Target market","Hedef ülke")}<select disabled={busy} value={market} onChange={e=>{if(resetDesigns()){setMarket(e.target.value);setRegionalStyle("")}}}><option value="">{t("Any market","Tüm ülkeler")}</option>{spaceMarkets.map(m=><option key={m.id} value={m.id}>{m.name} · {m.currency}</option>)}</select></label>
 {selectedMarket&&<label>{t("Regional style (optional)","Bölgesel tarz (isteğe bağlı)")}<select disabled={busy} value={regionalStyle} onChange={e=>{if(resetDesigns())setRegionalStyle(e.target.value)}}><option value="">{t("No regional preference","Bölgesel tercih yok")}</option>{selectedMarket.styles.map(s=><option key={s} value={s}>{s}</option>)}</select></label>}
 <label>{t("Keep existing furniture","Mevcut mobilyaları koru")}<textarea rows={2} maxLength={300} disabled={busy} value={keep} onChange={e=>{if(resetDesigns())setKeep(e.target.value)}} placeholder={t("e.g. sofa, dining table","Örn. koltuk, yemek masası")}/></label>
 <label>{t("Replace movable items","Değiştirilecek taşınabilir eşyalar")}<textarea rows={2} maxLength={300} disabled={busy} value={replace} onChange={e=>{if(resetDesigns())setReplace(e.target.value)}}/></label>
 <label>{t("Brand colors (up to five HEX colors)","Marka renkleri (en fazla beş HEX renk)")}<input disabled={busy} maxLength={50} value={brandColors} onChange={e=>{if(resetDesigns())setBrandColors(e.target.value)}} placeholder="#123456, #FFFFFF" aria-invalid={!paletteValid}/></label>
 {!paletteValid&&<p role="alert">{t("Use comma-separated HEX colors.","Virgülle ayrılmış HEX renkler kullanın.")}</p>}
 <label>{t("Furniture reference photos (up to three)","Mobilya referans fotoğrafları (en fazla üç)")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||references.length>=3} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void addReference(file)}}/></label>
 <small>{t("References are sent only during the confirmed owner AI test.","Referanslar yalnızca onaylanan yönetici AI testinde gönderilir.")}</small>
 {references.map((ref,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:8}}><img src={ref.preview} alt={t("Furniture reference","Mobilya referansı")+" "+(i+1)} width={72} height={72} style={{objectFit:"contain"}}/><button type="button" disabled={busy} onClick={()=>{if(resetDesigns())setReferences(prev=>prev.filter((_,n)=>n!==i))}}>{t("Remove reference","Referansı kaldır")}</button></div>)}
 <label>{t("Same-space design from another angle","Aynı mekânın farklı açıdan tasarımı")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void addReference(file,true)}}/></label>
 {designView&&<div><img src={designView.preview} alt={t("Design reference","Tasarım referansı")} width={100} style={{maxWidth:"100%"}}/><small>{t(levels[designView.tier].en,levels[designView.tier].tr)} · {designView.tier===tier?t("Active reference","Aktif referans"):t("Inactive for this level","Bu seviyede kullanılmaz")}</small><button disabled={busy} onClick={()=>{if(resetDesigns())setDesignView(undefined)}}>{t("Remove design reference","Tasarım referansını kaldır")}</button></div>}
 <details><summary>{t("English AI editing prompt","İngilizce AI düzenleme komutu")}</summary><textarea readOnly rows={7} value={brief} onFocus={e=>e.target.select()}/></details>
</div></details>
 {base&&<details><summary>{ui("compareTools")}</summary><div className={css.stepPanel}> {base&&<>{!localPreview&&pilot&&<button disabled={busy} onClick={furnish}>{t("Furnish with AI · paid owner test","AI ile döşe · ücretli yönetici testi")}</button>}{upload(t("2 · Furnished version (optional)","2 · Döşenmiş fotoğraf (isteğe bağlı)"),"after")}
 {after&&<button onClick={()=>setAfter(undefined)}>{t("Remove design","Tasarımı kaldır")}</button>}
 {upload(t("Add furniture · transparent PNG","Mobilya ekle · şeffaf PNG"),"layer")}
 {upload(t("Add original brand logo · PNG","Orijinal marka logosu ekle · PNG"),"logo")}
 <small>{t("Logo is a movable overlay, not an AI-generated sign.","Logo, AI tarafından oluşturulan tabela değil, taşınabilir bir görsel katmandır.")}</small>
 {active&&<><select aria-label={t("Furniture","Mobilya")} value={index} onChange={e=>select(+e.target.value)}>{items.map((_,i)=><option key={i} value={i}>{items[i].kind==="logo"?t("Logo","Logo"):t("Object","Nesne")} {i+1}</option>)}</select>
 <label>{t("Size","Boyut")}<input type="range" min="5" max="100" value={Math.round(active.size*100)} onChange={e=>change({size:+e.target.value/100})}/></label>
 <button onClick={()=>{setItems(items.filter((_,i)=>i!==index));select(0)}}>{t("Remove object","Nesneyi kaldır")}</button></>}</>}
</div></details>}
 </div>
 <div hidden={step!==2}><SpaceDeliveryConfigurator lang={lang} configuration={configuration} sources={sourcePlans} active={step===2} frames={{scenes:videoScenes,alternatives:videoScenes.flatMap(scene=>{const variants=scene.id===sourceId||scene.id==="current"?designs:roomEdits[scene.id]?.designs??{};return levels.flatMap((level,i)=>variants[i]?[{id:scene.id+"-"+level.id,label:scene.label+" · "+copy.budgetNames[i],image:variants[i]!}]:[])}),sampleBefore:example.before,sampleAfter:example.after,sampleLabel:example.title}}/></div>
 <div className={css.status} role="status">{busy?t("Loading…","Yükleniyor…"):error}</div>
 {pilot&&!localPreview&&pilotEvidence&&<section className={css.pilotEvidence} aria-live="polite"><strong>{pilotCopy[lang][0]}</strong><dl>{([["generationMicroUsd",1],["reviewMicroUsd",2],["totalMicroUsd",3]] as const).map(([key,label])=><div key={key}><dt>{pilotCopy[lang][label]}</dt><dd>{pilotEvidence[key]===null?pilotCopy[lang][8]:new Intl.NumberFormat(lang,{style:"currency",currency:"USD",minimumFractionDigits:4,maximumFractionDigits:6}).format(pilotEvidence[key]!/1000000)}</dd></div>)}<div><dt>{pilotCopy[lang][4]}</dt><dd>{pilotCopy[lang][pilotEvidence.geometry==="approved"?5:pilotEvidence.geometry==="rejected"?6:7]}</dd></div></dl></section>}
 <div className={css.controls}>{step>0&&<button type="button" className={css.secondary} onClick={()=>setStep(n=>n-1)}>{ui("previous")}</button>}{step<2&&<button type="button" onClick={()=>setStep(n=>n+1)}>{ui("next")} →</button>}</div>
 </div>
 <section className={css.previewPanel}><div className={css.previewHeading}><h2>{ui("sampleTitle")}</h2><span>{ui("preview")}</span></div>
 <div className={css.selected}><strong>{t(properties[property][0],properties[property][1])} · {t(rooms[room][0],rooms[room][1])}</strong><p>{t(styles[style][0],styles[style][1])} · {copy.budgetNames[tier]}</p></div>
 {!localPreview&&paidView?.token===projectToken&&projectToken&&<button type="button" disabled={busy||paidPending||!paletteValid} onClick={async()=>{
 if(localPreview||!paidView||paidView.token!==projectToken)return;
 if(market||regionalStyle||references.length||designView){notify(t("Paid reference and regional options are not available yet.","Ücretli referans ve bölgesel seçenekler henüz açık değil."));return;}
 setPaidPending(true);
 try{
 const options={property:properties[property][0],room:rooms[room][0],style:styles[style][0],keep,replace,brandColors:palette};
 const headers={Authorization:"Bearer "+projectToken};
 const q=await fetch("/api/studio/space-design/quote?action=generate",{headers,cache:"no-store"});
 const quote=await q.json();
 if(!q.ok||quote.availableForPurchase!==true||quote.dispatchEnabled!==true||!Number.isSafeInteger(quote.credits)||quote.credits<1){notify(t("Paid generation is not available yet.","Ücretli üretim henüz açık değil."));return;}
 if(!confirm(t("Approve "+quote.credits+" credits? ",quote.credits+" krediyi onaylıyor musunuz?")))return;
 const request={viewId:paidView.id,tier:level.id,action:"generate",approvedCredits:quote.credits,options};
 const key=JSON.stringify(request);
 if(paidOrder.current?.key!==key)paidOrder.current={key,id:crypto.randomUUID()};
 const response=await fetch("/api/studio/space-design/orders",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({...request,jobId:paidOrder.current.id})});
 if(!response.ok)throw Error("order_unconfirmed");
 notify(t("Order recorded. Check your project history.","Sipariş kaydedildi. Proje geçmişini kontrol edin."));
 }catch{notify(t("Order unconfirmed. Retry the same selection.","Sipariş doğrulanamadı. Aynı seçimle tekrar deneyin."));}finally{setPaidPending(false)}
 }}>{t("Check price and generate","Kredi fiyatını kontrol et ve üret")}</button>}
 {base&&<><p className={css.sourceCaption}>{ready?ui("preview"):flow("sourceOriginal")}</p>{!ready&&<small>{flow("sourceNotice")}</small>}<button type="button" aria-expanded={compareAll} onClick={()=>setCompareAll(v=>!v)}>{compareAll?t("Hide all levels","Tüm sınıfları gizle"):t("Compare all four levels","Dört sınıfı karşılaştır")}</button>
 {compareAll&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:12,margin:"12px 0"}}>
 {levels.map((v,i)=><div key={v.id} style={{border:"1px solid currentColor",borderRadius:8,padding:8,minWidth:0}}>
 <button type="button" disabled={busy} aria-pressed={tier===i} onClick={()=>{if(i===tier)return;if(items.length&&!confirm(t("Remove manual objects to switch levels?","Seviye değiştirmek için elle eklenen nesneler kaldırılsın mı?")))return;setItems([]);select(0);setTier(i);setSplit(50);notify("")}}>{t(v.en,v.tr)}</button>
 {designs[i]?<canvas aria-label={t(v.en,v.tr)} style={{width:"100%",height:"auto",display:"block",marginTop:8}} ref={el=>{const img=designs[i];if(!el||!img)return;const k=Math.min(1,640/img.width);el.width=Math.round(img.width*k);el.height=Math.round(img.height*k);el.getContext("2d")?.drawImage(img,0,0,el.width,el.height)}}/>:<p>{t("Not generated yet","Henüz üretilmedi")}</p>}
 <small>{tr?v.hint:v.brief}</small></div>)}</div>}</>}
 {!base?<div><StagingDemo key={example.before} before={roomSample?roomExampleText(lang,"unfurnished"):spaceExampleText(lang,"before")} after={spaceExampleText(lang,"after")} label={copy.compare} caption={roomExampleText(lang,roomSample?"sample":"fallback")} beforeSrc={example.before} afterSrc={example.after} beforeAlt={example.title+" — "+(roomSample?roomExampleText(lang,"unfurnished"):spaceExampleText(lang,"before"))} afterAlt={example.title+" — "+spaceExampleText(lang,"after")}/></div>:<>
 <div className={css.frame} dir="ltr"><canvas ref={canvas} style={{touchAction:active?"none":"auto"}} onPointerDown={e=>{if(!active)return;const r=e.currentTarget.getBoundingClientRect();drag.current={x:(e.clientX-r.left)/r.width-active.x,y:(e.clientY-r.top)/r.height-active.y};e.currentTarget.setPointerCapture(e.pointerId)}} onLostPointerCapture={()=>drag.current=null} onPointerMove={e=>{if(!drag.current||!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect(),clamp=(x:number)=>Math.min(1,Math.max(0,x));change({x:clamp((e.clientX-r.left)/r.width-drag.current.x),y:clamp((e.clientY-r.top)/r.height-drag.current.y)})}}/>
 {ready&&<><span className={css.beforeLabel} style={{opacity:split>20?1:0}}>{t("Original","Orijinal")}</span><span className={css.afterLabel} style={{opacity:split<80?1:0}}>{t("Staged","Döşenmiş")}</span>{!active&&<input className={css.curtain} type="range" min={0} max={100} value={split} aria-label={t("Compare","Karşılaştır")} onChange={e=>setSplit(+e.target.value)}/>}<button className={css.handle} aria-label={t("Compare","Karşılaştır")} style={{left:"clamp(19px,"+split+"%,calc(100% - 19px))"}} onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e=>{
 if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
 const r=canvas.current!.getBoundingClientRect();setSplit(Math.min(100,Math.max(0,Math.round(100*(e.clientX-r.left)/r.width))))
 }} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();setSplit(Math.max(0,Math.min(100,split+(e.key==="ArrowLeft"?-5:5))))}}} onDoubleClick={()=>setSplit(50)}>↔</button></>}</div>
 {active&&<p>{t("Drag on the photo to move the selected object.","Seçili nesneyi taşımak için fotoğraf üzerinde sürükleyin.")}</p>}
 {after&&<button disabled={true} onClick={saveTransition}>{t("Paid before/after video (coming soon)","Kredili önce/sonra videosu (yakında)")}</button>}
 {ready&&<><label>{t("Original / Staged","Orijinal / Dekore edilmiş")}<input type="range" value={split} onChange={e=>setSplit(+e.target.value)}/></label>
 <button disabled onClick={()=>save(0)}>{t("Save staged JPG","Dekore edilmiş JPG indir")}</button>{" "}<button disabled onClick={()=>save(split)}>{t("Save comparison","Karşılaştırmayı indir")}</button></>}</>}</section></div></div></main>
}

