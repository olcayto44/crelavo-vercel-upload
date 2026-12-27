import {groups,copy,slugs,sectorPath,sectorTags,type SectorLocale} from "@/lib/space-sector-locales";
import css from "./SpaceIndustryCards.module.css";
export function SpaceIndustryCards({locale}:{locale:SectorLocale}){
 const t=copy[locale];
 return <section className={css.section} id="space-industries"><h2>{t.title}</h2><p>{t.note}</p><div className={css.grid}>{groups.map(([image,items],i)=><article className={css.card} key={image}><img src={"/space-design/"+image+".webp"} alt="" loading="lazy" width={438} height={438}/><div><h3>{t.groups[i]}</h3><ul>{items.map(slug=><li key={slug}><a href={sectorPath(locale,slug)} hrefLang={sectorTags[locale]}>{t.sectors[slugs.indexOf(slug)]}<span aria-hidden="true"> ↗</span></a></li>)}</ul></div></article>)}</div></section>
}
export function SpaceFurnishingLevels({locale}:{locale:SectorLocale}){
 const t=copy[locale];return <section className={css.section}><h2>{t.levelTitle}</h2><div className={css.grid}>{["economy","standard","luxury","ultra"].map((id,i)=><article className={css.card} key={id}><img src={"/space-design/"+id+".webp"} alt="" loading="lazy" width={764} height={508}/><div><h3>{t.levels[i]}</h3></div></article>)}</div><p>{t.levelNote}</p></section>
}
