"use client";
import {useEffect,useState} from "react";
import {useAuth} from "@/components/auth/AuthProvider";
import {authHeaders,requireVerifiedBrowserUser} from "@/lib/auth-guards";
import {DashboardLink,useDashboardLanguage} from "@/components/DashboardLanguage";

type Row={id:string;source:string;title:string;state:string;created:string;credits:number|null;category:string};
type Snapshot={owner:string;rows:Row[];unavailable:string[];loading:boolean};
const sources=[
 {name:"MAGI-2",path:"/api/studio/video-live-reservation",category:"video"},
 {name:"Runway",path:"/api/studio/runway-customer",category:"video"},
 {name:"Wan",path:"/api/studio/wan-customer",category:"video"},
 {name:"FLUX",path:"/api/studio/flux-customer",category:"image"},
 {name:"Music",path:"/api/studio/music-customer",category:"music_video"},
 {name:"Voice",path:"/api/studio/spoken-customer?kind=speech",category:"voice_clone"},
 {name:"Voice clone",path:"/api/studio/spoken-customer?kind=voiceclone",category:"voice_clone"},
 {name:"Avatar",path:"/api/studio/spoken-customer?kind=avatar",category:"avatar"}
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
  return [{id,source,title:source==="Production requests"?str(x.title,type):source,state:str(x.state??x.status,"unknown"),created,credits:count(x.credits??x.estimated_credits),category:category||(/website/i.test(type)?"website":"")}];
 });
}
export function ProductionHistory(){
 const {user}=useAuth();const owner=user?.id||"";
 const {language,t}=useDashboardLanguage();
 const [reload,setReload]=useState(0);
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
 return <section className="cdx-card crelavo-production-history" aria-labelledby="production-history-title">
  <div className="crelavo-history-heading"><h2 id="production-history-title">{t("Production history")}</h2><button type="button" className="cdx-btn-ghost" onClick={()=>setReload(n=>n+1)} disabled={snapshot?.loading}>{t("Refresh")}</button></div>
  <p>{t("Recent records from connected production histories. Credits shown are recorded estimates or reservations, not necessarily final charges.")}</p>
  {!snapshot||snapshot.loading?<p role="status">{t("Loading production history…")}</p>:<>
   {snapshot.unavailable.length>0?<p role="status">{t("Some histories could not be accessed. Results may be incomplete.")} ({snapshot.unavailable.map(t).join(", ")})</p>:null}
   {snapshot.rows.length===0?<p>{t(snapshot.unavailable.length?"No accessible records to display.":"No production records yet.")}</p>:
   <div className="crelavo-history-scroll"><table><thead><tr>{["Production","Source","Status","Date","Credits","Studio"].map(s=><th key={s} scope="col">{t(s)}</th>)}</tr></thead><tbody>{snapshot.rows.map(row=><tr key={row.source+":"+row.id}><td>{row.title||t("Production")}</td><td>{t(row.source)}</td><td>{t(labels[row.state]||row.state)}</td><td><time dateTime={row.created}>{new Date(row.created).toLocaleString(language)}</time></td><td>{row.credits===null?"—":row.credits.toLocaleString(language)}</td><td><DashboardLink href={"/dashboard/studio"+(row.category?"?category="+encodeURIComponent(row.category):"")}>{t("Open Studio")}</DashboardLink></td></tr>)}</tbody></table></div>}
  </>}
 </section>
}
