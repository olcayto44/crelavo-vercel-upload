import {spaceExampleIds,spaceExampleText,spaceExample} from "@/lib/space-design-examples";
import {roomExampleIds,roomExample,roomExampleText} from "@/lib/space-design-room-examples";
import {spaceGroups} from "@/lib/space-design-options";
import {resolveSpaceConfiguration,spaceStudioPreviewHref} from "@/lib/space-design-public-config";
import type {SpaceLanguage} from "@/lib/space-design-i18n";
import css from "./SpaceDesignExamples.module.css";
export function SpaceDesignExamples({lang}:{lang:SpaceLanguage}){
 const t=(key:Parameters<typeof spaceExampleText>[1])=>spaceExampleText(lang,key);
 return <section className={css.section} id="space-examples" aria-labelledby="space-examples-title">
 <h2 id="space-examples-title">{t("title")}</h2><p>{t("intro")}</p>
 <div className={css.grid}>{spaceExampleIds.map(id=>{const example=spaceExample(lang,id),group=spaceGroups.find(g=>g.id===id)!;return <article key={id} id={"space-"+id} className={css.card}>
 <h3>{example.title}</h3>
 <div className={css.pair}>
 {(["before","after"] as const).map(phase=><figure key={phase}><img src={example[phase]} alt={example.title+" — "+t(phase)} width={438} height={438} loading="lazy" decoding="async"/><figcaption>{t(phase)}</figcaption></figure>)}
 </div>
 <p>{example.description}</p><a href={spaceStudioPreviewHref(lang,resolveSpaceConfiguration({property:group.types[0]}))}>{t("try")} →</a>
 </article>})}</div>
 <div id="room-examples" className={css.roomSection}>
 <h2>{roomExampleText(lang,"title")}</h2><p>{roomExampleText(lang,"intro")}</p>
 <div className={css.grid}>{roomExampleIds.map(id=>{const example=roomExample(lang,id);return <article key={id} id={"room-example-"+id} className={css.card}>
 <h3>{example.title}</h3><div className={css.pair}>{(["before","after"] as const).map(phase=>{const caption=phase==="before"?roomExampleText(lang,"unfurnished"):t(phase);return <figure key={phase}><img src={example[phase]} alt={example.title+" — "+caption} width={438} height={438} loading="lazy" decoding="async"/><figcaption>{caption}</figcaption></figure>})}</div>
 <p>{example.description}</p><a href={spaceStudioPreviewHref(lang,resolveSpaceConfiguration({property:example.property,area:example.area}))}>{t("try")} →</a>
 </article>})}</div></div>
 <div className={css.how}><h2>{t("howTitle")}</h2><p>{t("how")}</p></div>
 </section>
}
