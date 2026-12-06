import {cookies} from "next/headers";
import {AdminShell} from "@/components/AdminShell";
import {AdminLoginPanel} from "@/components/AdminLoginPanel";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {isOwnerMonitorAllowed} from "@/lib/studio-agent/reconciliation-monitor";
import {readTurkeyTraffic} from "@/lib/ga4-turkey-traffic";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export default async function TurkeyTrafficPage({searchParams}:{searchParams:Promise<{period?:string}>}){
 const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
 if(!session)return <AdminLoginPanel/>;
 if(!isOwnerMonitorAllowed(session.email,getExpectedAdminEmail()))return <AdminShell title="Türkiye trafik raporu"><p>Yalnızca site sahibine açıktır.</p></AdminShell>;
 const period=(await searchParams).period==="today"?"today":"7days";
 let reports:Awaited<ReturnType<typeof readTurkeyTraffic>>|null=null;
 let error="";
 try{reports=await readTurkeyTraffic(period)}catch(e){error=e instanceof Error&&/^(not_configured|invalid_configuration|oauth_http_\d{3}|token_missing)$/.test(e.message)?e.message:"report_unavailable";}
 const sections=[{name:"Şehir ve oturum kaynağı",columns:["Şehir","Kaynak / aracı","Oturum","Etkileşimli oturum","Ort. süre (sn)"]},{name:"Şehir ve kampanya anahtar kelimesi",columns:["Şehir","UTM terimi","Kaynak / aracı","Oturum"]},{name:"Kaynak ve giriş sayfası",columns:["Kaynak / aracı","Giriş sayfası","Oturum","Etkileşimli oturum"]}];
 return <AdminShell title="Türkiye trafik raporu" description="Google Analytics 4 · ülke TR · toplu rapor, kullanıcı kimliği içermez">
 <section className="card admin-wide-card"><p><a href="/admin/turkey-traffic?period=today">Bugün</a> · <a href="/admin/turkey-traffic?period=7days">Son 7 gün</a> · <a href="/admin/google-ads-validation">Dönüşüm ve ROAS</a></p><p>Seçili dönem: {period==="today"?"Bugün":"Bugün dahil son 7 gün"}. Google Analytics mülkünün raporlama saat dilimi kullanılır. Gün içi veriler gecikebilir; reklam anahtar kelimesi UTM terimidir, gerçek Google araması değildir. Konum tahminidir; anonimleştirme nedeniyle bazı satırlar eksik olabilir.</p>{error&&<p role="status">Rapor alınamadı ({error}). Bu durum sıfır trafik anlamına gelmez.</p>}</section>
 {reports?.map((item,i)=><section key={sections[i].name} className="card admin-wide-card"><h2>{sections[i].name}</h2>{item.error||!item.report?<p>Veri alınamadı ({item.error}).</p>:<><p>Rapor saat dilimi: {item.report.metadata?.timeZone||"Belirtilmedi"} · {item.report.rowCount??item.report.rows?.length??0} satır. En fazla ilk 100 satır gösterilir. {item.report.metadata?.subjectToThresholding?"Google gizlilik eşiği uygulanabilir. ":""}{item.report.metadata?.dataLossFromOtherRow?"Bazı veriler diğer kategorisinde toplandı.":""}</p>{item.report.rows?.length?<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr>{sections[i].columns.map(c=><th key={c} style={{textAlign:"left",padding:8}}>{c}</th>)}</tr></thead><tbody>{item.report.rows.map((row,index)=><tr key={index}>{[...(row.dimensionValues??[]),...(row.metricValues??[])].map((cell,j)=><td key={j} style={{padding:8,borderTop:"1px solid #374151"}}>{cell.value??"—"}</td>)}</tr>)}</tbody></table></div>:<p>Bu sorgu henüz satır döndürmedi. Güncel veri işlenmemiş olabilir.</p>}</>}</section>)}
 </AdminShell>;
}
