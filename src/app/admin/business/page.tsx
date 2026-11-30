import Link from "next/link";
import {BusinessBrandPreview} from "@/components/BusinessBrandPreview";
import {BusinessMediaEditor} from "@/components/BusinessMediaEditor";
import {cookies} from "next/headers";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {AdminShell} from "@/components/AdminShell";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {supabaseAdmin} from "@/lib/supabase";
import {BUSINESS_KEY,readBusinessConfig,normalizeBusiness,defaults} from "@/lib/business-sales-config";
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
 next=normalizeBusiness({heroId:field("heroId"),galleryIds:field("galleryIds").split(/[\n,]+/).map(s=>s.trim()).filter(Boolean),headline:field("headline"),description:field("description"),seoTitle:field("seoTitle"),seoDescription:field("seoDescription"),annualDiscount:n("annualDiscount"),packages:defaults.packages.map(p=>({...p,...Object.fromEntries(["price","images","videos","minSeconds","maxSeconds","brands","ambassadors","revisions"].map(k=>[k,n(p.id+"-"+k)]))})),photos:JSON.parse(field("photos"))});
 const valid=new Set((await getConfiguredShowcaseVideos()).filter(v=>v.publishStatus==="published"&&v.videoUrl).map(v=>v.id));if([next.heroId,...next.galleryIds].filter(Boolean).some(id=>!valid.has(id)))throw Error("Video not published");
 }catch{redirect("/admin/business?status=invalid")}
 const db=supabaseAdmin();const record={key:BUSINESS_KEY,value:next,description:"Business sales portfolio and indicative quote settings",updated_at:new Date().toISOString()};
 const result=current.revision?await db.from("platform_configs").update(record).eq("key",BUSINESS_KEY).eq("updated_at",current.revision).select("key").maybeSingle():await db.from("platform_configs").insert(record).select("key").maybeSingle();
 if(result.error||!result.data)redirect("/admin/business?status=conflict");
 revalidatePath("/ecommerce-creative-packages");revalidatePath("/contact");revalidatePath("/admin/business");redirect("/admin/business?status=saved");
}
const fields=[["price","Aylık USD"],["images","Görsel / ay"],["videos","Video / ay"],["minSeconds","Minimum saniye"],["maxSeconds","Maksimum saniye"],["brands","Marka"],["ambassadors","Avatar"],["revisions","Revizyon"]] as const;
export default async function Page({searchParams}:{searchParams:Promise<{status?:string}>}){
 if(!await owner())return null;
 const data=await readBusinessConfig().catch(()=>null);
 const videos=await getConfiguredShowcaseVideos();const status=(await searchParams).status;
 return <AdminShell title="Business satış yönetimi" description="AI Marketing Studio vitrinini, teklif paketlerini ve SEO metnini tek ekrandan yönet. Bu ayarlar ödeme başlatmaz."><div className="button-nav"><Link className="btn secondary" href="/ecommerce-creative-packages">Satış sayfasını aç</Link><Link className="btn secondary" href="/admin/showcase-videos">Video yükle / yayınla</Link><Link className="btn secondary" href="/admin/inbox">Teklif talepleri</Link></div>
 {!data?<p role="alert">Ayarlar okunamadı. Veritabanı bağlantısını kontrol edin; kayıt kapalı.</p>:<form action={save} style={{display:"grid",gap:24}}><input type="hidden" name="revision" value={data.revision}/>{status&&<p role="status">{status==="saved"?"Ayarlar kaydedildi.":status==="invalid"?"Geçersiz alan veya yayınlanmamış video ID'si.": "Ayarlar değişmiş veya kayıt başarısız. Sayfayı yenileyip tekrar deneyin."}</p>}
 <section className="card"><h2>Hero ve SEO</h2><div className="field"><label>Hero başlığı<input name="headline" defaultValue={data.config.headline} required maxLength={150}/></label></div><div className="field"><label>Açıklama<textarea name="description" defaultValue={data.config.description} required maxLength={600}/></label></div><div className="field"><label>SEO başlığı<input name="seoTitle" defaultValue={data.config.seoTitle} required maxLength={120}/></label></div><div className="field"><label>SEO açıklaması<textarea name="seoDescription" defaultValue={data.config.seoDescription} required maxLength={300}/></label></div><div className="field"><label>Hero videosu<select name="heroId" defaultValue={data.config.heroId}><option value="">Varsayılan: Crelavo Coastal Bag Escape</option>{videos.filter(v=>v.videoUrl).map(v=><option key={v.id} value={v.id}>{v.title} — {v.orientation??"format belirtilmemiş"}</option>)}</select></label></div></section>
 <BusinessMediaEditor videos={videos.filter(v=>v.videoUrl).map(v=>({id:v.id,title:v.title,imageUrl:v.imageUrl,orientation:v.orientation}))} initialIds={data.config.galleryIds} initialPhotos={data.config.photos}/>
 <section className="card"><h2>Teklif paketleri</h2><p>Önerilen fiyat ve teslim adetleri. Ödeme ve kredi işlemi başlatılmaz.</p><div className="field"><label>Yıllık indirim (%)<input type="number" name="annualDiscount" min={0} max={50} required defaultValue={data.config.annualDiscount}/></label></div><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:16}}>{data.config.packages.map(p=><fieldset key={p.id}><legend>{p.name}</legend>{fields.map(([key,label])=><div className="field" key={key}><label>{label}<input type="number" name={p.id+"-"+key} defaultValue={p[key]} min={key==="price"||key==="brands"||key==="minSeconds"||key==="maxSeconds"?1:0} step={key==="price"?"0.01":"1"} required/></label></div>)}</fieldset>)}</div></section>
 <button className="btn" type="submit">Business ayarlarını kaydet</button></form>}<BusinessBrandPreview/></AdminShell>
}
