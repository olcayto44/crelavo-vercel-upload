import Link from "next/link";
import type {BusinessPhoto} from "@/lib/business-sales-config";
import type {BusinessLocale} from "@/lib/business-locales";
const copy={
 en:["Product photography and creative transformations","Explore Crelavo's selected product images and paired before/after examples.","Before","After","Request product photography"],
 tr:["Ürün fotoğrafları ve kreatif dönüşümler","Crelavo'nun seçtiği ürün görsellerini ve önce/sonra örneklerini inceleyin.","Önce","Sonra","Ürün fotoğrafı teklifi iste"],
 de:["Produktfotografie und kreative Veränderungen","Entdecken Sie ausgewählte Produktbilder und Vorher-Nachher-Beispiele von Crelavo.","Vorher","Nachher","Produktfotografie anfragen"],
 fr:["Photographie de produits et transformations créatives","Découvrez les images de produits et les exemples avant/après sélectionnés par Crelavo.","Avant","Après","Demander un devis photo"],
 zh:["产品摄影与创意改造","查看 Crelavo 精选产品图片及前后对比案例。","之前","之后","申请产品摄影报价"]
} as const;
export function BusinessPhotoPortfolio({photos,locale="en"}:{photos:BusinessPhoto[];locale?:BusinessLocale}){
 if(!photos.length)return null;
 const t=copy[locale];
 return <section id="product-photography" style={{marginBlock:56,scrollMarginTop:90}}><h2>{t[0]}</h2><p>{t[1]}</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,320px),1fr))",gap:24}}>{photos.map((p,i)=><article key={p.image+":"+i} style={{minWidth:0}}><div style={{display:"grid",gridTemplateColumns:p.before?"repeat(2,minmax(0,1fr))":"minmax(0,1fr)",gap:8}}>{p.before&&<figure style={{margin:0,minWidth:0}}><img src={p.before} alt={p.title+" — "+t[2]} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{width:"100%",aspectRatio:"1",objectFit:"contain",background:"var(--cr-surface)"}}/><figcaption>{t[2]}</figcaption></figure>}<figure style={{margin:0,minWidth:0}}><img src={p.image} alt={p.title+(p.before?" — "+t[3]:"")} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{width:"100%",aspectRatio:"1",objectFit:"contain",background:"var(--cr-surface)"}}/><figcaption>{p.before?t[3]:p.sector}</figcaption></figure></div><h3 style={{overflowWrap:"anywhere"}}>{p.title}</h3><p>{p.sector}</p></article>)}</div><Link className="btn secondary" href="/contact?business=1">{t[4]}</Link></section>
}
