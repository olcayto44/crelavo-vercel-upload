import {studioText,type SpaceStudioKey} from "@/lib/space-studio-copy";
import {spacePackages} from "@/lib/space-design-product";
import type {SpaceLanguage} from "@/lib/space-design-i18n";
import css from "./SpaceDesignPackages.module.css";
const features:Record<string,readonly SpaceStudioKey[]>={starter:["single","alternatives","budgets","comparison"],professional:["single","budgets","views","video","presentation"],business:["views","video","presentation","capacity"]};
export default function SpaceDesignPackages({lang}:{lang:SpaceLanguage}){
 const t=(key:SpaceStudioKey)=>studioText(lang,key);
 return <section id="space-packages" className={css.section} aria-labelledby="space-packages-title">
  <h2 id="space-packages-title">{t("packages")}</h2><p>{t("packsNote")}</p>
  <div className={css.grid}>{spacePackages.map(pack=><article key={pack.id} className={css.card}><h3>Space {pack.id==="starter"?"Starter":pack.id==="professional"?"Professional":"Business"}</h3><p>{t(pack.id)}</p><ul>{features[pack.id].map(key=><li key={key}>{t(key)}</li>)}</ul><div className={css.pending}>{t("credits")}: {t("pending")}</div></article>)}</div>
  <div className={css.enterprise}><div><h3>{t("custom")}</h3><p>{t("customNote")}</p></div><a href="mailto:support@crelavo.com?subject=Space%20Design%20Enterprise">{t("contact")}</a></div>
 </section>
}
