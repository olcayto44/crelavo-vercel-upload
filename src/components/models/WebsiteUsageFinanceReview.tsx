import {cookies} from "next/headers";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {supabaseAdmin} from "@/lib/supabase";
type Usage={version:string;currency:string;textCalls:number;imageCalls:number;receiptCount:number;estimatedMicroUSD:number;actualMicroUSD:null;invoiceState:string};
function valid(raw:unknown):raw is Usage{
 if(!raw||typeof raw!=="object")return false;
 const u=raw as Usage;
 return u.version==="website-cost-summary-v1"&&u.currency==="USD"&&Number.isSafeInteger(u.textCalls)&&u.textCalls>=1&&u.textCalls<=2&&Number.isSafeInteger(u.imageCalls)&&u.imageCalls>=0&&u.imageCalls<=5&&u.receiptCount===u.textCalls+u.imageCalls&&Number.isSafeInteger(u.estimatedMicroUSD)&&u.estimatedMicroUSD>0&&u.estimatedMicroUSD<=250000&&u.actualMicroUSD===null&&u.invoiceState==="pending_reconciliation";
}
export async function WebsiteUsageFinanceReview(){
 const jar=await cookies(),owner=getExpectedAdminEmail(),session=getAdminSessionPayload(jar.get(ADMIN_SESSION_COOKIE)?.value);
 if(!owner||session?.email!==owner)return null;
 const origin=(process.env.NEXT_PUBLIC_SUPABASE_URL??process.env.NEXT_PUBLIC_SUPABASE??"").trim().replace(/\/$/,"");
 const isolated=process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/crelavo-premium-v3-20261128"&&origin==="https://bwzxdxqgrgbsvndinmrv.supabase.co";
 const live=process.env.VERCEL_ENV==="production"&&origin==="https://yahegfagwxvixjnybkaw.supabase.co";
 if(!isolated&&!live)return null;
 let rows:{id:string;summary:Usage}[]|null=null;
 try{
 const db=supabaseAdmin();
 const r=await db.from("production_requests").select("id,summary:output_json->plan->websiteCostSummary").eq("production_type","website").eq("status","ready").eq("output_json->>websiteBillingMode","atomic_v1").order("created_at",{ascending:false}).limit(50);
 if(!r.error&&r.data)rows=r.data.flatMap(row=>valid(row.summary)?[{id:row.id,summary:row.summary}]:[]);
 }catch{/* no synthetic zero totals when the query fails */}
 const usd=(v:number)=>new Intl.NumberFormat("tr-TR",{style:"currency",currency:"USD",minimumFractionDigits:4,maximumFractionDigits:6}).format(v/1000000);
 return <section className="card admin-wide-card"><h2>Website üretim bazında API gider tahminleri</h2><p>{isolated?"İzole test ortamı; muhasebeye dahil edilmez.":"Canlı ortam; yalnızca atomik teslim edilmiş Website kayıtları."} Son 50 hazır iş içinde geçerli maliyet özeti olanlar. Bu liste tüm giderleri, başarısız istekleri veya gerçek faturaları kapsamaz.</p>{rows===null?<p>Gider kayıtlarına erişilemedi.</p>:rows.length===0?<p>Bu kapsamda yeni formatta gider kaydı bulunamadı.</p>:<><div className="admin-info-grid"><div><span>Geçerli özet sayısı</span><strong>{rows.length}</strong></div><div><span>Liste toplam tahmini</span><strong>{usd(rows.reduce((sum,r)=>sum+r.summary.estimatedMicroUSD,0))}</strong></div><div><span>Fatura doğrulaması</span><strong>Bekliyor</strong></div></div><div className="admin-table-wrap"><table className="table"><thead><tr><th>İş</th><th>Metin</th><th>Görsel</th><th>USD tahmini</th><th>Gerçek gider</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.id.slice(0,8)}</td><td>{r.summary.textCalls}</td><td>{r.summary.imageCalls}</td><td>{usd(r.summary.estimatedMicroUSD)}</td><td>Fatura bekliyor</td></tr>)}</tbody></table></div></>}</section>;
}
