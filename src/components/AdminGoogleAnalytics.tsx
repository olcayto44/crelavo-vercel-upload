"use client";
import {useEffect,useState} from "react";
type Live={active5Minutes:number;active30Minutes:number;updatedAt:string};
type Row={label:string;activeUsers:number;sessions:number;pageViews:number};
type History={updatedAt:string;timeZone:string|null;totals:{totalUsers:number;activeUsers:number;sessions:number;pageViews:number;averageSessionDuration:number};daily:{date:string;activeUsers:number;sessions:number;pageViews:number}[];pages:{label:string;pageViews:number;activeUsers:number}[];countries:Row[];sources:Row[];devices:Row[];thresholded:boolean};
const messages:Record<string,string>={not_configured:"Google Analytics okuma erişimi henüz tanımlanmadı.",invalid_property:"GA4 mülk kimliği sayısal olmalıdır.",invalid_credentials:"Servis hesabı yapılandırması geçersiz.",google_auth_failed:"Google kimlik doğrulaması başarısız.",api_disabled:"Google Analytics Data API etkin değil.",property_access_denied:"Servis hesabının GA4 mülkünü okuma izni yok veya mülk kimliği yanlış.",quota_exceeded:"Google API kota sınırına ulaşıldı.",report_unavailable:"Google raporu şu anda alınamıyor.",invalid_report:"Google rapor biçimi doğrulanamadı."};
const fmt=(n:number)=>n.toLocaleString("tr-TR");
const time=(s:string)=>new Date(s).toLocaleTimeString("tr-TR",{timeZone:"Europe/Istanbul"});
const duration=(v:number)=>Math.floor(v/60)+" dk "+Math.floor(v%60)+" sn";
function useReport<T>(url:string,interval:number,enabled=true){
 const [data,setData]=useState<T|null>(null),[error,setError]=useState("");
 useEffect(()=>{if(!enabled)return;let active=true,busy=false;let controller:AbortController|null=null;setData(null);setError("");
 async function load(){if(busy||document.hidden)return;busy=true;controller=new AbortController();try{const r=await fetch(url,{cache:"no-store",signal:controller.signal});const d=await r.json();if(!r.ok)throw Error(typeof d.error==="string"?d.error:"report_unavailable");if(active){setData(d);setError("")}}catch(e){if(active){setData(null);setError(e instanceof Error?e.message:"report_unavailable")}}finally{busy=false}}
 void load();const t=setInterval(load,interval);const show=()=>{if(!document.hidden)void load()};document.addEventListener("visibilitychange",show);return()=>{active=false;controller?.abort();clearInterval(t);document.removeEventListener("visibilitychange",show)}},[url,interval,enabled]);return {data,error};
}

type TrendKey="activeUsers"|"sessions"|"pageViews";
const trendLabels:Record<TrendKey,string>={activeUsers:"Aktif kullanıcı",sessions:"Oturum",pageViews:"Sayfa görüntüleme"};
const card:React.CSSProperties={border:"1px solid var(--border, #d8dee8)",borderRadius:12,padding:18,minWidth:0,background:"var(--card, transparent)"};
const grid:React.CSSProperties={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 280px),1fr))",gap:14};
const smallGrid:React.CSSProperties={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 150px),1fr))",gap:10};
const muted:React.CSSProperties={color:"var(--muted, #737b89)",fontSize:12,lineHeight:1.5};
const accent="#4285f4";
function Metric({label,value,detail}:{label:string;value:string;detail?:string}){return <div style={{...card,padding:14}}><div style={muted}>{label}</div><strong style={{display:"block",fontSize:30,lineHeight:1.25,marginBlock:6,fontVariantNumeric:"tabular-nums",fontWeight:600}}>{value}</strong>{detail&&<div style={muted}>{detail}</div>}</div>}
function Panel({title,subtitle,children}:{title:string;subtitle?:string;children:React.ReactNode}){return <section style={card}><h3 style={{margin:0,fontSize:16,fontWeight:600}}>{title}</h3>{subtitle&&<p style={{...muted,margin:"5px 0 14px"}}>{subtitle}</p>}{children}</section>}
function Trend({data,metric}:{data:History["daily"];metric:TrendKey}){
 const sorted=[...data].sort((a,b)=>a.date.localeCompare(b.date));const maximum=Math.max(1,...sorted.map(x=>x[metric]));const ceiling=Math.max(4,Math.ceil(maximum/4)*4);
 const w=720,h=235,left=48,right=20,top=17,bottom=35,plotW=w-left-right,plotH=h-top-bottom;
 const x=(i:number)=>sorted.length===1?left+plotW/2:left+i*plotW/(sorted.length-1);
 const y=(n:number)=>top+plotH*(1-n/ceiling);
 const points=sorted.map((v,i)=>x(i)+","+y(v[metric])).join(" ");
 const date=(s:string)=>s.slice(6,8)+"."+s.slice(4,6);
 const axisIndices=new Set([0,Math.floor((sorted.length-1)/4),Math.floor((sorted.length-1)/2),Math.floor((sorted.length-1)*3/4),sorted.length-1]);
 if(!sorted.length)return <p style={muted}>Bu tarih aralığında günlük veri bulunamadı.</p>;
 return <><svg viewBox={"0 0 "+w+" "+h} width="100%" role="img" aria-label={trendLabels[metric]+" günlük grafiği"} style={{display:"block",marginTop:12,minHeight:145}}>
 {[0,1,2,3,4].map(i=>{const v=ceiling*i/4;return <g key={i}><line x1={left} x2={w-right} y1={y(v)} y2={y(v)} stroke="currentColor" opacity=".13"/><text x={left-8} y={y(v)+4} fontSize="11" fill="currentColor" opacity=".7" textAnchor="end">{fmt(v)}</text></g>})}
 {sorted.length>1&&<><polygon points={x(0)+","+y(0)+" "+points+" "+x(sorted.length-1)+","+y(0)} fill={accent} opacity=".1"/><polyline points={points} fill="none" stroke={accent} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/></>}
 {sorted.map((v,i)=><g key={v.date}><circle cx={x(i)} cy={y(v[metric])} r={sorted.length>15?2.5:4} fill={accent}><title>{date(v.date)+": "+fmt(v[metric])}</title></circle>{axisIndices.has(i)&&<text x={x(i)} y={h-12} fontSize="11" fill="currentColor" opacity=".75" textAnchor="middle">{date(v.date)}</text>}</g>)}
 </svg><details><summary style={{cursor:"pointer",...muted}}>Günlük değerleri görüntüle</summary><div style={{overflowX:"auto"}}><table><thead><tr><th>Tarih</th><th>Aktif kullanıcı</th><th>Oturum</th><th>Görüntüleme</th></tr></thead><tbody>{sorted.map(r=><tr key={r.date}><td>{date(r.date)+"."+r.date.slice(0,4)}</td><td>{fmt(r.activeUsers)}</td><td>{fmt(r.sessions)}</td><td>{fmt(r.pageViews)}</td></tr>)}</tbody></table></div></details></>
}
function Bars({rows,unit}:{rows:{label:string;value:number}[];unit:string}){
 const max=Math.max(1,...rows.map(r=>r.value));
 if(!rows.length)return <p style={muted}>Veri yok.</p>;
 return <div style={{display:"grid",gap:12,marginTop:12}}>{rows.map(r=><div key={r.label}><div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"baseline",fontSize:13}}><span style={{overflowWrap:"anywhere",minWidth:0}}>{r.label}</span><strong style={{whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums"}}>{fmt(r.value)}</strong></div><div role="img" aria-label={r.label+": "+fmt(r.value)+" "+unit} style={{height:5,marginTop:6,borderRadius:8,background:"rgba(66,133,244,.13)"}}><div style={{width:(r.value/max*100)+"%",background:accent,height:"100%",borderRadius:8}}/></div></div>)}</div>
}
function Breakdown({title,rows,metric="activeUsers"}:{title:string;rows:Row[];metric?:"activeUsers"|"sessions"}){
 return <Panel title={title} subtitle={trendLabels[metric]+" · seçilen dönem"}><Bars rows={rows.slice(0,7).map(r=>({label:r.label,value:r[metric]}))} unit={trendLabels[metric]}/>{rows.length>0&&<details style={{marginTop:14}}><summary style={{cursor:"pointer",...muted}}>Tüm rapor satırları</summary><div style={{overflowX:"auto"}}><table><thead><tr><th>Boyut</th><th>Aktif kullanıcı</th><th>Oturum</th><th>Görüntüleme</th></tr></thead><tbody>{rows.map(r=><tr key={r.label}><td style={{overflowWrap:"anywhere"}}>{r.label}</td><td>{fmt(r.activeUsers)}</td><td>{fmt(r.sessions)}</td><td>{fmt(r.pageViews)}</td></tr>)}</tbody></table></div></details>}</Panel>
}
export function AdminGoogleAnalytics({compact=false}:{compact?:boolean}){
 const [days,setDays]=useState(7),[metric,setMetric]=useState<TrendKey>("activeUsers");
 const live=useReport<Live>("/api/admin/google-analytics?mode=live",30000);
 const history=useReport<History>("/api/admin/google-analytics?mode=history&days="+days,300000,!compact);
 const h=history.data;
 return <section className="card admin-wide-card" style={{marginBlock:12,padding:16}}>
 <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:16}}><div><span style={{...muted,color:accent,fontWeight:700,letterSpacing:1}}>CRELAVO ANALYTICS · GA4</span><h2 style={{fontSize:22,margin:"5px 0"}}>{compact?"Gerçek zamanlı trafik":"Trafik ve etkileşim özeti"}</h2><p style={{...muted,margin:0}}>Google Analytics · Ana trafik kaynağı</p></div><nav aria-label="Analytics raporları" style={{display:"flex",gap:8,flexWrap:"wrap"}}><a className="btn secondary" href="/admin/live">Gerçek zamanlı</a><a className="btn secondary" href="/admin/analytics">Raporlar</a></nav></header>
 {live.error?<p role="status">{messages[live.error]??messages.report_unavailable} Sayılar sıfır olarak gösterilmez.</p>:!live.data?<p role="status">Google bağlantısı kontrol ediliyor…</p>:<><div style={{...smallGrid,gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 190px),1fr))"}}><Metric label="Son 30 dakikadaki aktif kullanıcı" value={fmt(live.data.active30Minutes)} detail="Google · 30 dakika"/><Metric label="Son 5 dakikadaki aktif kullanıcı" value={fmt(live.data.active5Minutes)} detail="Google · 5 dakika"/></div><p style={{...muted,margin:"9px 0 18px"}}><span style={{color:"#16834b",fontWeight:700}}>● Bağlı</span> · {time(live.data.updatedAt)} (İstanbul) · 30 saniyede bir yenilenir. Aktif kullanıcılar eşzamanlı bağlantı sayısı değildir.</p></>}
 {!compact&&<><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap",marginBlock:18}}><h3 style={{margin:0,fontSize:18}}>Dönem özeti</h3><div className="button-nav" aria-label="Rapor dönemi">{[[1,"Bugün"],[7,"Son 7 gün"],[30,"Son 30 gün"]].map(([n,label])=><button type="button" key={n} className={days===n?"btn":"btn secondary"} aria-pressed={days===n} onClick={()=>setDays(Number(n))}>{label}</button>)}</div></div>
 {history.error?<p role="status">{messages[history.error]??messages.report_unavailable}</p>:!h?<p role="status">Google dönem raporu yükleniyor…</p>:<>
 <div style={smallGrid}><Metric label="Aktif kullanıcı" value={fmt(h.totals.activeUsers)}/><Metric label="Tekil kullanıcı" value={fmt(h.totals.totalUsers)}/><Metric label="Oturum" value={fmt(h.totals.sessions)}/><Metric label="Görüntüleme" value={fmt(h.totals.pageViews)}/><Metric label="Ort. oturum süresi" value={duration(h.totals.averageSessionDuration)}/></div>
 <p style={{...muted,margin:"10px 0 14px"}}>Rapor saat dilimi: {h.timeZone??"Google ayarı"} · Güncellendi: {time(h.updatedAt)} (İstanbul) · Bugünün verileri işleme gecikmesi içerebilir.</p>
 <Panel title="Zaman içindeki trafik" subtitle="Günlük GA4 ölçümü"><div className="button-nav" style={{marginTop:10}}>{(Object.keys(trendLabels) as TrendKey[]).map(k=><button type="button" key={k} className={metric===k?"btn":"btn secondary"} aria-pressed={metric===k} onClick={()=>setMetric(k)}>{trendLabels[k]}</button>)}</div><Trend data={h.daily} metric={metric}/></Panel>
 <div style={{...grid,marginTop:14}}><Breakdown title="Trafik kaynakları" rows={h.sources} metric="sessions"/><Breakdown title="Ülkelere göre kullanıcılar" rows={h.countries}/><Breakdown title="Cihaz kategorileri" rows={h.devices}/><Panel title="Popüler sayfalar" subtitle="Görüntüleme sayısına göre"><Bars rows={h.pages.slice(0,7).map(r=>({label:r.label,value:r.pageViews}))} unit="görüntüleme"/>{h.pages.length>0&&<details style={{marginTop:14}}><summary style={{cursor:"pointer",...muted}}>Tüm rapor satırları</summary><div style={{overflowX:"auto"}}><table><thead><tr><th>Sayfa</th><th>Görüntüleme</th><th>Aktif kullanıcı</th></tr></thead><tbody>{h.pages.map(r=><tr key={r.label}><td style={{overflowWrap:"anywhere"}}>{r.label}</td><td>{fmt(r.pageViews)}</td><td>{fmt(r.activeUsers)}</td></tr>)}</tbody></table></div></details>}</Panel></div>
 {h.thresholded&&<p style={muted}>Google gizlilik eşiklerini uygulamış olabilir. Alt satırlar toplamla birebir eşleşmeyebilir.</p>}
 </>}</>}
 <p style={{...muted,marginBottom:0}}>Google trafik verileri ile Crelavo üyelik, ödeme ve dönüşüm kayıtları farklı ölçümlerdir; birbirine eklenmez.</p>
 </section>
}
