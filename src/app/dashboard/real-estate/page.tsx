"use client";
import {useEffect,useRef,useState} from "react";
import css from "./room.module.css";

const rooms=[["Living room","Salon"],["Bedroom","Yatak odası"],["Home office","Çalışma odası"],["Dining room","Yemek odası"],["Balcony","Balkon"]];
const styles=[["Modern","Modern"],["Scandinavian","İskandinav"],["Warm minimalist","Sıcak minimalist"],["Contemporary luxury","Modern lüks"]];
type Layer={img:HTMLImageElement;x:number;y:number;size:number};
export default function Room(){
 const [tr,setTr]=useState(false),[rent,setRent]=useState(false),[room,setRoom]=useState(0),[style,setStyle]=useState(0);
 const [base,setBase]=useState<HTMLImageElement>(),[after,setAfter]=useState<HTMLImageElement>(),[items,setItems]=useState<Layer[]>([]),[index,select]=useState(0),[split,setSplit]=useState(50);
 const [busy,setBusy]=useState(false),[error,notify]=useState("");
 const canvas=useRef<HTMLCanvasElement>(null),drag=useRef<{x:number;y:number}|null>(null);
 const t=(en:string,tu:string)=>tr?tu:en;
 useEffect(()=>{setTr(new URLSearchParams(location.search).get("lang")==="tr")},[]);
 const ready=!!after||items.length>0,active=items[index];
 const brief="Virtually stage this "+rooms[room][0].toLowerCase()+" for a "+(rent?"rental":"sale")+" listing. Use "+styles[style][0]+" furniture, realistic scale, shadows and perspective. Keep the exact camera, walls, floor, windows, doors, fixtures, daylight and exterior views. Never hide damage or change the layout. Keep paths clear. No people, lettering or logos.";
 async function load(file:File,kind:string){
  if(busy)return;
  setBusy(true);notify("");const url=URL.createObjectURL(file);
  try{
   if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>12*1024*1024)throw Error();
   const img=new Image();img.src=url;await img.decode();
   const pixels=img.width*img.height;
   if(!pixels||pixels>(kind==="layer"?4000000:18000000))throw Error();
   if(kind==="base"){setBase(img);setItems([]);setAfter(undefined);select(0)}
   else if(kind==="after"&&base){
    if(Math.abs(img.width*base.height/(img.height*base.width)-1)>.01){notify(t("Use the original aspect ratio.","Orijinal fotoğrafın en boy oranını kullanın."));return}
    setAfter(img);setSplit(50)
   }else if(kind==="layer"){setItems(prev=>[...prev,{img,x:.5,y:.6,size:.3}]);select(items.length);setSplit(0)}
  }catch{notify(t("Use JPG, PNG or WebP up to 12 MB. Rooms up to 18 MP, furniture up to 4 MP.","JPG, PNG veya WebP yükleyin. En fazla 12 MB, oda 18 MP, mobilya 4 MP."))}
  finally{URL.revokeObjectURL(url);setBusy(false)}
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
  g.fillText(t("VIRTUALLY STAGED","SANAL DEKORASYON")+"   /   "+(rent?t("FOR RENT","KİRALIK"):t("FOR SALE","SATILIK")),font*.6,h-font*.65,w-font)
 }
 useEffect(()=>{if(canvas.current)render(canvas.current,split,true)},[base,items,index,split,after,tr,rent]);
 function save(n:number){const c=document.createElement("canvas");render(c,n,false);c.toBlob(blob=>{if(!blob)return;const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="crelavo-"+(n?"comparison":"staged")+".jpg";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)},"image/jpeg",.95)}
 function upload(label:string,kind:string){return <label>{label}<input type="file" disabled={busy||(kind==="layer"&&items.length>=6)} accept="image/png,image/webp,image/jpeg" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void load(file,kind)}}/></label>}
 return <main className={css.app}>
 <header><strong>CRELAVO / REAL ESTATE</strong><button onClick={()=>setTr(!tr)}>{tr?"English":"Türkçe"}</button></header>
 <h1>{t("Virtual staging","Sanal emlak dekorasyonu")}</h1>
 <p>{t("Local preview · Your photos stay on this device. Add furniture manually or compare an existing design. Automatic furnishing is unavailable.","Yerel önizleme · Fotoğraflar cihazınızda kalır. Mobilyaları elle ekleyin veya hazır tasarımla karşılaştırın. Otomatik döşeme henüz kullanılamıyor.")}</p>
 <div className={css.grid}><aside>
 {upload(t("1 · Original property photo","1 · Orijinal konut fotoğrafı"),"base")}
 <label>{t("Listing","İlan")}<select value={Number(rent)} onChange={e=>setRent(!!+e.target.value)}><option value="0">{t("For sale","Satılık")}</option><option value="1">{t("For rent","Kiralık")}</option></select></label>
 <label>{t("Room","Oda")}<select value={room} onChange={e=>setRoom(+e.target.value)}>{rooms.map((v,i)=><option key={i} value={i}>{t(v[0],v[1])}</option>)}</select></label>
 <label>{t("Style for design brief","Tasarım metni için stil")}<select value={style} onChange={e=>setStyle(+e.target.value)}>{styles.map((v,i)=><option key={i} value={i}>{t(v[0],v[1])}</option>)}</select></label>
 <details><summary>{t("English AI editing prompt","İngilizce AI düzenleme komutu")}</summary><textarea readOnly rows={7} value={brief} onFocus={e=>e.target.select()}/></details>
 {base&&<>{upload(t("2 · Furnished version (optional)","2 · Döşenmiş fotoğraf (isteğe bağlı)"),"after")}
 {after&&<button onClick={()=>setAfter(undefined)}>{t("Remove design","Tasarımı kaldır")}</button>}
 {upload(t("Add furniture · transparent PNG","Mobilya ekle · şeffaf PNG"),"layer")}
 {active&&<><select aria-label={t("Furniture","Mobilya")} value={index} onChange={e=>select(+e.target.value)}>{items.map((_,i)=><option key={i} value={i}>{t("Object","Nesne")} {i+1}</option>)}</select>
 <label>{t("Size","Boyut")}<input type="range" min="5" max="100" value={Math.round(active.size*100)} onChange={e=>change({size:+e.target.value/100})}/></label>
 <button onClick={()=>{setItems(items.filter((_,i)=>i!==index));select(0)}}>{t("Remove object","Nesneyi kaldır")}</button></>}</>}
 <span role="status">{busy?t("Loading…","Yükleniyor…"):error}</span></aside>
 <section>{!base?<div className={css.empty}>{t("Choose an empty room photo to begin.","Başlamak için boş oda fotoğrafı seçin.")}</div>:<>
 <canvas ref={canvas} style={{touchAction:active?"none":"auto"}} onPointerDown={e=>{if(!active)return;const r=e.currentTarget.getBoundingClientRect();drag.current={x:(e.clientX-r.left)/r.width-active.x,y:(e.clientY-r.top)/r.height-active.y};e.currentTarget.setPointerCapture(e.pointerId)}} onLostPointerCapture={()=>drag.current=null} onPointerMove={e=>{if(!drag.current||!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect(),clamp=(x:number)=>Math.min(1,Math.max(0,x));change({x:clamp((e.clientX-r.left)/r.width-drag.current.x),y:clamp((e.clientY-r.top)/r.height-drag.current.y)})}}/>
 {active&&<p>{t("Drag on the photo to move the selected object.","Seçili nesneyi taşımak için fotoğraf üzerinde sürükleyin.")}</p>}
 {ready&&<><label>{t("Original / Staged","Orijinal / Dekore edilmiş")}<input type="range" value={split} onChange={e=>setSplit(+e.target.value)}/></label>
 <button onClick={()=>save(0)}>{t("Save staged JPG","Dekore edilmiş JPG indir")}</button>{" "}<button disabled={!split||split===100} onClick={()=>save(split)}>{t("Save comparison","Karşılaştırmayı indir")}</button></>}</>}</section></div></main>
}