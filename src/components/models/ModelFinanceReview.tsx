import {cookies} from "next/headers";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {supabaseAdmin} from "@/lib/supabase";
import {providerIds,modelProviderRegistry,quoteProvider} from "@/lib/model-provider-router";
export async function ModelFinanceReview(){
 const jar=await cookies(),owner=getExpectedAdminEmail(),session=getAdminSessionPayload(jar.get(ADMIN_SESSION_COOKIE)?.value??"");
 if(!owner||session?.email!==owner)return null;
 const testOnly=process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/crelavo-premium-v3-20261128"&&(process.env.NEXT_PUBLIC_SUPABASE_URL??process.env.NEXT_PUBLIC_SUPABASE??"").trim().replace(/\/$/,"")==="https://bwzxdxqgrgbsvndinmrv.supabase.co";
 let audit:{jobs:number;receipts:number;debits:number;enabled:number}|null=null;
 if(testOnly){try{
 const db=supabaseAdmin();
 const [jobs,receipts,debits,enabled]=await Promise.all([
 db.from("model_production_jobs").select("id",{head:true,count:"exact"}),
 db.from("model_provider_cost_receipts").select("id",{head:true,count:"exact"}),
 db.from("model_production_jobs").select("id",{head:true,count:"exact"}).or("reserved_credits.neq.0,spent_credits.neq.0"),
 db.from("model_catalog_drafts").select("model_id",{head:true,count:"exact"}).eq("production_enabled",true)
 ]);
 if([jobs,receipts,debits,enabled].every(r=>!r.error&&r.count!==null))audit={jobs:jobs.count!,receipts:receipts.count!,debits:debits.count!,enabled:enabled.count!};
 }catch{/* Fail closed, never substitute zeros for unavailable data. */}}
 return <section className="card admin-wide-card"><h2>AI model giderleri ve ticari mutabakat</h2><p>Liste fiyatları tahminidir, fatura veya gerçek gider değildir. Whop tahsilatlarıyla birleştirilmez. Test kayıtları canlı muhasebeye dahil edilmez.</p><div className="admin-table-wrap"><table className="table"><thead><tr><th>Sağlayıcı</th><th>4 sn tahmin</th><th>10 sn tahmin</th><th>30 sn tahmin</th><th>Gerçek gider</th></tr></thead><tbody>{providerIds.map(id=><tr key={id}><td>{modelProviderRegistry[id].label}</td>{[4,10,30].map(s=><td key={s}>USD {(quoteProvider(id,s)!.estimatedMicroUsd/1e6).toFixed(3)}</td>)}<td>Doğrulanmış fatura gerekli</td></tr>)}</tbody></table></div><h3>İzole test veritabanı denetimi</h3>{audit?<div className="admin-info-grid"><div><span>Plan sayısı</span><strong>{audit.jobs}</strong></div><div><span>Maliyet belgesi kaydı</span><strong>{audit.receipts}</strong></div><div><span>Model kredi hareketli iş</span><strong>{audit.debits}</strong></div><div><span>Etkin model taslağı</span><strong>{audit.enabled}</strong></div></div>:<p>Test denetimi bu ortamda erişilebilir değil.</p>}<p>Gerçek net kâr: doğrulanmış tahsilat, iade, komisyon, vergi ve API faturası olmadan hesaplanmaz.</p></section>
}
