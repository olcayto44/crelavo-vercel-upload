import Link from "next/link";
import {cookies} from "next/headers";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {AdminShell} from "@/components/AdminShell";
import {supabaseAdmin} from "@/lib/supabase";

export const dynamic="force-dynamic";
type Entry={user:string;plan:string;status:string;end:string|null};
function Records({title,rows}:{title:string;rows:Entry[]|null}){
 return <section className="card" style={{overflowX:"auto"}}><h2>{title}</h2>
 {rows===null?<p role="alert">Abonelik verisi alınamadı. Bağlantı sağlandıktan sonra yenileyin.</p>:!rows.length?<p>Kayıt yok.</p>:<>
 <p>En son {rows.length} kayıt · Geçmiş dönemler dahildir.</p>
 <table><thead><tr><th>Üye</th><th>Plan</th><th>Durum</th><th>Dönem sonu</th></tr></thead>
 <tbody>{rows.map((r,i)=><tr key={i}><td>{r.user?<Link href={"/admin/users/"+encodeURIComponent(r.user)}>{r.user}</Link>:"—"}</td><td>{r.plan}</td><td>{r.status}</td><td>{r.end?new Date(r.end).toLocaleDateString("tr-TR",{timeZone:"Europe/Istanbul"}):"—"}</td></tr>)}</tbody></table></>}
 </section>
}
export default async function AdminBillingPage(){
 const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value??"");
 if(!session||!getExpectedAdminEmail()||session.email!==getExpectedAdminEmail())return null;
 const db=supabaseAdmin();
 const [a,b]=await Promise.all([
 db.from("subscriptions").select("user_id,plan_id,status,current_period_end_at").order("created_at",{ascending:false}).limit(100),
 db.from("business_creative_terms").select("user_id,package_id,billing,status,ends_at").order("created_at",{ascending:false}).limit(100)]);
 return <AdminShell title="Abonelikler" description="Crelavo kayıtları · Tek seferlik kredi ödemeleri ayrı izlenir.">
 <p><Link href="/admin/users">Üyeler</Link> · <Link href="/admin/studio-reconciliation">Ödeme kontrolü</Link> · <Link href="/dashboard/payment">Ödeme sayfası</Link> · <a href="/admin/billing">Yenile</a></p>
 <Records title="Kredi abonelikleri" rows={a.error?null:a.data?.map(r=>({user:r.user_id,plan:r.plan_id,status:r.status,end:r.current_period_end_at}))??null}/>
 <Records title="Business dönemleri" rows={b.error?null:b.data?.map(r=>({user:r.user_id,plan:r.package_id+" · "+r.billing,status:r.status,end:r.ends_at}))??null}/>
 </AdminShell>
}