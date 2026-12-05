import Link from "next/link";
import { getCategory } from "@/lib/crelavo/categoryCatalog";
import { AdminShell } from "@/components/AdminShell";
import { AdminProductionsTable } from "@/components/AdminProductionsTable";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function AdminProductionsPage({searchParams}:{searchParams:Promise<{category?:string}>}) {
  const requested=(await searchParams).category;
  const category=getCategory(requested);
  const supabase = supabaseAdmin();
  if(requested&&!category)return <AdminShell title="Invalid production category" description="Only active categories can be filtered."><Link href="/admin/studio-capabilities">28 kategoriye dön</Link></AdminShell>;
  const jobsQuery=supabase.from("production_jobs").select("id,user_id,production_id,type,status,fail_code,fail_message,credits_cost,provider,heartbeat_at,created_at");
  const failuresQuery=supabase.from("production_requests").select("id,title,production_type,status,generation_status,error_message,updated_at").or("status.eq.failed,generation_status.ilike.%failed%");
  const [{ data: jobs, error: jobsError }, { data: failures }] = await Promise.all([
    (category?jobsQuery.eq("type",category.id):jobsQuery).order("created_at", { ascending: false }).limit(100),
    (category?failuresQuery.eq("production_type",category.id):failuresQuery).order("updated_at", { ascending: false }).limit(50)
  ]);
  return <AdminShell title={category?category.label+" production requests":"All production requests"} description="Manage requests from all production categories by status, notes, and delivery links.">
    {(!category||category.id==="video")&&<p><Link className="btn secondary" href="/admin/studio-video-report">Studio video üretim ve maliyet takibi (test)</Link></p>}
    {category&&<p><Link href="/admin/studio-capabilities">28 kategoriye dön</Link> · <Link href="/admin/productions">Tüm üretimler</Link></p>}
    <section className="card admin-wide-card" style={{ marginBottom: 20, overflowX: "auto" }}><span className="badge">Failures</span><h2>Failed production requests</h2>{failures?.length ? <table><thead><tr><th>Production</th><th>Type</th><th>Status</th><th>Error</th><th>Updated</th></tr></thead><tbody>{failures.map((item) => <tr key={item.id}><td>{item.title || item.id}</td><td>{item.production_type || "—"}</td><td>{item.generation_status || item.status}</td><td>{item.error_message || "—"}</td><td>{item.updated_at ? new Date(item.updated_at).toLocaleString("tr-TR") : "—"}</td></tr>)}</tbody></table> : <p>Başarısız production kaydı görünmüyor.</p>}</section>
    <section className="card admin-wide-card" style={{ marginBottom: 20, overflowX: "auto" }}><span className="badge">Production jobs</span><h2>Provider job health</h2>{jobsError ? <p>production_jobs okunamadı. Supabase migration durumunu kontrol et.</p> : jobs?.length ? <table><thead><tr><th>Type</th><th>Status</th><th>Provider</th><th>Failure</th><th>Credits</th><th>Heartbeat</th></tr></thead><tbody>{jobs.map((job) => <tr key={job.id}><td>{job.type}</td><td>{job.status}</td><td>{job.provider || "—"}</td><td>{job.fail_code || job.fail_message || "—"}</td><td>{job.credits_cost}</td><td>{job.heartbeat_at ? new Date(job.heartbeat_at).toLocaleString("tr-TR") : "—"}</td></tr>)}</tbody></table> : <p>Henüz production job kaydı yok.</p>}</section>
    <section className="card admin-wide-card"><AdminProductionsTable key={category?.id??"all"} productionTypeFilter={category?.id} /></section>
  </AdminShell>;
}
