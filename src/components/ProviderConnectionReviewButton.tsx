"use client";
import {useState} from "react";
type Row={provider:string;status:string;productionVerified:false};
export function ProviderConnectionReviewButton(){
 const [busy,setBusy]=useState(false),[data,setData]=useState<{environment:string;rows:Row[]}|null>(null),[error,setError]=useState("");
 async function check(){if(busy)return;setBusy(true);setData(null);setError("");try{const r=await fetch("/api/admin/provider-connection-review",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(20000)}),d=await r.json();if(!r.ok||d.generationStarted!==false||!Array.isArray(d.rows))throw Error("review_failed");setData(d)}catch{setError("Denetim yapılamadı. Yönetici oturumunu ve erişimi kontrol edin.")}finally{setBusy(false)}}
 return <section className="card admin-wide-card"><h2>Bu ortamın gerçek API erişimleri</h2><p>Mevcut sunucu anahtarlarını kullanır. Üretim çağrısı, müşteri kredi kesintisi veya ayar değişikliği yapmaz. Üretim yetkisi ayrıca doğrulanmalıdır.</p><button className="btn" type="button" disabled={busy} onClick={()=>void check()}>{busy?"Kontrol ediliyor…":"Mevcut API bağlantılarını kontrol et"}</button>{error&&<p role="status">{error}</p>}{data&&<><p>Ortam: {data.environment}</p><div className="admin-table-wrap"><table className="table"><thead><tr><th>Servis</th><th>Bağlantı sonucu</th><th>Üretim</th></tr></thead><tbody>{data.rows.map(r=><tr key={r.provider}><td>{r.provider}</td><td>{r.status}</td><td>Doğrulanmadı</td></tr>)}</tbody></table></div></>}</section>
}
