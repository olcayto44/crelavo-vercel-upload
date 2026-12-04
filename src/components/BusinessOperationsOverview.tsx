import Link from "next/link";
import {businessBudget,type BusinessConfig} from "@/lib/business-sales-config";
import {businessWhopPlans,type BusinessWhopKey} from "@/lib/business-whop-plans";
import {supabaseAdmin} from "@/lib/supabase";

const counters=[["business_brand_workspaces","Marka kayıtları"],["business_brand_products","Ürün kayıtları"],["business_brand_characters","Marka karakterleri"],["business_creative_terms","Abonelik dönemleri"],["business_media_queue","Üretim kuyruğu"],["business_creative_image_artifacts","Görsel dosya kayıtları"],["business_creative_video_artifacts","Video dosya kayıtları"]] as const;

// Owner-only server component. The parent page checks owner before rendering.
// Counts are aggregate records, not payments, revenue, or proof of delivery.
export async function BusinessOperationsOverview({config}:{config:BusinessConfig|null}){
 const db=supabaseAdmin();
 const [counts,buckets]=await Promise.all([
 Promise.all(counters.map(async ([table,label])=>{try{const r=await db.from(table).select("*",{count:"exact",head:true});return {label,count:r.error?null:r.count};}catch{return {label,count:null};}})),
 (async()=>{try{const r=await db.storage.listBuckets();return r.error?null:r.data;}catch{return null;}})()]);
 const bucketNames=["business-creative-images-private","business-creative-videos-private"];
 return <section className="card" id="business-admin-operations"><h2>Business operasyon merkezi</h2><p>Mevcut ortamın salt okunur verileri. Kayıt sayısı aktif abonelik, tahsil edilmiş gelir veya doğrulanmış teslimat anlamına gelmez.</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,160px),1fr))",gap:12}}>{counts.map(c=><article key={c.label} style={{border:"1px solid var(--cr-line,#35405a)",padding:12,borderRadius:10}}><p>{c.label}</p><strong>{c.count??"Doğrulanamadı"}</strong></article>)}</div>
 <h3>Özel teslimat depoları</h3><ul>{bucketNames.map(name=>{const b=buckets?.find(x=>x.id===name);return <li key={name}>{name}: {buckets===null?"Doğrulanamadı":!b?"Eksik":b.public?"Uyarı: public":"Private — dosya teslimatı ayrıca test edilmeli"}</li>})}</ul>
 <h3>Paket ve ödeme eşlemesi</h3><p>Plan kimliğinin tanımlı olması gerçek checkout veya abonelik aktivasyonu kanıtı değildir.</p>
 {config?<div style={{overflowX:"auto"}}><table style={{width:"100%",minWidth:520,textAlign:"left"}}><thead><tr><th scope="col">Paket</th><th scope="col">Dönem</th><th scope="col">Teklif USD</th><th scope="col">Plan eşlemesi</th></tr></thead><tbody>{config.packages.flatMap(p=>(["monthly","annual"] as const).map(b=><tr key={p.id+"_"+b}><th scope="row">{p.name}</th><td>{b==="monthly"?"Aylık":"Yıllık"}</td><td>{businessBudget(p.price,b,config.annualDiscount).totalUSD.toFixed(2)}</td><td>{businessWhopPlans[(p.id+"_"+b) as BusinessWhopKey].planId?"Tanımlı — Whop doğrulaması gerekli":"Eksik"}</td></tr>))}</tbody></table></div>:<p>Teklif ayarları okunamadı.</p>}
 <h3>Kontrol ve raporlama</h3><div className="button-nav"><a className="btn secondary" href="#business-admin-whop">Whop plan kontrolü</a><a className="btn secondary" href="#business-payment-proof">Ödeme kanıtı</a><a className="btn secondary" href="#business-cost-review">Maliyet kontrolü</a><a className="btn secondary" href="#business-queue-preflight">Üretim ön kontrolü</a><Link className="btn secondary" href="/admin/finance">Genel finans</Link><Link className="btn secondary" href="/admin/inbox">Müşteri teklifleri</Link></div>
 <p>Canlı satış, otomatik üretim ve indeksleme için ayrı kabul gereklidir. Bu ekran hiçbir ödeme veya üretim başlatmaz.</p></section>;
}
