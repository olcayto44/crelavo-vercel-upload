import {cookies} from "next/headers";
import {revalidatePath} from "next/cache";
import {AdminShell} from "@/components/AdminShell";
import {AdminLoginPanel} from "@/components/AdminLoginPanel";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {isOwnerMonitorAllowed} from "@/lib/studio-agent/reconciliation-monitor";
import {libraryEnvironment} from "@/lib/studio-agent/library-environment";
import {z} from "zod";
export const dynamic="force-dynamic";
async function owner(){
 const s=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
 return s&&isOwnerMonitorAllowed(s.email,getExpectedAdminEmail())?s:null;
}
async function review(form:FormData){
 "use server";
 const session=await owner(),env=libraryEnvironment();if(!session||!env)throw Error("Yetki gerekli");
 const parsed=z.object({id:z.string().uuid(),status:z.enum(["verified","rejected","revoked"]),note:z.string().trim().min(10).max(1000),evidence:z.literal("on")}).safeParse({id:form.get("id"),status:form.get("status"),note:form.get("note"),evidence:form.get("evidence")});
 if(!parsed.success)throw Error("İnceleme kaydı eksik.");
 const v=parsed.data;
 const r=await env.db.rpc("studio_library_permission_review",{p_media:v.id,p_reviewer:session.email,p_status:v.status,p_note:v.note});
 if(r.error||r.data!==true)throw Error("İnceleme kaydedilemedi.");
 revalidatePath("/admin/asset-library");
}
export default async function AdminAssetLibrary(){
 const session=await owner();if(!session)return <AdminLoginPanel/>;
 const env=libraryEnvironment();if(!env)return <AdminShell title="Assets yönetimi"><p>Kütüphane henüz bu ortamda etkin değil.</p></AdminShell>;
 const kinds=["character","voice","environment","object","style","motion","sound"];
 const counts=await Promise.all(kinds.map(async kind=>{let q=env.db.from("studio_library_items").select("id",{count:"exact",head:true}).eq("kind",kind).is("archived_at",null);if(env.owner)q=q.eq("user_id",env.owner);const r=await q;return {kind,count:r.error?null:r.count}}));
 let q=env.db.from("studio_library_permissions").select("media_id,identity_kind,status,face_allowed,voice_allowed,declared_at").in("status",["pending","verified"]).order("declared_at",{ascending:false}).limit(100);if(env.owner)q=q.eq("user_id",env.owner);
 const r=await q;
 return <AdminShell title="Assets yönetimi" description={env.scope==="isolated"?"İzole test · gerçek müşteri verisi yok":"Özel kütüphane yönetimi"}>
 <section className="card"><h2>Kütüphane istatistikleri</h2><div style={{display:"flex",flexWrap:"wrap",gap:12}}>{counts.map(c=><p key={c.kind}>{c.kind}: <strong>{c.count??"Veri yok"}</strong></p>)}</div></section>
 <section className="card"><h2>Kullanım izni inceleme sırası</h2><p>Yükleyen kişinin beyanı tek başına doğrulama değildir. Yüz, ses ve ticari kullanım hakkına ilişkin gerçek kanıt güvenli süreçte incelenmeden onay vermeyin. Bu ekran biyometrik doğrulama veya otomatik kimlik kontrolü yapmaz. İzin onaylansa dahi ücretli üretim kapalıdır.</p>
 {r.error?<p>İnceleme verileri yüklenemedi.</p>:r.data?.length===0?<p>Bekleyen kayıt yok.</p>:r.data?.map(p=><form key={p.media_id} action={review} style={{display:"grid",gap:8,borderTop:"1px solid #504560",padding:"12px 0"}}><input type="hidden" name="id" value={p.media_id}/><strong>{p.media_id} · {p.identity_kind} · {p.status}</strong><small>Yüz izni beyanı: {p.face_allowed?"Var":"Yok"} · Ses izni beyanı: {p.voice_allowed?"Var":"Yok"}</small><label>Karar<select name="status" required defaultValue="">{p.status==="pending"?<><option value="" disabled>Seçin</option><option value="rejected">Reddet</option><option value="verified">Kanıtı incelenmiş izin kaydı</option><option value="revoked">İzni geri çek</option></>:<option value="revoked">İzni geri çek</option>}</select></label><label>İnceleme gerekçesi / güvenli kanıt kaydı referansı<textarea name="note" required minLength={10} maxLength={1000}/></label><label><input type="checkbox" name="evidence" required/> Kararı destekleyen kanıtı veya ret/geri çekme gerekçesini inceledim.</label><button type="submit">İncelemeyi kaydet</button></form>)}
 </section></AdminShell>;
}
