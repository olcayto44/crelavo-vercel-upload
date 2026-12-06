import {cookies} from "next/headers";
import {AdminShell} from "@/components/AdminShell";
import {AdminLoginPanel} from "@/components/AdminLoginPanel";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {isOwnerMonitorAllowed} from "@/lib/studio-agent/reconciliation-monitor";
import {readMagi2Readiness,magi2RuntimeReady} from "@/lib/studio-agent/magi2-runtime-readiness";
import {customerVideoWorkerEnabled,customerVideoDispatchEnabled} from "@/lib/studio-agent/customer-video-config";
import {existsSync} from "node:fs";
import ffmpeg from "ffmpeg-static";
import {supabaseAdmin} from "@/lib/supabase";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const groups=[
 {title:"Video üretim paketleri",table:"studio_video_live_tariffs",columns:["version","pack_id","credits","max_micro_usd","enabled"]},
 {title:"Görsel üretim",table:"studio_image_tariffs",columns:["version","credits","max_micro_usd","enabled"]},
 {title:"Medya işlemleri",table:"studio_media_live_tariffs",columns:["version","operation","credits","max_micro_usd","enabled"]},
 {title:"Video düzenleme",table:"studio_video_edit_tariffs",columns:["version","operation","model","target","credits_per_second","micro_usd_per_second","min_billable_seconds","max_seconds","enabled"]},
 {title:"Model / aşama tarifeleri",table:"studio_stage_cost_tariffs",columns:["version","operation","provider","model","credits","max_micro_usd","approved_at"]},
 {title:"Sağlayıcı maliyet kanıtı",table:"studio_provider_cost_overview",columns:["lane","provider","operation","recorded_attempts","cost_evidence_count","unconfirmed_cost_count","verified_settlement_count","usage_micro_usd","invoice_micro_usd","estimated_micro_usd"]}
];
const labels:Record<string,string>={version:"Sürüm",pack_id:"Paket",credits:"Kredi",max_micro_usd:"Azami maliyet (USD)",enabled:"Etkin",operation:"İşlem",model:"Model",target:"Hedef",credits_per_second:"Kredi/sn",micro_usd_per_second:"Maliyet/sn (USD)",min_billable_seconds:"Asgari faturalı süre",max_seconds:"Azami süre",provider:"Sağlayıcı",approved_at:"Onay zamanı",lane:"Hat",recorded_attempts:"Deneme",cost_evidence_count:"Maliyet kanıtı",unconfirmed_cost_count:"Doğrulanmamış maliyet",verified_settlement_count:"Doğrulanmış mutabakat",usage_micro_usd:"Kullanım (USD)",invoice_micro_usd:"Fatura (USD)",estimated_micro_usd:"Tahmin (USD)"};
function cell(key:string,value:unknown){
 if(value==null)return "—";
 if(typeof value==="boolean")return value?"Evet":"Hayır";
 if(key.includes("micro_usd")&&Number.isFinite(Number(value)))return "$"+(Number(value)/1000000).toLocaleString("en-US",{maximumFractionDigits:6});
 return String(value);
}
export default async function ProductionTariffsPage(){
 const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
 if(!session)return <AdminLoginPanel/>;
 if(!isOwnerMonitorAllowed(session.email,getExpectedAdminEmail()))return <AdminShell title="Üretim tarifeleri"><p>Yalnızca site sahibine açıktır.</p></AdminShell>;
 const db=supabaseAdmin();
 const readiness=await readMagi2Readiness(db);
 const runtimeVerified=await magi2RuntimeReady(db);
 const checks:[string,boolean][]=[["PoYo API anahtarı tanımlı",!!process.env.POYO_API_KEY?.trim()],["Zamanlayıcı kimlik bilgisi tanımlı",(process.env.CRON_SECRET?.trim().length??0)>=24],["FFmpeg dosyası sunucuda mevcut",!!ffmpeg&&existsSync(ffmpeg)],["Worker ortam ayarları hazır",customerVideoWorkerEnabled()],["Sürüm kabul onayı",process.env.CRELAVO_MAGI2_RELEASE_ACCEPTED==="1"],["Zamanlayıcı doğrulama onayı",process.env.CRELAVO_MAGI2_SCHEDULER_READY==="1"],["Müşteri üretim izni (ortam koşulları)",customerVideoDispatchEnabled()],["Güncel zamanlayıcı ve sağlayıcı kanıtı",runtimeVerified]];
 const results=await Promise.all(groups.map(async group=>{try{const {data,error}=await db.from(group.table).select(group.columns.join(",")).limit(100);return {group,rows:(data??[]) as unknown as Record<string,unknown>[],unavailable:!!error};}catch{return {group,rows:[] as Record<string,unknown>[],unavailable:true};}}));
 return <AdminShell title="Üretim ve maliyet tarifeleri" description="Canlı sunucu tarifeleri ve maliyet kanıtları · salt okunur">
 <section className="card admin-wide-card"><p>Bu panel kredi tahsil etmez, tarife oluşturmaz ve sağlayıcı çağrısı yapmaz. Etkin tarife, üretim hattının uçtan uca çalıştığını kanıtlamaz. Azami maliyet bir güvenlik tavanıdır; fatura veya kesin sağlayıcı bedeli değildir. Boş tablo, ücretsiz üretim anlamına gelmez.</p><a href="/admin/google-ads-validation">Reklam ve ROAS paneli</a></section>
 <section className="card admin-wide-card"><h2>MAGI-2 canlı üretim önkoşulları</h2><p>Bu kontroller yalnızca sunucu yapılandırmasını gösterir. Sağlayıcı bakiye testi, zamanlayıcının gerçek çalışması ve müşteri kabulü ayrı doğrulanır. Gizli anahtarlar gösterilmez.</p><p>Son doğrulanmış worker çağrısı: {readiness?.checkedAt??"Henüz kayıt yok"} · PoYo bakiye kontrolü: {readiness?.providerState==="ready"?"Yeterli":readiness?.providerState==="insufficient"?"Yetersiz":readiness?.providerState==="disabled"?"Kapalı":"Doğrulanmadı"} · {readiness?.providerCheckedAt??"Henüz kontrol yok"}</p><ul>{checks.map(([label,ready])=><li key={label}>{label}: <strong>{ready?"Mevcut":"Eksik / kapalı"}</strong></li>)}</ul></section>
 {results.map(({group,rows,unavailable})=><section key={group.table} className="card admin-wide-card"><h2>{group.title}</h2>{unavailable?<p>Veri alınamadı.</p>:!rows.length?<p>Bu kaynakta tarife veya maliyet kaydı bulunamadı.</p>:<><p>{rows.length} kayıt gösteriliyor (en fazla 100).</p><div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr>{group.columns.map(key=><th key={key} style={{padding:8,textAlign:"left"}}>{labels[key]??key}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{group.columns.map(key=><td key={key} style={{padding:8,borderTop:"1px solid #374151"}}>{cell(key,row[key])}</td>)}</tr>)}</tbody></table></div></>}</section>)}
 </AdminShell>;
}
