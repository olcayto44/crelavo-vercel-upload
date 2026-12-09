import Link from "next/link";
import {Header} from "@/components/Header";
import {publicOrigin} from "@/lib/category-detail-meta";
import {localizedServiceAlternates,type LocalizedServiceProfile} from "@/lib/localized-service-profiles";
import styles from "./CategoryDetailPage.module.css";
export function TurkishServicePage({profile:p}:{profile:LocalizedServiceProfile}){
 const path="/tr/"+p.slug,url=publicOrigin+path,href=p.category==="video"?"/dashboard/studio/video?uiLang=tr":"/join";
 const graph={"@context":"https://schema.org","@graph":[{"@type":"WebPage","@id":url+"#page",url,name:p.title,description:p.description,inLanguage:"tr-TR",isPartOf:{"@type":"WebSite","@id":publicOrigin+"#website",name:"Crelavo",url:publicOrigin},breadcrumb:{"@id":url+"#breadcrumb"}},{"@type":"BreadcrumbList","@id":url+"#breadcrumb",itemListElement:[{"@type":"ListItem",position:1,name:"Crelavo",item:publicOrigin},{"@type":"ListItem",position:2,name:"Kategoriler",item:publicOrigin+"/categories"},{"@type":"ListItem",position:3,name:p.title,item:url}]}]};
 return <><Header languageOverride="tr" hideLanguageLinks/><main lang="tr-TR" className={styles.page} data-localized-service={p.slug}><style>{".public-side-rail,.ad-rail,.ad-rail-right,.trial-fomo-rail,.trial-fomo-flash{display:none!important}.page-with-rails{padding-left:0!important;padding-right:0!important}"}</style><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(graph).replace(/</g,"\\u003c")}}/><div className={styles.wrap}>
 <nav className={styles.crumb} aria-label="Sayfa yolu"><Link href="/">Crelavo</Link><span>/</span><Link href="/categories">Kategoriler</Link><span>/</span><span aria-current="page">{p.title}</span><Link href={localizedServiceAlternates(p)["en-US"]} hrefLang="en-US" lang="en">English</Link></nav>
 <section className={styles.hero}><div><p className={styles.eyebrow}>CRELAVO AI STUDIO</p><h1>{p.title}</h1><p className={styles.lead}>{p.description}</p><div className={styles.actions}><Link href={href} className={styles.primary}>Projeyi başlat</Link><Link href="/tr/pricing" className={styles.secondary}>Fiyatları incele</Link></div><p className={styles.note}>Üretim ve teslim kapsamı onaydan önce belirlenir. Stüdyo arayüzünün bazı bölümleri İngilizce olabilir.</p></div><article className={styles.briefPanel}><h2>Projenizi planlayın</h2><p>{p.intro}</p></article></section>
 {p.sections.map(([heading,body])=><section className={styles.section} key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
 <section className={styles.section}><h2>Sık sorulan sorular</h2><div className={styles.faq}>{p.faq.map(([q,answer])=><details key={q}><summary>{q}</summary><p>{answer}</p></details>)}</div></section>
 <section className={styles.section}><h2>İlgili yapay zekâ araçları</h2><div className={styles.related}>{p.related.map(([label,path])=><Link key={path} href={path}>{label}</Link>)}</div></section>
 <section className={styles.final}><div><h2>Projenizi hazırlayın</h2><p>Fikrinizi tanımlayın, kapsamı ve üretim koşullarını inceleyin.</p></div><Link href={href} className={styles.primary}>Projeyi başlat</Link></section></div></main></>;
}
