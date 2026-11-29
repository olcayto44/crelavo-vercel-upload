import Link from "next/link";
import {categoryHeroArt} from "@/lib/category-detail-content";
import {featuredVideoMirror} from "@/lib/featured-video-mirror.generated";
import {getConfiguredShowcaseVideos} from "@/lib/showcase-video-config";
import type {ModelLocale} from "@/lib/ai-models";
import styles from "./ModelStudio.module.css";
export async function ModelSamplePanel({category,locale}:{category:string;locale:ModelLocale}){
 const tr=locale==="tr",title=tr?"Üretim ilhamı ve örnekleri":"Production inspiration and examples",notice=tr?"Crelavo genel portföyü; seçili modelin gerçek çıktısı olarak doğrulanmamıştır.":"General Crelavo portfolio, not verified output of the selected model.";
 const list=category==="video"||category==="avatar"?(await getConfiguredShowcaseVideos()).filter(v=>v.publishStatus==="published").filter(v=>category==="video"?["product-link-to-video-showcase","ugc-style-ad-showcase","crelavo-wow-reel"].includes(v.id):["crelavo-product-story","turkish-avatar-hook"].includes(v.id)).slice(0,3):[];
 const art=categoryHeroArt[category];
 return <section className={styles.section}><h2>{title}</h2><p>{notice}</p><div className={styles.tiles}>{list.map(v=>{const mirror=featuredVideoMirror[v.id];const url=mirror?.source===v.videoUrl?mirror.local:v.videoUrl;return <article key={v.id}><video controls preload="none" playsInline poster={v.imageUrl} src={url} style={{width:"100%",height:180,objectFit:"contain",background:"#0b0c12",borderRadius:10}}/><h3>{v.title}</h3><Link className="cr-action" href={"/showcase/videos/"+v.id}>{tr?"Örneği incele":"View example"} →</Link></article>})}{!list.length&&art&&<article><img src={art.src} alt={art.alt} loading="lazy" style={{width:"100%",maxHeight:220,objectFit:"contain",borderRadius:10}}/><p>{tr?"Temsili kategori görseli — model çıktısı değil.":"Illustrative category artwork — not a model output."}</p></article>}</div></section>
}
