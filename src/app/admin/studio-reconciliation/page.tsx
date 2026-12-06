import {cookies} from "next/headers";
import Link from "next/link";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {AdminLoginPanel} from "@/components/AdminLoginPanel";
import {AdminShell} from "@/components/AdminShell";
import {supabaseAdmin} from "@/lib/supabase";
import {isOwnerMonitorAllowed,readReconciliationMetrics} from "@/lib/studio-agent/reconciliation-monitor";
import {stageEnvironment} from "@/lib/studio-agent/stage-environment";
import {summarizeStabilityPilot,normalizeStabilityEnhanceRow} from "@/lib/studio-stability-pilot-cost-report";
import {videoEditPilotSources,summarizeVideoEditPilots} from "@/lib/studio-video-edit-admin-report";
import {whopPaymentReadiness} from "@/lib/studio-agent/whop-readiness";

export const dynamic="force-dynamic";
export default async function StudioReconciliationPage(){
 const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
 if(!session)return <AdminLoginPanel/>;
 if(!isOwnerMonitorAllowed(session.email,getExpectedAdminEmail()))return <AdminShell title="Studio mutabakat"><section className="card admin-wide-card"><p>Bu finansal izleme ekranı yalnızca site sahibi içindir.</p></section></AdminShell>;
 const metrics=await readReconciliationMetrics(async metric=>{
  const {count,error}=await supabaseAdmin().from(metric.table).select("*",{count:"exact",head:true}).eq(metric.column,metric.value).abortSignal(AbortSignal.timeout(5000));
  return {count,error};
 });
 // Never query the pilot journal through the production database.
 let pilot:ReturnType<typeof summarizeStabilityPilot>=null;
 if(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/studio-live-video-settings-20261129"){
  try{const e=stageEnvironment();if(e?.scope==="isolated"){const result=await e.db.from("studio_stability_pilot_receipts").select("operation,state,expected_provider_credits,evidence").eq("suite","stability-acceptance-20261204-v1").limit(4).abortSignal(AbortSignal.timeout(5000));const enhance=await e.db.from("studio_stability_enhance_pilot").select("state,expected_provider_credits,evidence").eq("id","conservative-20261204-v1").abortSignal(AbortSignal.timeout(5000)).maybeSingle();if(!result.error){const row=enhance.error?null:normalizeStabilityEnhanceRow(enhance.data);pilot=summarizeStabilityPilot([...(result.data??[]),...(row?[row]:[])]);}}}catch{/* unavailable is not zero */}
 }
 // Production evidence is a single invoker-secured view, not a test journal or invoice total.
 let liveCosts:{lane:string;provider:string;operation:string;recorded_attempts:number;cost_evidence_count:number;unconfirmed_cost_count:number;verified_settlement_count:number;usage_micro_usd:number|null;invoice_micro_usd:number|null;estimated_micro_usd:number|null}[]|null=null;
 if(process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"){
  try{
   const r=await supabaseAdmin().from("studio_provider_cost_overview").select("lane,provider,operation,recorded_attempts,cost_evidence_count,unconfirmed_cost_count,verified_settlement_count,usage_micro_usd,invoice_micro_usd,estimated_micro_usd").order("lane").order("provider").order("operation").limit(100).abortSignal(AbortSignal.timeout(5000));
   const validCount=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
   const validMoney=(v:unknown)=>v===null||validCount(v);
   if(!r.error&&Array.isArray(r.data)&&r.data.length<100&&r.data.every(x=>["video","image","stage","media","video_edit","website","probe"].includes(x.lane)&&typeof x.provider==="string"&&typeof x.operation==="string"&&[x.recorded_attempts,x.cost_evidence_count,x.unconfirmed_cost_count,x.verified_settlement_count].every(validCount)&&x.cost_evidence_count+x.unconfirmed_cost_count===x.recorded_attempts&&x.verified_settlement_count<=x.cost_evidence_count&&[x.usage_micro_usd,x.invoice_micro_usd,x.estimated_micro_usd].every(validMoney)))liveCosts=r.data;
  }catch{/* No report on failed reads. */}
 }
 // Probe classifications are diagnostic only: never present local rejections as invoice receipts.
 let probeDispositions:{provider:string;disposition:string;records:number}[]|null=null;
 const dispositionLabels:Record<string,string>={not_claimed:"Henüz alınmamış",local_preflight_rejected:"API çağrısı öncesi durdurulmuş",output_cost_unconfirmed:"Çıktı mevcut · maliyet kanıtı bekliyor",outcome_cost_unconfirmed:"Sonuç ve maliyet incelemesi"};
 if(process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"){
  try{const r=await supabaseAdmin().from("studio_provider_probe_reconciliation").select("provider,disposition,records").order("provider").order("disposition").limit(30).abortSignal(AbortSignal.timeout(5000));
   if(!r.error&&Array.isArray(r.data)&&r.data.length<30&&r.data.every(x=>["gemini","minimax","runway","stability","unknown"].includes(x.provider)&&Object.prototype.hasOwnProperty.call(dispositionLabels,x.disposition)&&Number.isSafeInteger(x.records)&&x.records>0))probeDispositions=r.data;
  }catch{/* Unknown is not zero. */}
 }
 let recovery:{lane:string;last_state:string;last_checked_at:string;checks:number;processed:number}[]|null=null;
 if(process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"){try{const r=await supabaseAdmin().from("studio_central_recovery_status").select("lane,last_state,last_checked_at,checks,processed").order("lane").abortSignal(AbortSignal.timeout(5000));if(!r.error&&r.data&&r.data.every(v=>["stage","expired_video","image_no_charge"].includes(v.lane)&&Number.isSafeInteger(v.checks)&&Number.isSafeInteger(v.processed)&&v.processed<=v.checks))recovery=r.data}catch{/* unavailable is not idle */}}
 let providerReads:{name:string;state:string;httpStatus?:number;detail?:Record<string,unknown>}[]|null=null;
 let providerReadAt:string|null=null;
 if(process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"){try{
 const r=await supabaseAdmin().from("studio_video_provider_preflight").select("state,completed_at,result").eq("suite","video-provider-readiness-v2").maybeSingle();
 if(!r.error&&r.data?.state==="complete"&&Array.isArray(r.data.result)&&r.data.result.length===9&&r.data.result.every((v:any)=>["poyo-magi-2","runway-gen4.5","fal-wan-2.2","fal-enhance-upscale","fal-background","fal-object","fal-subtitles","fal-billing","minimax-hailuo-2.3"].includes(v.name)&&["verified_read","key_missing","configured_only","read_unconfirmed"].includes(v.state))){providerReads=r.data.result;providerReadAt=r.data.completed_at;}
 }catch{/* No readiness claim on failed reads. */}}
 // Isolated pilot reports never use the production admin client or enter live profit totals.
 let videoEditPilot:ReturnType<typeof summarizeVideoEditPilots>|null=null;
 if(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="release/video-delivery-verification-20261206"){
  try{
   const e=stageEnvironment();
   if(e?.scope==="isolated"){
    const rows=await Promise.all(videoEditPilotSources.map(async source=>{
     try{const r=await e.db.from(source.table).select("id,model,estimated_micro_usd,state,task_id,receipt").eq("id",source.id).abortSignal(AbortSignal.timeout(5000)).maybeSingle();return r.error?null:r.data;}catch{return null;}
    }));
    videoEditPilot=summarizeVideoEditPilots(rows);
   }
  }catch{/* unavailable is not zero */}
 }
 // Owner-only launch evidence. Read-only; gross payment records cannot prove net credit income.
 let launch:{fulfilled:number|null;enabledEditTariffs:number|null;customerPolicy:boolean|null;workerConfigured:boolean;dispatchConfigured:boolean;publicConfigured:boolean}|null=null;
 if(process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"){
  const db=supabaseAdmin();
  const safeCount=async(table:string,column:string,value:string|boolean)=>{
   try{const r=await db.from(table).select("*",{count:"exact",head:true}).eq(column,value).abortSignal(AbortSignal.timeout(5000));return !r.error&&typeof r.count==="number"&&Number.isSafeInteger(r.count)&&r.count>=0?r.count:null;}catch{return null}
  };
  const policy=async()=>{try{const r=await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).abortSignal(AbortSignal.timeout(5000)).maybeSingle();return !r.error&&typeof r.data?.enabled==="boolean"?r.data.enabled:null;}catch{return null}};
  const [fulfilled,enabledEditTariffs,customerPolicy]=await Promise.all([safeCount("payment_fulfillments","status","fulfilled"),safeCount("studio_video_edit_tariffs","enabled",true),policy()]);
  launch={fulfilled,enabledEditTariffs,customerPolicy,workerConfigured:process.env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED==="1",dispatchConfigured:process.env.CRELAVO_VIDEO_CUSTOMER_DISPATCH_ENABLED==="1",publicConfigured:process.env.CRELAVO_VIDEO_CUSTOMER_PUBLIC_ENABLED==="1"};
 }
 const whopRead=launch?await whopPaymentReadiness():null;
 const money=(value:number|null)=>value===null?"Doğrulanmadı":"$"+(value/1000000).toFixed(6);
 const observedAt=new Date().toLocaleString("tr-TR",{timeZone:"Europe/Istanbul"});
 return <AdminShell title="Studio ödeme ve üretim mutabakatı" description="Salt okunur, site sahibine özel işlem durumları.">
  <section className="card admin-wide-card">
   <div className="admin-info-grid"><div><span>Aktif ödeme altyapısı</span><strong>Whop</strong></div><div><span>Stripe</span><strong>Pasif / mevcut altyapı</strong></div><div><span>İzleme zamanı (TR)</span><strong>{observedAt}</strong></div><div><span>Yetki</span><strong>Salt okunur</strong></div></div>
   <p>Bu sayfa ödeme başlatmaz, kredi yüklemez, iade yapmaz ve üretim tetiklemez. Kayıt sayıları ayrı sorgulardan gelir; tek bir tutarlı finansal anlık görüntü veya sağlayıcı doğrulaması değildir.</p>
  </section>
  <section className="card admin-wide-card">
   <h2>Mevcut veritabanı kayıtları</h2>
   <div className="admin-info-grid">{metrics.map(metric=><div key={metric.id}><span>{metric.label}</span><strong>{metric.state==="observed"?metric.count.toLocaleString("tr-TR"):"Veri alınamadı"}</strong><small>{metric.state==="observed"?"Kayıt sayısı (tüm dönemler)":"Sorgu doğrulanamadı; sıfır kabul edilmez"}</small></div>)}</div>
   <p>Whop fulfillment kayıtları muhasebe denetim görünümüdür; tek başına tahsilat veya doğru kredi yükleme kanıtı değildir. İade/itiraz inceleme bildirimleri otomatik kredi kesintisi veya kesin para iadesi kanıtı değildir. Website kayıtları mevcut rezervasyon defterinin durumudur.</p>
   <Link href="/admin/finance">Finans ekranına git</Link>
  </section>
  <section className="card admin-wide-card">
   <h2>Canlı sağlayıcı maliyet kanıtları</h2>
   <p>Kullanım kaydı, incelenmiş fatura ve tahmini ücret ayrı gösterilir. Kayıt yokluğu veya bağlantı hatası sıfır maliyet değildir. İşlem grupları ayrı defterlerden geldiğinden birleşik fatura toplamı hesaplanmaz. Probe satırları test girişimlerini içerir; sağlayıcıya ulaşıldığını ya da ücret kesildiğini tek başına kanıtlamaz.</p>
   {liveCosts===null?<p>Canlı maliyet görünümü doğrulanamadı veya bu ortamda kapalı.</p>:liveCosts.length===0?<p>Canlı sağlayıcı girişimi kaydedilmemiş.</p>:<div style={{overflowX:"auto"}}><table><thead><tr><th>Üretim</th><th>Sağlayıcı / işlem</th><th>Girişim</th><th>Kullanım USD</th><th>Fatura USD</th><th>Tahmin USD</th><th>Maliyet kanıtı eksik</th><th>Doğrulanmış tahsilat</th></tr></thead><tbody>{liveCosts.map(x=><tr key={x.lane+":"+x.provider+":"+x.operation}><td>{x.lane}</td><td>{x.provider} / {x.operation}</td><td>{x.recorded_attempts}</td><td>{money(x.usage_micro_usd)}</td><td>{money(x.invoice_micro_usd)}</td><td>{money(x.estimated_micro_usd)}</td><td>{x.unconfirmed_cost_count}</td><td>{x.verified_settlement_count}</td></tr>)}</tbody></table></div>}
  </section>
  <section className="card admin-wide-card">
   <h2>Video ticari açılış kontrolü</h2>
   {whopRead&&<div className="admin-info-grid"><div><span>Whop API ödeme okuma erişimi</span><strong>{whopRead.state==="verified_read"?"Doğrulandı":whopRead.state==="configuration_required"?"Şirket kimliği veya API yapılandırması gerekli":"Doğrulanmadı"}</strong><small>Salt okunur bağlantı; gerçek satış veya ödeme aktivasyonu kanıtı değildir.</small></div><div><span>Son ödeme kaydı</span><strong>{whopRead.state==="verified_read"?(whopRead.paymentRecordPresent?"Kayıt mevcut":"Kayıt bulunamadı"):"Doğrulanmadı"}</strong><small>Kesinti sonrası tutar alanı: {whopRead.state==="verified_read"?(whopRead.feeFieldPresent?"Mevcut":"Mevcut değil"):"Doğrulanmadı"}</small></div></div>}
   <p>Canlı müşteri ödeme kanıtı, net kredi geliri, onaylı tarife, worker ve gerçek müşteri kabulü birbirinden bağımsızdır. Bu ekran hiçbir anahtarı açmaz; izole test kayıtlarını canlı satış olarak saymaz.</p>
   {launch===null?<p>Canlı açılış verileri bu ortamda okunmaz.</p>:<div className="admin-info-grid"><div><span>Tamamlanmış Whop ödeme kaydı</span><strong>{launch.fulfilled??"Veri alınamadı"}</strong><small>Brüt kayıt, net gelir kanıtı değil</small></div><div><span>Net kredi geliri / ticari tarife</span><strong>Mutabakat gerekli</strong><small>Aktif düzenleme tarifesi: {launch.enabledEditTariffs??"Doğrulanmadı"}</small></div><div><span>Müşteri üretim politikası</span><strong>{launch.customerPolicy===null?"Doğrulanmadı":launch.customerPolicy?"Açık":"Kapalı"}</strong></div><div><span>Worker / gönderim / genel erişim anahtarı</span><strong>{[launch.workerConfigured,launch.dispatchConfigured,launch.publicConfigured].map(x=>x?"Açık":"Kapalı").join(" / ")}</strong><small>Yapılandırma, gerçek üretim testi değildir</small></div></div>}
  </section>
  <section className="card admin-wide-card">
   <h2>Video düzenleme — maliyet ve kârlılık</h2>
   <p>Canlı maliyet kanıtları yukarıdaki video_edit satırlarından izlenir. Net tahsilatın kullanılan kredilere dağılımı, sağlayıcı maliyeti ve diğer değişken maliyetler doğrulanmadan gerçek kâr veya kâr marjı hesaplanmaz.</p>
   <div className="admin-info-grid"><div><span>Gerçek net gelir</span><strong>Doğrulanmadı</strong></div><div><span>Gerçek katkı kârı / marjı</span><strong>Doğrulanmadı</strong></div></div>
   {videoEditPilot&&<><h3>İzole test maliyetleri — müşteri satışı değildir</h3><div style={{overflowX:"auto"}}><table><thead><tr><th>İşlem</th><th>Model</th><th>Maliyet üst sınırı</th><th>Sağlayıcı maliyet kanıtı</th><th>Durum</th></tr></thead><tbody>{videoEditPilot.rows.map(x=><tr key={x.label}><td>{x.label}</td><td>{x.model}</td><td>{money(x.capMicroUSD)}</td><td>{money(x.actualMicroUSD)}</td><td>{x.overBudget?"Bütçe incelemesi":x.technicalVerified?"Teknik olarak doğrulandı":x.state==="unavailable"?"Veri alınamadı":"İnceleme / kanıt bekliyor"}</td></tr>)}</tbody></table></div><p>Kanıt bulunan test kayıtlarının toplamı: {videoEditPilot.missingCostCount===videoEditPilot.rows.length?"Doğrulanmadı":money(videoEditPilot.verifiedCostMicroUSD)}. Maliyet kanıtı eksik: {videoEditPilot.missingCostCount}. Bu tutar canlı fatura toplamı veya kâr değildir.</p></>}
  </section>
  <section className="card admin-wide-card"><h2>Video sağlayıcı erişimi ve tarife ön kontrolü</h2><p>Yalnız bakiye/kapasite, fiyat veya faturalama okuma kontrolü. Gerçek video çıktısı, kesin maliyet veya ticari üretim onayı değildir.</p>{providerReads===null?<p>Ön kontrol henüz doğrulanmadı.</p>:<><small>{providerReadAt}</small><table><thead><tr><th>Sağlayıcı / model</th><th>Okuma durumu</th><th>HTTP</th><th>Fiyat / birim</th></tr></thead><tbody>{providerReads.map(r=><tr key={r.name}><td>{r.name}</td><td>{({verified_read:"Okuma doğrulandı",key_missing:"Anahtar eksik",configured_only:"Yalnız yapılandırıldı",read_unconfirmed:"Okuma doğrulanmadı"} as Record<string,string>)[r.state]}</td><td>{r.httpStatus??"—"}</td><td>{typeof r.detail?.unitPriceUSD==="number"?("$"+r.detail.unitPriceUSD+" / "+String(r.detail.unit)):"—"}</td></tr>)}</tbody></table></>}</section>
  <section className="card admin-wide-card"><h2>Sağlayıcı test girişimleri · mutabakat ayrımı</h2><p>Yerel ön kontrol hatası, alınmamış görev ve maliyet kanıtı bekleyen gerçek çıktı ayrı gösterilir. Bu sınıflandırma fatura veya kredi iadesi kanıtı değildir.</p>{probeDispositions===null?<p>Durum bilgisi doğrulanamadı.</p>:probeDispositions.length===0?<p>Test kaydı bulunmuyor.</p>:<div style={{overflowX:"auto"}}><table><thead><tr><th>Sağlayıcı</th><th>Durum</th><th>Kayıt</th></tr></thead><tbody>{probeDispositions.map(r=><tr key={r.provider+":"+r.disposition}><td>{r.provider}</td><td>{dispositionLabels[r.disposition]}</td><td>{r.records}</td></tr>)}</tbody></table></div>}</section>
  <section className="card admin-wide-card"><h2>Merkezi otomatik kurtarma · Railway / zamanlayıcı</h2><p>Yeni AI üretimi başlatmaz. Yalnızca mevcut maliyet kanıtı, süresi dolan gönderilmemiş video ve incelenmiş sıfır ücretli görsel iadesi. Son başarılı kontrol zamanı ve işlem sayısı canlı veritabanı kaydıdır.</p>{recovery===null?<p>Kontrol verisi alınamadı.</p>:recovery.length===0?<p>İlk işçi kontrolü henüz kaydedilmedi.</p>:<div style={{overflowX:"auto"}}><table><thead><tr><th>Hat</th><th>Son durum</th><th>Son kontrol</th><th>Kontroller</th><th>İşlenen</th><th>Güncellik</th></tr></thead><tbody>{recovery.map(r=><tr key={r.lane}><td>{({stage:"Doğrulanmış üretim maliyeti",expired_video:"Gönderilmemiş video",image_no_charge:"Kanıtlanmış ücretsiz hata"} as Record<string,string>)[r.lane]}</td><td>{r.last_state}</td><td>{new Date(r.last_checked_at).toLocaleString("tr-TR",{timeZone:"Europe/Istanbul"})}</td><td>{r.checks}</td><td>{r.processed}</td><td>{Date.now()-Date.parse(r.last_checked_at)<15*60000?"Güncel":"Kontrol gecikmiş"}</td></tr>)}</tbody></table></div>}</section>
  {pilot&&<section className="card admin-wide-card">
   <h2>Stability AI — izole gerçek üretim maliyet incelemesi</h2>
   <p>Test çıktılarıdır. Bakiye farkları fatura kanıtı değildir. Gerçek maliyet doğrulanmadı; tahsilat ve üretim kapalı.</p>
   <div className="admin-info-grid">{pilot.rows.map(row=>row&&<div key={row.operation}><span>{row.operation}</span><strong>{row.technicalState==="artifact_verified"?"Teknik çıktı doğrulandı":row.technicalState}</strong><small>{row.dimensions?.join(" × ")??"Çıktı yok"} · Tahmini ${(row.estimatedMicroUSD/1000000).toFixed(2)}</small><small>İstek: {row.requestId??"Doğrulanmadı"}</small><small>Bakiye örneği: {row.balanceSample??"Yok"} · Gerçek ücret: kanıt bekliyor</small></div>)}</div>
   <p>Toplam yayımlanmış tahmin: ${(pilot.estimatedTotalMicroUSD/1000000).toFixed(2)}. Gerçek toplam: doğrulanmadı.</p>
  </section>}
  <section className="card admin-wide-card">
   <h2>Merkezi üretim altyapısı — yayına hazır olmayan bölümler</h2>
   <div className="admin-info-grid"><div><span>Whop bekleyen ödeme kurtarma</span><strong>İzole test aşaması</strong><small>Canlı kayıt takibi bağlı değil</small></div><div><span>Image üretim maliyeti / kredi defteri</span><strong>İzole test aşaması</strong><small>Canlı kayıt takibi bağlı değil</small></div><div><span>Gerçek sağlayıcı maliyeti</span><strong>Doğrulanmadı</strong><small>Fatura ve kullanım kanıtı gerekli</small></div></div>
   <p>Burada test sonuçları canlı işlem sayısı olarak gösterilmez. Gerçek Whop doğrulaması, eski kredi yazma yollarının uyumu, yetkili proje/onay bağlantısı ve kontrollü üretim testi tamamlanmadan yeni ücretli üretim açılmayacaktır.</p>
   <Link href="/admin/studio-capabilities">28 kategori yetenek ve önkoşulları</Link>
  </section>
 </AdminShell>;
}
