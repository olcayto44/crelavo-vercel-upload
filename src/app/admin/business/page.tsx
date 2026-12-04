import {BusinessFinanceNotices} from "@/components/BusinessFinanceNotices";
import {BusinessRevisionAdmin} from "@/components/BusinessRevisionAdmin";
import {BusinessBillingReconcile} from "@/components/BusinessBillingReconcile";
import {BusinessManagedAdmin} from "@/components/BusinessManagedAdmin";
import {BusinessOperationsOverview} from "@/components/BusinessOperationsOverview";
import Link from "next/link";
import {businessLocales,businessPath} from "@/lib/business-locales";
import {BusinessQueuePreflight} from "@/components/BusinessQueuePreflight";
import {BusinessCostReview} from "@/components/BusinessCostReview";
import {BusinessPaymentProofForm} from "@/components/BusinessPaymentProofForm";
import {BusinessPaymentReview} from "@/components/BusinessPaymentReview";
import {BusinessWhopVerify} from "@/components/BusinessWhopVerify";
import {BusinessBrandPreview} from "@/components/BusinessBrandPreview";
import {BusinessMediaEditor} from "@/components/BusinessMediaEditor";
import {cookies} from "next/headers";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {AdminShell} from "@/components/AdminShell";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {supabaseAdmin} from "@/lib/supabase";
import {BUSINESS_KEY,readBusinessConfig,normalizeBusiness,defaults,businessBudget} from "@/lib/business-sales-config";
import {getConfiguredShowcaseVideos} from "@/lib/showcase-video-config";
export const dynamic="force-dynamic";
async function owner(){const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);const email=getExpectedAdminEmail();return Boolean(email&&session?.email===email)}
async function save(form:FormData){
 "use server";
 if(!await owner())throw Error("Unauthorized");
 const current=await readBusinessConfig();
 if(String(form.get("revision")??"")!==current.revision)redirect("/admin/business?status=conflict");
 let next;
 try{
 const field=(k:string)=>String(form.get(k)??"");
 const n=(k:string)=>{const v=field(k);if(!v.trim())throw Error("Missing number");return Number(v)};
 next=normalizeBusiness({heroId:field("heroId"),galleryIds:field("galleryIds").split(/[\n,]+/).map(s=>s.trim()).filter(Boolean),headline:field("headline"),description:field("description"),seoTitle:field("seoTitle"),seoDescription:field("seoDescription"),localeSeo:Object.fromEntries(businessLocales.filter(l=>l!=="en").map(l=>[l,{title:field("seoTitle-"+l),description:field("seoDescription-"+l)}])),annualDiscount:n("annualDiscount"),packages:defaults.packages.map(p=>({...p,...Object.fromEntries(["price","images","videos","minSeconds","maxSeconds","brands","ambassadors","revisions"].map(k=>[k,n(p.id+"-"+k)]))})),photos:JSON.parse(field("photos"))});
 const valid=new Set((await getConfiguredShowcaseVideos()).filter(v=>v.publishStatus==="published"&&v.videoUrl).map(v=>v.id));if([next.heroId,...next.galleryIds].filter(Boolean).some(id=>!valid.has(id)))throw Error("Video not published");
 }catch{redirect("/admin/business?status=invalid")}
 const db=supabaseAdmin();const record={key:BUSINESS_KEY,value:next,description:"Business sales portfolio and indicative quote settings",updated_at:new Date().toISOString()};
 const result=current.revision?await db.from("platform_configs").update(record).eq("key",BUSINESS_KEY).eq("updated_at",current.revision).select("key").maybeSingle():await db.from("platform_configs").insert(record).select("key").maybeSingle();
 if(result.error||!result.data)redirect("/admin/business?status=conflict");
 for(const locale of businessLocales)revalidatePath(businessPath(locale));revalidatePath("/contact");revalidatePath("/admin/business");redirect("/admin/business?status=saved");
}
const fields=[["price","Aylık USD"],["images","Görsel / ay"],["videos","Video / ay"],["minSeconds","Minimum saniye"],["maxSeconds","Maksimum saniye"],["brands","Marka"],["ambassadors","Avatar"],["revisions","Revizyon"]] as const;
export default async function Page({searchParams}:{searchParams:Promise<{status?:string}>}){
 if(!await owner())return null;
 const data=await readBusinessConfig().catch(()=>null);
 const videos=await getConfiguredShowcaseVideos();const status=(await searchParams).status;
 return <AdminShell title="Business satış yönetimi" description="AI Marketing Studio vitrinini, teklif paketlerini ve SEO metnini tek ekrandan yönet. Bu ayarlar ödeme başlatmaz."><div className="button-nav">{businessLocales.map(l=><Link key={l} className="btn secondary" href={businessPath(l)}>Vitrin · {l.toUpperCase()}</Link>)}<Link className="btn secondary" href="/admin/showcase-videos">Video yükle / yayınla</Link><Link className="btn secondary" href="/admin/inbox">Teklif talepleri</Link></div>
 <style>{".business-media-tile{border-radius:10px!important;border:1px solid var(--cr-line,#35405a)!important;background:var(--cr-surface,#20283a)!important;color:var(--cr-text,#fff)!important;padding:10px!important;min-height:0!important;height:auto!important;cursor:pointer}.business-media-tile:hover{border-color:var(--cr-accent,#a78bfa)!important}.business-admin-form section[id],#business-admin-analysis{scroll-margin-top:90px}.business-admin-form .business-package-table input{min-width:80px;width:100%;max-width:160px;padding:7px!important}.business-admin-form .business-package-table td,.business-admin-form .business-package-table th{padding:7px 10px;text-align:left;border-bottom:1px solid var(--cr-line,#35405a)}"}</style>
 <BusinessOperationsOverview config={data?.config??null}/><BusinessManagedAdmin/><BusinessRevisionAdmin/><BusinessFinanceNotices/><nav aria-label="Business bölüm kısayolları" className="button-nav"><a className="btn secondary" href="#business-managed-orders">Sipariş ve üretim</a><a className="btn secondary" href="#business-admin-hero">Hero / SEO</a><a className="btn secondary" href="#business-admin-locale-seo">Dil bazlı SEO</a><a className="btn secondary" href="#business-admin-gallery">Videolar</a><a className="btn secondary" href="#business-admin-photos">Görseller</a><a className="btn secondary" href="#business-admin-packages">Paketler</a><a className="btn secondary" href="#business-admin-analysis">AI analiz</a><a className="btn secondary" href="#business-admin-whop">Whop</a><a className="btn secondary" href="#business-payment-proof">Ödeme doğrulama</a><a className="btn secondary" href="#business-cost-review">Kârlılık</a><a className="btn secondary" href="#business-queue-preflight">Üretim kuyruğu</a></nav>
 {!data?<p role="alert">Ayarlar okunamadı. Veritabanı bağlantısını kontrol edin; kayıt kapalı.</p>:<form action={save} className="business-admin-form" style={{display:"grid",gap:24}}><input type="hidden" name="revision" value={data.revision}/>{status&&<p role="status">{status==="saved"?"Ayarlar kaydedildi.":status==="invalid"?"Geçersiz alan veya yayınlanmamış video ID'si.": "Ayarlar değişmiş veya kayıt başarısız. Sayfayı yenileyip tekrar deneyin."}</p>}
 <section className="card" id="business-admin-hero"><h2>Hero ve SEO</h2><div className="field"><label>Hero başlığı<input name="headline" defaultValue={data.config.headline} required maxLength={150}/></label></div><div className="field"><label>Açıklama<textarea name="description" defaultValue={data.config.description} required maxLength={600}/></label></div><div className="field"><label>SEO başlığı<input name="seoTitle" defaultValue={data.config.seoTitle} required maxLength={120}/></label></div><div className="field"><label>SEO açıklaması<textarea name="seoDescription" defaultValue={data.config.seoDescription} required maxLength={300}/></label></div><div className="field"><label>Hero videosu<select name="heroId" defaultValue={data.config.heroId}><option value="">Varsayılan: Crelavo Coastal Bag Escape</option>{videos.filter(v=>v.publishStatus==="published"&&v.videoUrl).map(v=><option key={v.id} value={v.id}>{v.title} — {v.orientation??"format belirtilmemiş"}</option>)}</select></label></div></section>
 <section className="card" id="business-admin-locale-seo"><h2>SEO / GEO — dil bazlı meta yönetimi</h2><p>Her dil için özgün arama başlığı ve açıklaması. Canonical, hreflang ve noindex güvenlik kapısı korunur. İndeksleme bu formdan açılamaz.</p>{businessLocales.map(l=>{if(l==="en")return null;const t=data.config.localeSeo[l];return <fieldset key={l} style={{marginBlock:16,padding:16,border:"1px solid var(--cr-line,#35405a)",borderRadius:10}}><legend>{l.toUpperCase()}</legend><div className="field"><label>SEO başlığı<input name={"seoTitle-"+l} defaultValue={t.title} minLength={5} maxLength={120} required/></label></div><div className="field"><label>SEO açıklaması<textarea name={"seoDescription-"+l} defaultValue={t.description} minLength={10} maxLength={300} required/></label></div><Link href={businessPath(l)} className="btn secondary">Sayfayı incele</Link></fieldset>})}</section>
 <BusinessMediaEditor videos={videos.filter(v=>v.publishStatus==="published"&&v.videoUrl).map(v=>({id:v.id,title:v.title,imageUrl:v.imageUrl,orientation:v.orientation}))} initialIds={data.config.galleryIds} initialPhotos={data.config.photos}/>
 <section className="card" id="business-admin-packages"><h2>Teklif paketleri</h2><p>Önerilen fiyat ve teslim adetleri. Premium yıllık kampanyası sabit 2.500 USD (vergi hariç); genel indirimden etkilenmez. Ödeme ve kredi işlemi başlatılmaz.</p><div className="field"><label>Starter / Growth yıllık indirim (%)<input type="number" name="annualDiscount" min={0} max={50} required defaultValue={data.config.annualDiscount}/></label></div><div style={{overflowX:"auto"}}><table className="business-package-table" style={{width:"100%",minWidth:460,borderCollapse:"collapse"}}><thead><tr><th scope="col">Özellik</th>{data.config.packages.map(p=><th scope="col" key={p.id}>{p.name}</th>)}</tr></thead><tbody>{fields.map(([key,label])=><tr key={key}><th scope="row">{label}</th>{data.config.packages.map(p=><td key={p.id}><input aria-label={p.name+" "+label} type="number" name={p.id+"-"+key} defaultValue={p[key]} min={key==="price"||key==="brands"||key==="minSeconds"||key==="maxSeconds"?1:0} step={key==="price"?"0.01":"1"} required/></td>)}</tr>)}</tbody></table></div></section>
 <button className="btn" type="submit">Business ayarlarını kaydet</button></form>}{data&&<BusinessWhopVerify targets={data.config.packages.flatMap(p=>(["monthly","annual"] as const).map(b=>({key:p.id+"_"+b,name:p.name+" / "+(b==="monthly"?"Aylık":"Yıllık"),price:businessBudget(p,b,data.config.annualDiscount).totalUSD.toFixed(2)})))}/>}<BusinessBillingReconcile/><BusinessPaymentReview/><BusinessPaymentProofForm/><BusinessCostReview/><BusinessQueuePreflight/><div id="business-admin-analysis"><BusinessBrandPreview/></div></AdminShell>
}
