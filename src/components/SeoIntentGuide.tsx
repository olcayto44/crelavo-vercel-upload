import {categoryComparisonSlugsForPath} from "@/lib/comparison-workflow-routes";
import {workflowRelatedLabel,type WorkflowLocale} from "@/lib/comparison-workflows";
import {getAlternativePage} from "@/lib/all-alternative-pages";
import {comparisonLocales,comparisonPath,getLocalComparison,type ComparisonLocale} from "@/lib/localized-category-comparisons";
import Link from "next/link";
import {seoIntentGuides} from "@/lib/seo-intent-guides";
import styles from "./CategoryDetailPage.module.css";

const relatedLabels:Record<string,string>={tr:"İlgili rehberler",zh:"相关指南",ar:"أدلة ذات صلة",de:"Verwandte Anleitungen",fr:"Guides associés",es:"Guías relacionadas",pt:"Guias relacionados",hi:"संबंधित मार्गदर्शिकाएँ"};
function relatedGuideLabel(path:string){return relatedLabels[path.split("/")[1]]??"Related guides";}
export function SeoIntentGuide({path}:{path:string}){
 const guide=seoIntentGuides[path];const first=path.split("/")[1];const locale:WorkflowLocale=first==="pt"||first==="hi"?"en":comparisonLocales.find(l=>l===first)??"en";
 const related=first==="pt"||first==="hi"?[]:categoryComparisonSlugsForPath(path).map(slug=>({slug,name:locale==="en"?getAlternativePage(slug)?.competitor:getLocalComparison(locale as ComparisonLocale,slug)?.approved?getLocalComparison(locale as ComparisonLocale,slug)?.name:undefined})).filter(row=>row.name).slice(0,6);
 if(!guide&&!related.length)return null;
 return <>{guide&&<section className={styles.section} data-seo-intent-guide={path}><h2>{guide.title}</h2><p>{guide.intro}</p><div className={styles.three}>{guide.steps.map(([title,body])=><article key={title} className={styles.scope}><h3>{title}</h3><p>{body}</p></article>)}</div><nav className={styles.related} aria-label={relatedGuideLabel(path)}>{guide.links.map(([label,url])=><Link prefetch={false} href={url} key={url}>{label}</Link>)}</nav></section>}{related.length>0&&<section className={styles.section} lang={locale} dir={locale==="ar"?"rtl":"ltr"}><h2>{workflowRelatedLabel(locale)}</h2><nav className={styles.related} aria-label={workflowRelatedLabel(locale)}>{related.map(row=><Link key={row.slug} prefetch={false} href={comparisonPath(locale,row.slug)} hrefLang={locale}>{row.name} / Crelavo</Link>)}</nav></section>}</>;
}
