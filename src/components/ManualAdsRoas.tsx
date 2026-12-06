"use client";
import {useState} from "react";
export function ManualAdsRoas(){
 const [spend,setSpend]=useState(""),[revenue,setRevenue]=useState(""),[currency,setCurrency]=useState("TRY");
 const n=(raw:string)=>raw.trim()===""?null:Number(raw.replace(",","."));
 const cost=n(spend),sales=n(revenue);
 const valid=cost!==null&&Number.isFinite(cost)&&cost>0&&sales!==null&&Number.isFinite(sales)&&sales>=0;
 const fmt=new Intl.NumberFormat("tr-TR",{maximumFractionDigits:2});
 return <section className="card admin-wide-card"><h2>Manuel ROAS kontrolü</h2><p>Google Ads raporundan aynı dönem, aynı kampanya ve aynı para birimindeki gerçek reklam harcamasını ve reklamla ilişkilendirilen doğrulanmış satış değerini girin. Bu hesaplama veri kaydetmez, reklam veya ödeme sistemine yazmaz. Dönüşüm aktarımı doğrulanana kadar otomatik ROAS gösterilmez.</p><div style={{display:"grid",gap:12,maxWidth:560}}><label>Para birimi <select value={currency} onChange={e=>setCurrency(e.target.value)}><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option></select></label><label>Gerçekleşen reklam maliyeti ({currency}) <input type="text" inputMode="decimal" value={spend} onChange={e=>setSpend(e.target.value)} placeholder="Örn. 199,30"/></label><label>Reklama atfedilen satış değeri ({currency}) <input type="text" inputMode="decimal" value={revenue} onChange={e=>setRevenue(e.target.value)} placeholder="Doğrulanmış değeri girin"/></label><strong aria-live="polite">{valid?"ROAS: "+fmt.format(sales!/cost!)+"× ("+fmt.format(sales!/cost!*100)+"%)":"ROAS: — (harcama ve satış değeri gerekli)"}</strong><small>ROAS kâr değildir; üretim giderleri, işlem ücretleri, iadeler ve vergiler ayrıca hesaplanmalıdır.</small></div></section>;
}
