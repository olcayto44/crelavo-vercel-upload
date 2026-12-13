import Link from "next/link";
import {exclusiveInfluencers,exclusiveCommercialIdentityStatus} from "@/lib/studio-agent/exclusive-influencers";
import {exclusivePoseSlots} from "@/lib/studio-agent/exclusive-pose-contract";
import {exclusiveAcceptedPoses} from "@/lib/studio-agent/exclusive-poses.server";
import {exclusivePortraits} from "@/lib/studio-agent/exclusive-portraits.server";
import {exclusiveModelArchives} from "@/lib/studio-agent/exclusive-model-archives.server";
export const dynamic="force-dynamic";
export const metadata={title:"Crelavo Exclusive | Character library",robots:{index:false,follow:false}};
const countryNames=new Intl.DisplayNames(["tr"],{type:"region"});
export default function CharacterLibrary(){
 const models=exclusiveInfluencers.filter(m=>m.age>=18&&m.status==="provider_tested"&&Object.hasOwn(exclusivePortraits,m.slug)&&Object.hasOwn(exclusiveModelArchives,m.slug)&&exclusiveModelArchives[m.slug].version===m.identityVersion);
 const total=models.reduce((n,m)=>n+exclusivePoseSlots.filter(([id])=>Object.hasOwn(exclusiveAcceptedPoses,m.slug+"/"+id)).length,0);
 return <main className="container section" style={{maxWidth:1200,margin:"0 auto",padding:"24px 16px 60px"}}>
 <nav aria-label="Studio navigation" style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:24}}><Link href="/dashboard">Dashboard</Link><Link href="/dashboard/studio-elements">Media Library</Link><Link href="/dashboard/studio?category=virtual_model_studio">Studio</Link></nav>
 <header><span className="badge">Crelavo Exclusive</span><h1>Character Library / Karakter Kütüphanesi</h1><p>{models.length} trained fictional adult characters · {total} screened reference poses.</p><p>Görselleri inceleyin ve karakteri Studio taslağınıza seçin. Bu katalogda ücretli üretim, ses veya canlı yayın başlatılmaz. Eğitim tamamlanması ticari kimlik onayı değildir.</p></header>
 <section aria-label="Trained fictional characters" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(310px,100%),1fr))",gap:20,marginTop:24,alignItems:"start"}}>
 {models.map(m=>{const poses=exclusivePoseSlots.filter(([id])=>Object.hasOwn(exclusiveAcceptedPoses,m.slug+"/"+id));const correction=exclusiveCommercialIdentityStatus(m.slug)==="correction_required";const href="/dashboard/studio?category=virtual_model_studio&exclusiveModel="+encodeURIComponent(m.slug);return <article key={m.slug} id={m.slug} className="production-hero-card clean-feed-section" style={{padding:16,borderRadius:16,minWidth:0}}>
 <img src={"/api/studio/exclusive-influencers/portrait/"+m.slug} alt={m.name+" reference portrait"} loading="lazy" width={384} height={384} style={{width:"100%",height:"auto",aspectRatio:"1",objectFit:"cover",borderRadius:12}}/>
 <h2 style={{marginTop:12,marginBottom:4}}>{m.name}</h2><p>{countryNames.of(m.country)} · {m.age} · {m.niches.join(" / ")}</p>
 <p><strong>Model eğitildi · arşiv kayıtlı</strong> · {poses.length}/18 poz · v{m.identityVersion}</p><progress max={18} value={poses.length} aria-label={m.name+" pose completion"} style={{width:"100%"}}/>
 <p role="status">{correction?"Kimlik tutarlılığı düzeltmesi gerekli":"Ticari kimlik onayı bekliyor"} · Üretim kapalı · Kalıcı ses atanmadı</p>
 <details><summary style={{cursor:"pointer",padding:"8px 0"}}>Poz kütüphanesi / View poses ({poses.length}/18)</summary><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10,marginTop:10}}>{poses.map(([id,tr,en])=>{const url="/api/studio/exclusive-influencers/pose/"+m.slug+"/"+id;return <figure key={id} style={{margin:0}}><a href={url} target="_blank" rel="noreferrer"><img src={url} alt={m.name+" "+en} loading="lazy" width={240} height={240} style={{width:"100%",height:"auto",aspectRatio:"1",objectFit:"contain",borderRadius:8}}/></a><figcaption style={{fontSize:12}}>{tr} / {en}</figcaption></figure>})}</div></details>
 <Link className="btn secondary" href={href} style={{marginTop:12,display:"inline-flex"}}>Studio taslağında seç / Select in Studio</Link>
 </article>})}
 </section><p style={{marginTop:24}}>All characters are fictional Crelavo concepts. Only screened public reference images are displayed; model weights, customer files and unreviewed images remain private.</p>
 </main>;
}
