import {studioText,type SpaceStudioKey} from "@/lib/space-studio-copy";
import {spaceCreditDrafts,spaceCreditPreviewHref,spaceContactHref,illustrativeImageCount} from "@/lib/space-design-credit-packs";
import {spaceCreditText} from "@/lib/space-design-credit-copy";
import type {SpaceLanguage} from "@/lib/space-design-i18n";
import css from "./SpaceDesignPackages.module.css";
const uses={starter:"starterUse",professional:"professionalUse",business:"businessUse"} as const;
export const outputFormats={single:"1 PNG / JPG",alternatives:"4 PNG / JPG",budgets:"4 PNG / JPG",views:"2–6 PNG / JPG",comparison:"1 PNG / JPG",presentation:"1 PDF",video:"1 MP4 · 5–60 s"} as const;
export function SpaceCreditSteps({lang}:{lang:SpaceLanguage}){const c=(key:Parameters<typeof spaceCreditText>[1])=>spaceCreditText(lang,key);return <section className={css.process}><h3>{c("processTitle")}</h3><ol>{(["stepAccount","stepPay","stepWallet","stepProduce","stepTopUp"] as const).map(key=><li key={key}>{c(key)}</li>)}</ol></section>}
export default function SpaceDesignPackages({lang}:{lang:SpaceLanguage}){
 const t=(key:SpaceStudioKey)=>studioText(lang,key),c=(key:Parameters<typeof spaceCreditText>[1])=>spaceCreditText(lang,key);
 return <section id="space-packages" className={css.section} aria-labelledby="space-packages-title">
  <h2 id="space-packages-title">{t("packages")}</h2><p>{c("previewNote")}</p>
  <div className={css.grid}>{spaceCreditDrafts.map(pack=><article key={pack.id} className={css.card}>
   <h3>Space {pack.id==="starter"?"Starter":pack.id==="professional"?"Professional":"Business"}</h3>
   <div className={css.amount}><strong>${pack.usd}</strong><small>{c("oneTime")}</small></div>
   <div className={css.creditAmount}>{new Intl.NumberFormat(lang).format(pack.credits)} {c("creditUnit")}</div>
   <p>{c(uses[pack.id])}</p><div className={css.example}>{c("mathExample")} <strong>{illustrativeImageCount(pack.id)} {c("imageUnit")}</strong>. <small>{c("notTariff")}</small></div>
   <a className={css.buy} href={spaceCreditPreviewHref(lang,pack.id)}>{c("browse")} →</a>
  </article>)}</div>
  <div className={css.entitlements}><h3>{c("outputTitle")}</h3><p>{c("sameAccess")} {c("outputsNote")}</p><div className={css.outputList}>{Object.entries(outputFormats).map(([key,format])=><div key={key}><strong>{t(key as SpaceStudioKey)}</strong><span>{format}</span></div>)}</div></div>
  <SpaceCreditSteps lang={lang}/>
  <div className={css.enterprise}><div><h3>{t("custom")}</h3><p>{t("customNote")}</p></div><a href={spaceContactHref(lang)}>{t("contact")}</a></div>
 </section>
}
