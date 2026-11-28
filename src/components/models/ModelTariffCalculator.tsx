"use client";
import {useState} from "react";
import {providerIds,modelProviderRegistry,quoteProvider,proposeSalePrice,type ProviderId} from "@/lib/model-provider-router";
export function ModelTariffCalculator(){
 const [provider,setProvider]=useState<ProviderId>("poyo"),[seconds,setSeconds]=useState("5"),[overhead,setOverhead]=useState(""),[margin,setMargin]=useState(""),[netCredit,setNetCredit]=useState("");
 const quote=quoteProvider(provider,Number(seconds));
 const toMicro=(s:string)=>s.trim()&&/^\d+(\.\d{1,6})?$/.test(s)?Math.round(Number(s)*1000000):NaN;
 let result:ReturnType<typeof proposeSalePrice>|null=null;
 if(quote&&margin.trim()&&/^\d+(\.\d{1,2})?$/.test(margin))try{result=proposeSalePrice(quote.estimatedMicroUsd,toMicro(overhead),Math.round(Number(margin)*100),toMicro(netCredit))}catch{/* Invalid or missing input: no quote. */}
 const usd=(n:number)=>"$"+(n/1000000).toFixed(6).replace(/0+$/,"").replace(/\.$/,"");
 return <section className="card admin-wide-card"><h2>MAGI-2 satış tarifesi hesaplama</h2><p>Planlama aracı. Sağlayıcı fiyatı tahminidir; komisyon ve vergi sonrası net kredi değeri ile işlem başına diğer giderleri yönetici girer. Hesaplama kayıt oluşturmaz, fiyat yayımlamaz ve kredi kesmez.</p><div className="admin-info-grid">
 <label>Sağlayıcı<select value={provider} onChange={e=>setProvider(e.target.value as ProviderId)}>{providerIds.map(id=><option key={id} value={id}>{modelProviderRegistry[id].label}</option>)}</select></label>
 <label>Video süresi (4–30 saniye)<input type="number" min={4} max={30} step={1} value={seconds} onChange={e=>setSeconds(e.target.value)}/></label>
 <label>Diğer giderler (USD / video)<input type="number" min={0} step="0.000001" value={overhead} onChange={e=>setOverhead(e.target.value)} placeholder="Örn. 0.02"/></label>
 <label>Hedef brüt katkı marjı (%)<input type="number" min={0} max={90} step="0.01" value={margin} onChange={e=>setMargin(e.target.value)} placeholder="Örn. 40"/></label>
 <label>Net müşteri kredi değeri (USD / kredi)<input type="number" min="0.000001" step="0.000001" value={netCredit} onChange={e=>setNetCredit(e.target.value)} placeholder="Onaylı net değer"/></label>
 </div><div className="admin-info-grid"><div><span>Sağlayıcı maliyet tahmini</span><strong>{quote?usd(quote.estimatedMicroUsd):"—"}</strong></div><div><span>Toplam gider tahmini</span><strong>{result?usd(result.totalCostMicroUsd):"—"}</strong></div><div><span>Gerekli net satış geliri</span><strong>{result?usd(result.minimumNetRevenueMicroUsd):"—"}</strong></div><div><span>Önerilen müşteri kredisi</span><strong>{result?result.proposedCustomerCredits:"—"}</strong></div></div><p role="status">{result?"Onaylanmamış öneri. Net kâr ve gerçek fatura değildir.":"Geçerli maliyet, marj ve net kredi değeri girin."}</p></section>;
}
