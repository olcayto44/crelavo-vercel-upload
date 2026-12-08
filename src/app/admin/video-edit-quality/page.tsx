import {cookies} from "next/headers";
import {revalidatePath} from "next/cache";
import {createHash} from "node:crypto";
import {AdminShell} from "@/components/AdminShell";
import {AdminLoginPanel} from "@/components/AdminLoginPanel";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {supabaseAdmin} from "@/lib/supabase";
import {z} from "zod";
export const dynamic="force-dynamic";
const route="/admin/video-edit-quality",uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/),ops=z.enum(["enhance","background","object","subtitles"]),origin="https://yahegfagwxvixjnybkaw.supabase.co";
async function ownerSession(){const email=getExpectedAdminEmail(),s=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);return !!email&&s?.email===email?email:null;}
async function review(form:FormData){
 "use server";
 const email=await ownerSession();if(!email||process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==origin)throw Error("Unauthorized");
 const v=z.object({id:uuid,task:uuid,sha:hash,decision:z.enum(["accept","reject"]),confirm:z.literal("yes")}).parse({id:form.get("id"),task:form.get("task"),sha:form.get("sha"),decision:form.get("decision"),confirm:form.get("confirm")});
 const r=await supabaseAdmin().rpc("studio_special_customer_review",{p_id:v.id,p_task:v.task,p_sha:v.sha,p_accept:v.decision==="accept",p_reviewer_sha:createHash("sha256").update(email).digest("hex")});
 if(r.error||!["settled","refunded","reconcile_required"].includes(r.data?.state))throw Error("Quality decision not confirmed");
 revalidatePath(route);revalidatePath("/admin/productions");
}
async function signed(db:ReturnType<typeof supabaseAdmin>,bucket:string,path:string){
 const b=await db.storage.getBucket(bucket);if(b.error||b.data?.public!==false)throw Error("Private storage");
 const r=await db.storage.from(bucket).createSignedUrl(path,120);if(r.error||!r.data?.signedUrl)throw Error("Unavailable");
 const u=new URL(r.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+path||u.username||u.password||u.hash||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("URL scope");return u.href;
}
export default async function VideoEditQualityAdmin(){
 if(!await ownerSession())return <AdminLoginPanel/>;
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==origin)return <AdminShell title="Video düzenleme kalite kontrolü" description="Canlı ortam doğrulaması gerekli."><p>Bu ortamda inceleme kapalı.</p></AdminShell>;
 const db=supabaseAdmin(),r=await db.from("studio_video_edit_reservations").select("id,user_id,project_id,source_sha256,operation,credits,estimated_micro_usd").eq("state","reserved").in("operation",ops.options).limit(20);
 const cards=[];
 if(!r.error)for(const row of r.data??[]){
  try{
   const x=z.object({id:uuid,user_id:uuid,project_id:uuid,source_sha256:hash,operation:ops,credits:z.number().int().positive(),estimated_micro_usd:z.coerce.number().int().positive().max(700000)}).parse(row);
   const [a,c,p,o,d]=await Promise.all([db.from("studio_video_edit_artifacts").select("task_id,object_path,sha256,bytes,duration_ms,mime").eq("reservation_id",x.id).maybeSingle(),db.from("studio_video_edit_cost_receipts").select("task_id,actual_micro_usd,outcome").eq("reservation_id",x.id).maybeSingle(),db.from("studio_special_edit_candidate_proofs").select("*").eq("reservation_id",x.id).maybeSingle(),db.from("studio_special_edit_orders").select("object_prompt,model").eq("reservation_id",x.id).maybeSingle(),db.from("studio_special_edit_quality_decisions").select("accepted").eq("reservation_id",x.id).maybeSingle()]);
   if([a,c,p,o,d].some(z=>z.error)||!a.data||!c.data||!p.data||!o.data||d.data)continue;
   const artifact=a.data,proof=p.data,cost=Number(c.data.actual_micro_usd),prefix=x.user_id+"/"+x.project_id+"/"+x.id,ext=x.operation==="background"?"webm":x.operation==="subtitles"?"srt":"mp4",mime=x.operation==="background"?"video/webm":x.operation==="subtitles"?"application/x-subrip":"video/mp4";
   if(!uuid.safeParse(artifact.task_id).success||!hash.safeParse(artifact.sha256).success||artifact.task_id!==c.data.task_id||artifact.task_id!==proof.task_id||artifact.sha256!==proof.result_sha256||proof.source_sha256!==x.source_sha256||artifact.object_path!==prefix+"."+ext||artifact.mime!==mime||c.data.outcome!=="delivered"||cost<=0||cost>x.estimated_micro_usd||proof.audio_preserved!==true)continue;
   const [source,result]=await Promise.all([signed(db,"studio-video-edit-transfer",prefix+"/"+x.source_sha256+".mp4"),signed(db,"studio-video-edit-special-results",artifact.object_path)]);
   cards.push({id:x.id,operation:x.operation,credits:x.credits,cost,task:artifact.task_id,sha:artifact.sha256,source,result,mime,prompt:o.data.object_prompt,alpha:proof.alpha_samples?proof.alpha_mixed+"/"+proof.alpha_samples:null,captions:proof.caption_count});
  }catch{continue}
 }
 return <AdminShell title="Video düzenleme kalite kontrolü" description="Gerçek sağlayıcı çıktısını kaynakla karşılaştırın. Onay tahsilatı, ret kredi iadesini atomik olarak sonuçlandırır. Teknik kanıt ve maliyet kaydı olmayan işler burada görünmez.">
 {r.error?<p>Kuyruk alınamadı.</p>:!cards.length?<p>İncelenecek doğrulanmış çıktı yok.</p>:cards.map(x=><article key={x.id} className="card" style={{padding:16,marginBottom:16}}>
 <h2>{x.operation} · {x.credits} kredi</h2><p>Sağlayıcı maliyeti: ${(x.cost/1000000).toFixed(4)}{x.alpha?" · Alpha: "+x.alpha:""}{x.captions?" · Altyazı: "+x.captions:""}</p>{x.prompt&&<p style={{overflowWrap:"anywhere"}}>İstek: {x.prompt}</p>}
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}><div><h3>Kaynak</h3><video src={x.source} controls preload="none" style={{width:"100%"}}/></div><div><h3>Sonuç</h3>{x.mime==="application/x-subrip"?<a href={x.result} target="_blank" rel="noreferrer">Altyazı dosyasını incele</a>:<video src={x.result} controls preload="none" style={{width:"100%"}}/>}</div></div>
 <form action={review} style={{display:"grid",gap:8}}><input type="hidden" name="id" value={x.id}/><input type="hidden" name="task" value={x.task}/><input type="hidden" name="sha" value={x.sha}/><label><input type="checkbox" name="confirm" value="yes" required/> Kaynak ve sonucu inceledim; seçtiğim kararın kredi etkisini onaylıyorum.</label><select name="decision" required defaultValue=""><option value="" disabled>Kalite kararı</option><option value="accept">Onayla ve tahsil et</option><option value="reject">Reddet ve krediyi iade et</option></select><button type="submit" className="btn">Kararı kaydet</button></form>
 </article>)}
 </AdminShell>
}
