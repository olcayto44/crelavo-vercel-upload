"use client";
import {useEffect,useState} from "react";
import {useAuth} from "@/components/auth/AuthProvider";
import {authHeaders,requireVerifiedBrowserUser} from "@/lib/auth-guards";
import {DashboardLink,useDashboardLanguage} from "@/components/DashboardLanguage";

type Row={id:string;source:string;title:string;state:string;created:string;credits:number|null;category:string;delivery:string|null};
type Snapshot={owner:string;rows:Row[];unavailable:string[];loading:boolean};
const sources=[
 {name:"MAGI-2",path:"/api/studio/video-live-reservation",category:"video"},
 {name:"Runway",path:"/api/studio/runway-customer",category:"video"},
 {name:"Wan",path:"/api/studio/wan-customer",category:"video"},
 {name:"FLUX",path:"/api/studio/flux-customer",category:"image"},
 {name:"Music",path:"/api/studio/music-customer",category:"music_video"},
 {name:"Voice",path:"/api/studio/spoken-customer?kind=speech",category:"voice_clone"},
 {name:"Voice clone",path:"/api/studio/spoken-customer?kind=voiceclone",category:"voice_clone"},
 {name:"Avatar",path:"/api/studio/spoken-customer?kind=avatar",category:"avatar"},
 {name:"Brand Kit",path:"/api/studio/bundle-customer?kind=brand_kit",category:"brand_kit"},
 {name:"Campaign",path:"/api/studio/bundle-customer?kind=campaign",category:"campaign"}
] as const;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function str(v:unknown,fallback=""){return typeof v==="string"?v.slice(0,240):fallback;}
function count(v:unknown){return typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:null;}
function parseRows(value:unknown,source:string,category:string):Row[]{
 if(!Array.isArray(value))throw Error("Invalid history");
 return value.flatMap((item:unknown)=>{
  if(!item||typeof item!=="object")throw Error("Invalid history row");
  const x=item as Record<string,unknown>,id=str(x.id);
  if(!uuid.test(id))throw Error("Invalid history id");
  const created=str(x.created_at);
  if(!created||!Number.isFinite(Date.parse(created)))throw Error("Invalid history date");
  const type=str(x.production_type,category);
  const state=str(x.state??x.status,"unknown");
  const output=x.output_json&&typeof x.output_json==="object"?x.output_json as Record<string,unknown>:{};
  let delivery:string|null=null;
  if(source==="Production requests"&&state==="ready"){
   if(type==="website"&&Array.isArray(output.websiteFiles)&&output.websiteFiles.some(f=>f&&f.path==="index.html"&&typeof f.content==="string"&&f.content.trim()))delivery="zip";
   else if(["music_video","voice_clone"].includes(type)&&[output.audioUrl,output.voiceAudioUrl,output.testAudioUrl].some(u=>typeof u==="string"&&u.startsWith("https://")))delivery="audio";
   else if(["video","talking_video","documentary","animation","drama","studio","cinematic_video","video_tools","video_clipping","drone_video"].includes(type)&&typeof output.finalVideoUrl==="string"&&output.finalVideoUrl.startsWith("https://"))delivery="mp4";
   else if(["image","visual_clone"].includes(type)&&typeof output.finalImageUrl==="string"&&output.finalImageUrl.startsWith("https://"))delivery="image";
  }else if(state==="settled"&&(x.downloadEnabled===true||source==="Brand Kit"||source==="Campaign"))delivery=source==="FLUX"?"png":source==="Music"||source==="Voice"?"mp3":source==="Voice clone"?"wav":source==="Brand Kit"||source==="Campaign"?"zip":"mp4";
  return [{id,source,delivery,title:source==="Production requests"?str(x.title,type):source,state,created,credits:count(x.credits??x.estimated_credits),category:category||(/website/i.test(type)?"website":"")}];
 });
}
export function ProductionHistory(){
 const {user}=useAuth();const owner=user?.id||"";
 const {language,t}=useDashboardLanguage();
 const [reload,setReload]=useState(0);
 const [query,setQuery]=useState("");
 const [sourceFilter,setSourceFilter]=useState("");
 const [statusFilter,setStatusFilter]=useState("");
 const [sort,setSort]=useState("newest");
 const [busy,setBusy]=useState("");
 const [notice,setNotice]=useState("");
 const [preview,setPreview]=useState<{owner:string;url:string;kind:"video"|"image"|"audio"}|null>(null);
 useEffect(()=>{setBusy("");setNotice("");setPreview(null);setQuery("");setSourceFilter("");setStatusFilter("");},[owner]);
 const [result,setResult]=useState<Snapshot|null>(null);
 useEffect(()=>{
  if(!owner){setResult(null);return;}
  const controller=new AbortController();let alive=true;
  setResult({owner,rows:[],unavailable:[],loading:true});
  async function load(){
   const auth=await requireVerifiedBrowserUser();
   if(!alive)return;
   if(!auth.ok||auth.user.id!==owner){setResult({owner,rows:[],unavailable:["Session"],loading:false});return;}
   const requests=[{name:"Production requests",path:"/api/productions?user_id="+encodeURIComponent(owner),category:""},...sources];
   const responses=await Promise.all(requests.map(async source=>{
    try{
     const r=await fetch(source.path,{headers:authHeaders(auth.accessToken),cache:"no-store",redirect:"error",signal:controller.signal});
     const data=await r.json();
     if(!r.ok)throw Error("History unavailable");
     const rows=parseRows(source.name==="Production requests"?data.productions:data.entries,source.name,source.category);
     return {name:source.name,rows,ok:true};
    }catch{return {name:source.name,rows:[] as Row[],ok:false};}
   }));
   if(!alive)return;
   const verified=await requireVerifiedBrowserUser();
   if(!alive)return;
   if(!verified.ok||verified.user.id!==owner){setResult({owner,rows:[],unavailable:["Session"],loading:false});return;}
   const rows=responses.flatMap(x=>x.rows).sort((a,b)=>Date.parse(b.created)-Date.parse(a.created));
   setResult({owner,rows,unavailable:responses.filter(x=>!x.ok).map(x=>x.name),loading:false});
  }
  void load().catch(()=>{if(alive)setResult({owner,rows:[],unavailable:["Session"],loading:false})});
  return()=>{alive=false;controller.abort()};
 },[owner,reload]);
 const snapshot=result?.owner===owner?result:null;
 const labels:Record<string,string>={reserved:"Reserved",settled:"Completed",ready:"Ready",queued:"Queued",pending:"Pending",in_production:"In production",failed:"Failed",cancelled:"Cancelled",canceled:"Cancelled",refunded:"Refunded",waiting_provider_config:"Waiting for provider",unknown:"Unknown",running:"In production"};
 const normalized=(v:string)=>v.toLocaleLowerCase(language).trim();
 const visible=(snapshot?.rows??[]).filter(row=>(!sourceFilter||row.source===sourceFilter)&&(!statusFilter||row.state===statusFilter)&&(!query.trim()||normalized([row.title,t(row.title),row.source,t(row.source),row.id,row.state,t(labels[row.state]||row.state)].join(" ")).includes(normalized(query)))).sort((a,b)=>sort==="oldest"?Date.parse(a.created)-Date.parse(b.created):Date.parse(b.created)-Date.parse(a.created));
 const currentOwner=async()=>{const a=await requireVerifiedBrowserUser();if(!a.ok||a.user.id!==owner)throw Error("session");return a;};
 async function deliver(row:Row,mode:"download"|"preview"){
  if(!row.delivery||busy)return;
  setBusy(row.source+":"+row.id);setNotice("");setPreview(null);
  try{
   const a=await currentOwner();
   const id=encodeURIComponent(row.id),headers=authHeaders(a.accessToken);
   if(row.source==="Production requests"){
    if(mode!=="download")throw Error("preview");
    const res=await fetch("/api/productions/"+id+"/delivery?file="+encodeURIComponent(row.delivery),{headers,cache:"no-store",redirect:"error"});
    const mime=(res.headers.get("content-type")||"").split(";")[0].toLowerCase();
    const allowed=row.delivery==="zip"?["application/zip","application/x-zip-compressed"]:row.delivery==="audio"?["audio/mpeg","audio/mp3","audio/wav","audio/x-wav"]:row.delivery==="mp4"?["video/mp4"]:["image/png","image/jpeg","image/webp"];
    if(!res.ok||!allowed.includes(mime))throw Error("delivery");
    const blob=await res.blob();if(!blob.size)throw Error("empty");
    await currentOwner();
    const ext=mime==="image/jpeg"?"jpg":mime==="image/webp"?"webp":mime==="image/png"?"png":mime.includes("wav")?"wav":row.delivery==="audio"?"mp3":row.delivery;
    const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="crelavo-"+row.id+"."+ext;document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    return;
   }
   const isVideo=["MAGI-2","Runway","Wan"].includes(row.source);
   const lane:Record<string,string>={FLUX:"flux",Music:"music",Voice:"speech","Voice clone":"voiceclone",Avatar:"avatar","Brand Kit":"bundle",Campaign:"bundle"};
   const kind=lane[row.source];
   const endpoint=isVideo?"/api/studio/video-live-download?id="+id+"&mode="+mode:kind==="bundle"?"/api/studio/bundle-customer?download="+id:kind==="flux"?"/api/studio/flux-customer?download="+id:kind==="music"?"/api/studio/music-customer?download="+id:["speech","voiceclone","avatar"].includes(kind)?"/api/studio/spoken-customer?kind="+kind+"&download="+id:"";
   if(!endpoint||mode==="preview"&&!isVideo)throw Error("unsupported");
   const res=await fetch(endpoint,{method:isVideo?"POST":"GET",headers,cache:"no-store",redirect:"error",...(isVideo?{body:"{}"}:{})});
   const data=await res.json();
   if(!res.ok||data.ok!==true||data.id!==row.id||typeof data.sha256!=="string"||!/^[a-f0-9]{64}$/.test(data.sha256))throw Error("delivery");
   const u=new URL(data.url);
   const expected="/storage/v1/object/sign/"+(isVideo?"studio-video-live-private/":"studio-final-private/"+kind+"/")+owner+"/"+row.id+"/"+data.sha256+"."+row.delivery;
   if(u.origin!=="https://yahegfagwxvixjnybkaw.supabase.co"||u.username||u.password||u.pathname!==expected||!u.searchParams.get("token"))throw Error("scope");
   await currentOwner();
   if(mode==="preview"){setPreview({owner,url:u.href,kind:"video"});return;}
   const link=document.createElement("a");link.href=u.href;link.download="crelavo-"+row.id+"."+row.delivery;link.rel="noreferrer";document.body.append(link);link.click();link.remove();
  }catch{setNotice("Delivery could not be verified. Check the production status and download permissions.");}finally{setBusy("");}
 }
 return <section className="cdx-card crelavo-production-history" aria-labelledby="production-history-title">
  <div className="crelavo-history-heading"><h2 id="production-history-title">{t("Production history")}</h2><button type="button" className="cdx-btn-ghost" onClick={()=>setReload(n=>n+1)} disabled={snapshot?.loading}>{t("Refresh")}</button></div>
  <p>{t("Recent records from connected production histories. Credits shown are recorded estimates or reservations, not necessarily final charges.")}</p>
  {!snapshot||snapshot.loading?<p role="status">{t("Loading production history…")}</p>:<>
   {snapshot.unavailable.length>0?<p role="status">{t("Some histories could not be accessed. Results may be incomplete.")} ({snapshot.unavailable.map(t).join(", ")})</p>:null}
   <div className="crelavo-history-filters">
    <label>{t("Search productions")}<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Title, ID or source")}/></label>
    <label>{t("Source")}<select value={sourceFilter} onChange={e=>setSourceFilter(e.target.value)}><option value="">{t("All sources")}</option>{[...new Set(snapshot.rows.map(r=>r.source))].map(s=><option key={s} value={s}>{t(s)}</option>)}</select></label>
    <label>{t("Status")}<select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">{t("All statuses")}</option>{[...new Set(snapshot.rows.map(r=>r.state))].map(s=><option key={s} value={s}>{t(labels[s]||s)}</option>)}</select></label>
    <label>{t("Date")}<select value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">{t("Newest first")}</option><option value="oldest">{t("Oldest first")}</option></select></label>
    <button type="button" onClick={()=>{setQuery("");setSourceFilter("");setStatusFilter("");setSort("newest")}}>{t("Clear filters")}</button>
   </div>
   <p role="status">{visible.length} / {snapshot.rows.length} {t("Records")}</p>
   {notice?<p role="alert">{t(notice)}</p>:null}
   {preview?.owner===owner?<div className="crelavo-history-preview"><button type="button" onClick={()=>setPreview(null)}>{t("Close preview")}</button><video src={preview.url} controls playsInline preload="metadata"/></div>:null}
   {snapshot.rows.length===0?<p>{t(snapshot.unavailable.length?"No accessible records to display.":"No production records yet.")}</p>:
   visible.length===0?<p>{t("No matching productions.")}</p>:<div className="crelavo-history-scroll"><table><thead><tr>{["Production","Source","Status","Date","Credits","Actions"].map(s=><th key={s} scope="col">{t(s)}</th>)}</tr></thead><tbody>{visible.map(row=><tr key={row.source+":"+row.id}><td><span>{row.source==="Production requests"?row.title||t("Production"):t(row.title)}</span><small className="crelavo-history-id">{row.id}</small></td><td>{t(row.source)}</td><td>{t(labels[row.state]||row.state)}</td><td><time dateTime={row.created}>{new Date(row.created).toLocaleString(language)}</time></td><td>{row.credits===null?"—":row.credits.toLocaleString(language)}</td><td><div className="crelavo-history-actions">{row.delivery?<button type="button" disabled={!!busy} onClick={()=>void deliver(row,"download")}>{t("Download")} {row.delivery.toUpperCase()}</button>:null}{row.delivery==="mp4"&&["MAGI-2","Runway","Wan"].includes(row.source)?<button type="button" disabled={!!busy} onClick={()=>void deliver(row,"preview")}>{t("Preview")}</button>:null}<DashboardLink href={"/dashboard/studio"+(row.category?"?category="+encodeURIComponent(row.category):"")}>{t("Open Studio")}</DashboardLink></div></td></tr>)}</tbody></table></div>}
  </>}
 </section>
}
