import {cookies} from "next/headers";
import {revalidatePath} from "next/cache";
import {AdminShell} from "@/components/AdminShell";
import {AdminLoginPanel} from "@/components/AdminLoginPanel";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {supabaseAdmin} from "@/lib/supabase";
import {z} from "zod";
export const dynamic="force-dynamic";
async function isOwner(){const email=getExpectedAdminEmail(),session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);return !!email&&session?.email===email;}
async function moderate(form:FormData){
 "use server";
 if(!await isOwner())throw Error("Unauthorized");
 const v=z.object({id:z.string().uuid(),status:z.enum(["published","hidden"]),reason:z.enum(["spam","privacy","abuse","not_genuine"]).optional()}).parse({id:form.get("id"),status:form.get("status"),reason:form.get("reason")||undefined});
 if(v.status==="hidden"&&!v.reason)throw Error("Moderation reason required");
 const r=await supabaseAdmin().from("studio_customer_reviews").update({status:v.status,moderation_reason:v.status==="hidden"?v.reason:null,moderated_at:new Date().toISOString()}).eq("id",v.id).in("status",["pending","published","hidden"]).select("id");
 if(r.error||r.data?.length!==1)throw Error("Review unavailable");
 revalidatePath("/");revalidatePath("/admin/customer-reviews");
}
export default async function CustomerReviewsAdmin(){
 if(!await isOwner())return <AdminLoginPanel/>;
 const r=await supabaseAdmin().from("studio_customer_reviews").select("id,category,rating,author_name,review_text,status,moderation_reason,created_at").order("created_at",{ascending:false}).limit(100);
 return <AdminShell title="Müşteri değerlendirmeleri" description="Yalnızca doğrulanmış üretim sonrası gerçek değerlendirmeler. Olumsuz puanlar tek başına gizleme nedeni değildir.">
 {r.error?<p>Değerlendirme verisi alınamadı.</p>:!r.data?.length?<p>Henüz müşteri değerlendirmesi yok.</p>:r.data.map(x=><article key={x.id} className="card" style={{padding:16,marginBottom:12}}><h2>{x.author_name} · {x.rating}/5</h2><p>{x.category} · {x.status} · {String(x.created_at).slice(0,10)}</p><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{x.review_text||"Yalnızca puan"}</p>{x.moderation_reason&&<p>Moderasyon nedeni: {x.moderation_reason}</p>}{x.status!=="withdrawn"&&<div style={{display:"flex",gap:10,flexWrap:"wrap"}}><form action={moderate}><input type="hidden" name="id" value={x.id}/><input type="hidden" name="status" value="published"/><button className="btn" type="submit">Yayımla</button></form><form action={moderate}><input type="hidden" name="id" value={x.id}/><input type="hidden" name="status" value="hidden"/><select name="reason" required defaultValue=""><option value="" disabled>Gizleme nedeni</option><option value="spam">Spam</option><option value="privacy">Kişisel veri</option><option value="abuse">Hakaret / kötüye kullanım</option><option value="not_genuine">Gerçek deneyim değil</option></select><button className="btn secondary" type="submit">Gizle</button></form></div>}</article>)}
 </AdminShell>
}
