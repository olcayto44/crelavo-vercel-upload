import Link from "next/link";
import {seoIntentGuides} from "@/lib/seo-intent-guides";
import styles from "./CategoryDetailPage.module.css";

const relatedLabels:Record<string,string>={tr:"İlgili rehberler",zh:"相关指南",ar:"أدلة ذات صلة",de:"Verwandte Anleitungen",fr:"Guides associés",es:"Guías relacionadas",pt:"Guias relacionados",hi:"संबंधित मार्गदर्शिकाएँ"};
function relatedGuideLabel(path:string){return relatedLabels[path.split("/")[1]]??"Related guides";}
export function SeoIntentGuide({path}:{path:string}){
 const guide=seoIntentGuides[path];if(!guide)return null;
 return <section className={styles.section} data-seo-intent-guide={path}><h2>{guide.title}</h2><p>{guide.intro}</p><div className={styles.three}>{guide.steps.map(([title,body])=><article key={title} className={styles.scope}><h3>{title}</h3><p>{body}</p></article>)}</div><nav className={styles.related} aria-label={relatedGuideLabel(path)}>{guide.links.map(([label,url])=><Link prefetch={false} href={url} key={url}>{label}</Link>)}</nav></section>;
}
