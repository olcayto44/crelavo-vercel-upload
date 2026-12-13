import Link from "next/link";
import { SiteBrandLogo } from "@/components/SiteBrandLogo";
import {exclusiveInfluencers,exclusiveCommercialIdentityStatus} from "@/lib/studio-agent/exclusive-influencers";
import {exclusivePoseSlots} from "@/lib/studio-agent/exclusive-pose-contract";
import {exclusiveAcceptedPoses} from "@/lib/studio-agent/exclusive-poses.server";
import {exclusivePortraits} from "@/lib/studio-agent/exclusive-portraits.server";
import {exclusiveModelArchives} from "@/lib/studio-agent/exclusive-model-archives.server";
export const dynamic="force-dynamic";
export const metadata={title:"Crelavo Exclusive | Character library",robots:{index:false,follow:false}};
const value=(v:string|string[]|undefined)=>typeof v==="string"?v:"";
const sectors:Record<string,string>={beauty:"Güzellik",fashion:"Moda",skincare:"Cilt bakımı",technology:"Teknoloji",lifestyle:"Yaşam tarzı",travel:"Seyahat",luxury:"Lüks",corporate:"Kurumsal",business:"İş dünyası",family:"Aile",wellness:"Wellness",home:"Ev",UGC:"UGC"};
const fields={display:"grid",gap:5,minWidth:0} as const;
export default async function CharacterLibrary({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams,tr=value(q.uiLang)==="tr",lang=tr?"tr":"en",countryNames=new Intl.DisplayNames([lang],{type:"region"}),country=value(q.country),gender=value(q.gender),age=value(q.age),sector=value(q.sector),selectedSlug=value(q.model);
 const models=exclusiveInfluencers.filter(m=>m.age>=18&&m.status==="provider_tested"&&Object.hasOwn(exclusivePortraits,m.slug)&&Object.hasOwn(exclusiveModelArchives,m.slug)&&exclusiveModelArchives[m.slug].version===m.identityVersion);
 const countries=Array.from(new Set(models.map(m=>m.country))).sort(),niches=Array.from(new Set(models.flatMap(m=>[...m.niches]))).sort();
 const visible=models.filter(m=>(!country||m.country===country)&&(!gender||m.gender===gender)&&(!age||age==="18-34"&&m.age<=34||age==="35-49"&&m.age>=35&&m.age<=49||age==="50+"&&m.age>=50)&&(!sector||m.niches.some(n=>n===sector)));
 const total=models.reduce((n,m)=>n+exclusivePoseSlots.filter(([id])=>Object.hasOwn(exclusiveAcceptedPoses,m.slug+"/"+id)).length,0);
 const label=(s:string)=>tr?sectors[s]||s:s;
 const all=tr?"Tümü":"All";
 const selected=visible.find(m=>m.slug===selectedSlug);
 const libraryUrl=(model?:string,locale=lang)=>{const params=new URLSearchParams({uiLang:locale});for(const [k,v] of Object.entries({country,gender,age,sector})){if(v)params.set(k,v)}if(model)params.set("model",model);return "/dashboard/character-library?"+params.toString()};
 return <main lang={lang} className="container section" style={{maxWidth:1200,margin:"0 auto",padding:"24px 16px 60px"}}>
 <nav aria-label={tr?"Studio menüsü":"Studio navigation"} style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:16,marginBottom:24}}><Link href={tr?"/tr":"/"} aria-label="Crelavo"><SiteBrandLogo compact /></Link><Link href="/dashboard">{tr?"Panel":"Dashboard"}</Link><Link href="/dashboard/studio-elements">{tr?"Medya Kütüphanesi":"Media Library"}</Link><Link href={"/dashboard/studio?category=virtual_model_studio&uiLang="+lang}>Studio</Link><Link href={libraryUrl(selected?.slug,tr?"en":"tr")}>{tr?"English":"Türkçe"}</Link></nav>
 <header><span className="badge">Crelavo Exclusive</span><h1>{tr?"Karakter Kütüphanesi":"Character Library"}</h1><p>{tr?`${models.length} eğitilmiş kurgusal yetişkin karakter · ${total} incelenmiş referans pozu.`:`${models.length} trained fictional adult characters · ${total} screened reference poses.`}</p><p>{tr?"Karakteri inceleyin ve Studio taslağınıza seçin. Ücretli üretim, ses ve canlı yayın henüz etkin değil.":"Browse a character and select it in a Studio draft. Paid generation, voice and live streaming are not enabled."}</p></header>
 <form method="get" action="/dashboard/character-library" aria-label={tr?"Karakter filtreleri":"Character filters"} className="production-hero-card" style={{padding:16,marginTop:20,display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(150px,100%),1fr))",gap:12,alignItems:"end"}}>
 <input type="hidden" name="uiLang" value={lang}/>
 <label style={fields}>{tr?"Ülke":"Country"}<select name="country" defaultValue={country}><option value="">{all}</option>{countries.map(c=><option key={c} value={c}>{countryNames.of(c)}</option>)}</select></label>
 <label style={fields}>{tr?"Cinsiyet":"Gender"}<select name="gender" defaultValue={gender}><option value="">{all}</option><option value="female">{tr?"Kadın":"Female"}</option><option value="male">{tr?"Erkek":"Male"}</option></select></label>
 <label style={fields}>{tr?"Yaş":"Age"}<select name="age" defaultValue={age}><option value="">{all}</option>{["18-34","35-49","50+"].map(a=><option key={a}>{a}</option>)}</select></label>
 <label style={fields}>{tr?"Sektör":"Industry"}<select name="sector" defaultValue={sector}><option value="">{all}</option>{niches.map(n=><option key={n} value={n}>{label(n)}</option>)}</select></label>
 <button className="btn" type="submit">{tr?"Filtrele":"Filter"}</button><Link className="btn secondary" href={"/dashboard/character-library?uiLang="+lang}>{tr?"Temizle":"Reset"}</Link>
 </form>
 <p role="status">{visible.length}/{models.length} {tr?"karakter":"characters"}</p>
 {selected&&<section id="character-poses" className="production-hero-card clean-feed-section" style={{padding:20,margin:"16px 0",borderRadius:16}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><h2>{selected.name} · {tr?"Poz kütüphanesi":"Pose library"}</h2><Link className="btn secondary" href={libraryUrl()}>{tr?"Galeriyi kapat":"Close gallery"}</Link></div><p>{countryNames.of(selected.country)} · {selected.age} · {tr?"İncelenmiş referanslar, üretilmiş müşteri çıktıları değildir.":"Screened references, not customer-generated outputs."}</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(142px,100%),1fr))",gap:12}}>{exclusivePoseSlots.filter(([id])=>Object.hasOwn(exclusiveAcceptedPoses,selected.slug+"/"+id)).map(([id,t,e])=>{const url="/api/studio/exclusive-influencers/pose/"+selected.slug+"/"+id;return <figure key={id} style={{margin:0,minWidth:0}}><a href={url} target="_blank" rel="noreferrer"><img src={url} alt={selected.name+" "+(tr?t:e)} loading="lazy" width={240} height={240} style={{width:"100%",height:"auto",aspectRatio:"1",objectFit:"contain",borderRadius:8,background:"#111827"}}/></a><figcaption style={{fontSize:12,marginTop:5}}>{tr?t:e}</figcaption></figure>})}</div><Link className="btn" style={{marginTop:16,display:"inline-flex"}} href={"/dashboard/studio?category=virtual_model_studio&exclusiveModel="+encodeURIComponent(selected.slug)+"&uiLang="+lang}>{tr?"Studio taslağında seç":"Select in Studio"}</Link></section> }
 <section aria-label={tr?"Eğitilmiş kurgusal karakterler":"Trained fictional characters"} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(285px,100%),1fr))",gap:20,marginTop:16,alignItems:"stretch"}}>
 {visible.map(m=>{const poses=exclusivePoseSlots.filter(([id])=>Object.hasOwn(exclusiveAcceptedPoses,m.slug+"/"+id));const correction=exclusiveCommercialIdentityStatus(m.slug)==="correction_required";const href="/dashboard/studio?category=virtual_model_studio&exclusiveModel="+encodeURIComponent(m.slug)+"&uiLang="+lang;return <article key={m.slug} id={m.slug} className="production-hero-card clean-feed-section" style={{padding:16,borderRadius:16,minWidth:0,display:"flex",flexDirection:"column",alignItems:"stretch",height:"100%"}}>
 <img src={"/api/studio/exclusive-influencers/portrait/"+m.slug} alt={m.name+(tr?" referans portresi":" reference portrait")} loading="lazy" width={384} height={384} style={{width:"100%",height:"auto",aspectRatio:"1",objectFit:"cover",borderRadius:12}}/>
 <h2 style={{marginTop:12,marginBottom:4}}>{m.name}</h2><p>{countryNames.of(m.country)} · {m.age} · {m.niches.map(label).join(" / ")}</p>
 <p><strong>{tr?"Model eğitildi · arşiv kayıtlı":"Model trained · archive registered"}</strong> · {poses.length}/18 {tr?"poz":"poses"} · v{m.identityVersion}</p><progress max={18} value={poses.length} aria-label={m.name+(tr?" poz tamamlama":" pose completion")} style={{width:"100%"}}/>
 <p role="status">{correction?(tr?"Kimlik tutarlılığı düzeltmesi gerekli":"Identity correction required"):(tr?"Ticari kimlik onayı bekliyor":"Commercial identity review pending")} · {tr?"Üretim kapalı · Kalıcı ses atanmadı":"Generation disabled · Permanent voice unassigned"}</p>
 <Link className="btn secondary" href={libraryUrl(m.slug)+"#character-poses"} style={{marginTop:8,display:"inline-flex"}}>{tr?"Pozları incele":"View poses"} ({poses.length}/18)</Link>
 <Link className="btn secondary" href={href} style={{marginTop:12,display:"inline-flex"}}>{tr?"Studio taslağında seç":"Select in Studio"}</Link>
 </article>})}
 </section>{!visible.length&&<p>{tr?"Filtrelere uyan karakter bulunamadı.":"No characters match the filters."}</p>}<p style={{marginTop:24}}>{tr?"Tüm karakterler kurgusaldır. Yalnızca incelenmiş referans görselleri gösterilir; model dosyaları, müşteri dosyaları ve onaysız görseller özel depolamada kalır.":"All characters are fictional Crelavo concepts. Only screened public reference images are displayed; model weights, customer files and unreviewed images remain private."}</p>
 </main>;
}
