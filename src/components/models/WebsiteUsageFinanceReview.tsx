import {summarizeWebsiteUsage} from "@/lib/assistant-work/website-usage-finance";
import {reconstructStoredWebsiteCostSummary} from "@/lib/assistant-work/website-cost-summary";
import {z} from "zod";
import {cookies} from "next/headers";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {supabaseAdmin} from "@/lib/supabase";
const receiptId=z.string().regex(/^[A-Za-z0-9_-]{8,160}$/);
const textReceipt=z.object({provider:z.literal("openai"),model:z.literal("gpt-6.1-terra"),requestId:z.string().regex(/^[A-Za-z0-9_-]{8,200}$/),estimatedMicroUSD:z.number().int().min(1).max(50000),policyVersion:z.literal("website-paid-v2")});
const imageReceipt=z.object({provider:z.literal("openai"),model:z.literal("gpt-image-2.6-flare"),providerRequestId:receiptId,imageCount:z.literal(1),sha256:z.string().regex(/^[a-f0-9]{64}$/),width:z.literal(1280),height:z.literal(720),mime:z.literal("image/png"),costState:z.literal("pending_reconciliation"),usage:z.object({textTokens:z.number().int().min(0).max(100000),outputTokens:z.number().int().min(1).max(100000)})});
const pageReceipt=z.object({pageSlug:z.string().min(1).max(200),receipt:imageReceipt,estimatedMicroUSD:z.number().int().min(1).max(40000),invoicePending:z.literal(true)});
const storedReceipts=z.object({text:z.array(textReceipt).min(1).max(2),hero:imageReceipt.nullable(),pages:z.array(pageReceipt).max(5)});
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
 let rows:{id:string;summary:Usage;source:string}[]|null=null;let examined=0;
 let journal:ReturnType<typeof summarizeWebsiteUsage>=null;
 try{const result=await supabaseAdmin().from("website_provider_usage").select("production_id,operation,state,ceiling_micro_usd,estimated_micro_usd,provider_request_id",{count:"exact"}).limit(1000);if(!result.error)journal=summarizeWebsiteUsage(result.data,result.count);}catch{/* unavailable, not zero */}
 try{
 const db=supabaseAdmin();
 const r=await db.from("production_requests").select("id,summary:output_json->plan->websiteCostSummary,text:output_json->plan->websiteAIReceipts,hero:output_json->plan->websiteImageReceipt,pages:output_json->plan->websitePageImageReceipts").eq("production_type","website").eq("status","ready").eq("output_json->>websiteBillingMode","atomic_v1").order("created_at",{ascending:false}).limit(50);
 if(!r.error&&r.data){examined=r.data.length;rows=r.data.flatMap(row=>{
 try{const parsed=storedReceipts.safeParse({text:row.text,hero:row.hero??null,pages:row.pages});if(!parsed.success)return [];
 const reconstructed=reconstructStoredWebsiteCostSummary(parsed.data.text,parsed.data.hero,parsed.data.pages);
 if(row.summary!=null&&(!valid(row.summary)||row.summary.estimatedMicroUSD!==reconstructed.estimatedMicroUSD||row.summary.textCalls!==reconstructed.textCalls||row.summary.imageCalls!==reconstructed.imageCalls))return [];
 return [{id:row.id,summary:reconstructed,source:row.summary==null?"Saklanan kullanım kayıtları":"Doğrulanmış özet"}];
 }catch{return []}
 });}
 }catch{/* no synthetic zero totals when the query fails */}
 const usd=(v:number)=>new Intl.NumberFormat("tr-TR",{style:"currency",currency:"USD",minimumFractionDigits:4,maximumFractionDigits:6}).format(v/1000000);
 return <section className="card admin-wide-card"><h2>Website üretim bazında API gider tahminleri</h2><h3>Kalıcı sağlayıcı kullanım defteri</h3><p>Yeni üretimlerin tamamlanan ve sonucu belirsiz çağrıları; eski teslimat özetleriyle toplanmaz. 1.000 kayıt sınırı aşılırsa toplam gösterilmez.</p>{journal?<div className="admin-info-grid"><div><span>Üretim / ölçülen çağrı</span><strong>{journal.jobs} / {journal.metered}</strong></div><div><span>Ölçülen kullanım tahmini</span><strong>{usd(journal.estimatedMicroUSD)}</strong></div><div><span>Belirsiz çağrı / üst bütçe</span><strong>{journal.unconfirmed} / {usd(journal.unconfirmedCeilingMicroUSD)}</strong></div><div><span>Kesin gider / net kâr</span><strong>Mutabakat bekliyor</strong></div></div>:<p>Kullanım defteri toplamı doğrulanamadı.</p>}<p>{isolated?"İzole test ortamı; muhasebeye dahil edilmez.":"Canlı ortam; yalnızca atomik teslim edilmiş Website kayıtları."} Son 50 hazır iş içinde kullanım kayıtlarından yeniden hesaplanabilen giderler. Bu liste tüm giderleri, başarısız istekleri veya gerçek faturaları kapsamaz.</p>{rows===null?<p>Gider kayıtlarına erişilemedi.</p>:rows.length===0?<p>Bu kapsamda doğrulanabilir gider kaydı bulunamadı.</p>:<><div className="admin-info-grid"><div><span>Geçerli özet / incelenen</span><strong>{rows.length} / {examined}</strong></div><div><span>Liste toplam tahmini</span><strong>{usd(rows.reduce((sum,r)=>sum+r.summary.estimatedMicroUSD,0))}</strong></div><div><span>Fatura doğrulaması</span><strong>Bekliyor</strong></div></div><div className="admin-table-wrap"><table className="table"><thead><tr><th>İş</th><th>Metin</th><th>Görsel</th><th>USD tahmini</th><th>Kaynak</th><th>Gerçek gider</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.id.slice(0,8)}</td><td>{r.summary.textCalls}</td><td>{r.summary.imageCalls}</td><td>{usd(r.summary.estimatedMicroUSD)}</td><td>{r.source}</td><td>Fatura bekliyor</td></tr>)}</tbody></table></div></>}</section>;
}
