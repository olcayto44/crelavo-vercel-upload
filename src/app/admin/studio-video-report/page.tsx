import Link from "next/link";
import {cookies} from "next/headers";
import {AdminShell} from "@/components/AdminShell";
import {AdminLoginPanel} from "@/components/AdminLoginPanel";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {supabaseAdmin} from "@/lib/supabase";
import {studioVideoReport} from "@/lib/studio-agent/studio-video-admin-report";
export const dynamic="force-dynamic";
const money=(value:number|null)=>value===null?"Doğrulanmadı":"$"+(value/1000000).toFixed(4);
const labels:Record<string,string>={held:"Kredi ayrıldı",staging_review:"Referans aktarımı incelemesi",provider_processing:"Sağlayıcı işliyor",artifact_review:"Dosya incelemesi",cost_review:"Maliyet incelemesi",review:"İşlem incelemesi",settled:"Tahsilat ve dosya kaydı tamam",cancelled:"İptal",inconsistent:"Kayıt tutarsızlığı"};
export default async function StudioVideoReportPage(){
 const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
 if(!session||!getExpectedAdminEmail()||session.email!==getExpectedAdminEmail())return <AdminLoginPanel/>;
 const navigation=<p><Link href="/admin/productions?category=video">Video üretimleri</Link> · <Link href="/admin/studio-capabilities">Kategori bağlantıları</Link></p>;
 const live=process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true";
 const isolated=process.env.VERCEL_ENV==="preview"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co";
 if(!live&&!isolated)return <AdminShell title="Studio video üretim takibi" description="Salt okunur rapor.">{navigation}<section className="card"><p>Bu ortamda üretim kayıtları sorgulanmadı.</p></section></AdminShell>;
 try{
 const db=supabaseAdmin();
 const source=db.from(live?"studio_video_live_reservations":"studio_video_test_reservations").select("id,user_id,pack_id,credits,duration,aspect,estimated_micro_usd,state,created_at");
 const r=await (live?source.eq("tariff_version","magi2-customer-v1"):source).order("created_at",{ascending:false}).limit(100);
 if(r.error)throw Error("report_unavailable");
 const rows=r.data??[],ids=rows.map(x=>x.id);
 const [a,b,c,d]=ids.length?await Promise.all([
 db.from(live?"studio_video_live_attempts":"studio_video_test_attempts").select("reservation_id,user_id,state,task_id,reported_credits,updated_at").in("reservation_id",ids),
 live?Promise.resolve({data:[],error:null}):db.from("studio_video_reference_bindings").select("reservation_id,user_id,stage_started_at,stage_finished_at,staged_until,cleanup_started_at,cleaned_at").in("reservation_id",ids),
 db.from(live?"studio_video_live_artifacts":"studio_video_test_artifacts").select("reservation_id,user_id,task_id,width,height,byte_length").in("reservation_id",ids),
 db.from(live?"studio_video_live_cost_proofs":"studio_video_test_cost_proofs").select("reservation_id,task_id,actual_micro_usd").in("reservation_id",ids)
 ]):[{data:[],error:null},{data:[],error:null},{data:[],error:null},{data:[],error:null}];
 if(a.error||b.error||c.error||d.error)throw Error("report_unavailable");
 const report=studioVideoReport(rows,a.data??[],b.data??[],c.data??[],d.data??[]);
 return <AdminShell title="Studio video üretim takibi" description={live?"MAGI-2 müşteri rezervasyonları, doğrulanmış maliyet ve teslimat kayıtları.":"MAGI-2 test rezervasyonları, referanslar, maliyet kanıtı ve teslimat kayıtları."}>{navigation}
 <section className="card admin-wide-card"><span className="badge">{live?"CANLI MÜŞTERİ · Salt okunur":"TEST · Salt okunur"}</span><p>Son en fazla 100 kayıt. Toplamlar yalnız bu kayıtları kapsar; canlı satış, kâr veya sağlayıcı faturası değildir. Dosya kaydı, gerçek indirme testinin yerine geçmez.</p><div className="admin-info-grid"><div><span>Kayıt</span><strong>{report.total}</strong></div><div><span>Ayrılmış kredi</span><strong>{report.heldCredits}</strong></div><div><span>Tamamlanan kredi tahsilatı</span><strong>{report.settledCredits}</strong></div><div><span>Kaydedilmiş doğrulanmış API maliyeti</span><strong>{money(report.knownCostMicroUSD)}</strong></div><div><span>Maliyet kanıtı bekleyen</span><strong>{report.missingCostCount}</strong></div><div><span>İnceleme gerekli</span><strong>{report.reviewCount}</strong></div></div></section>
 <section className="card admin-wide-card"><h2>Üretim kayıtları</h2>{!report.entries.length?<p>{live?"Henüz canlı müşteri üretim kaydı yok.":"Henüz test üretim kaydı yok."}</p>:<div style={{overflowX:"auto"}}><table><thead><tr><th>Rezervasyon</th><th>Paket / format</th><th>Durum</th><th>Kredi</th><th>Tahmini USD</th><th>Maliyet kanıtı USD</th><th>Sağlayıcı kredisi</th><th>Referans</th><th>Dosya</th><th>Tarih</th></tr></thead><tbody>{report.entries.map(x=><tr key={x.id}><td>{x.id}</td><td>{x.pack} · {x.duration}s · {x.aspect}</td><td>{labels[x.phase]??"İnceleme"}</td><td>{x.credits}</td><td>{money(x.estimateMicroUSD)}</td><td>{money(x.actualMicroUSD)}</td><td>{x.reportedProviderCredits??"—"}</td><td>{x.reference?x.referenceCleanup:"Metin"}</td><td>{x.artifactRecorded?x.dimensions:"Bekliyor"}</td><td>{new Date(x.createdAt).toLocaleString("tr-TR",{timeZone:"Europe/Istanbul"})}</td></tr>)}</tbody></table></div>}</section>
 </AdminShell>;
 }catch{return <AdminShell title="Studio video üretim takibi" description="Salt okunur rapor.">{navigation}<section className="card"><p>Rapor doğrulanamadı. Eksik kayıtlar sıfır maliyet veya başarılı üretim olarak gösterilmiyor.</p></section></AdminShell>}
}
