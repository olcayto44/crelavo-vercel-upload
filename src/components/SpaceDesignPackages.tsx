"use client";
import {useState} from "react";
import {spaceCreditDrafts,spaceCreditPreviewHref,spaceContactHref,illustrativeImageCount,spaceMoney,spaceSubscriptionQuote,spaceBillingPeriods,type SpaceBillingPeriod} from "@/lib/space-design-credit-packs";
import {spaceCreditText,commerceStudioText} from "@/lib/space-design-credit-copy";
import type {SpaceCommerceLocale} from "@/lib/space-commerce-locales";
import css from "./SpaceDesignPackages.module.css";
const uses={starter:"starterUse",professional:"professionalUse",business:"businessUse"} as const;
export const outputFormats={single:"1 PNG / JPG",alternatives:"4 PNG / JPG",budgets:"4 PNG / JPG",views:"2–6 PNG / JPG",comparison:"1 PNG / JPG",presentation:"1 PDF",video:"1 MP4 · 5–60 s"} as const;
export function SpaceBillingSwitch({lang,billing,onChange}:{lang:SpaceCommerceLocale;billing:SpaceBillingPeriod;onChange:(billing:SpaceBillingPeriod)=>void}){
 const c=(key:Parameters<typeof spaceCreditText>[1])=>spaceCreditText(lang,key);
 return <div className={css.billing} role="group" aria-label={c("billing")}>{spaceBillingPeriods.map(period=><button key={period} type="button" aria-pressed={billing===period} onClick={()=>onChange(period)}>{c(period)}{period==="annual"&&<span>{c("discount")}</span>}</button>)}</div>
}
export function SpaceCreditSteps({lang}:{lang:SpaceCommerceLocale}){const c=(key:Parameters<typeof spaceCreditText>[1])=>spaceCreditText(lang,key);return <section className={css.process}><h3>{c("processTitle")}</h3><ol>{(["stepAccount","stepPay","stepWallet","stepProduce","stepTopUp"] as const).map(key=><li key={key}>{c(key)}</li>)}</ol></section>}
export default function SpaceDesignPackages({lang}:{lang:SpaceCommerceLocale}){
 const [billing,setBilling]=useState<SpaceBillingPeriod>("monthly");
 const t=(key:Parameters<typeof commerceStudioText>[1])=>commerceStudioText(lang,key),c=(key:Parameters<typeof spaceCreditText>[1])=>spaceCreditText(lang,key),num=new Intl.NumberFormat(lang),money=(cents:number)=>spaceMoney(lang,cents);
 return <section id="space-packages" className={css.section} aria-labelledby="space-packages-title">
  <h2 id="space-packages-title">{t("packages")}</h2><p>{c("previewNote")}</p>
  <SpaceBillingSwitch lang={lang} billing={billing} onChange={setBilling}/><p className={css.billingNote}>{c(billing==="annual"?"billedAnnual":"billedMonthly")}</p>
  <div className={css.grid} aria-live="polite">{spaceCreditDrafts.map(pack=>{const quote=spaceSubscriptionQuote(pack.id,billing);return <article key={pack.id} className={css.card}>
   <h3>Space {pack.id==="starter"?"Starter":pack.id==="professional"?"Professional":"Business"}</h3>
   {billing==="annual"&&<div className={css.savings}><s>{money(quote.regularCents)}</s><span>{c("saving")}: {money(quote.savingsCents)}</span></div>}
   <div className={css.amount}><strong dir="ltr">{money(quote.totalCents)}</strong><small>{c(billing==="annual"?"perYear":"perMonth")} · USD</small></div>
   {billing==="annual"&&<div className={css.effective}>{c("effective")}: <b dir="ltr">{money(quote.monthlyEquivalentCents)}</b></div>}
   <div className={css.creditAmount}>{num.format(quote.monthlyCredits)} <small>{c("monthlyCredits")}</small></div>
   {billing==="annual"&&<div className={css.annualGrant}><strong>{num.format(quote.termCredits)} {c("creditUnit")}</strong><small>{c("termCredits")}</small></div>}
   <p>{c(uses[pack.id])}</p><div className={css.example}>{c("mathExample")} <strong>{illustrativeImageCount(pack.id)} {c("imageUnit")}</strong>. <small>{c("notTariff")}</small></div>
   <a className={css.buy} href={spaceCreditPreviewHref(lang,pack.id,billing)}>{c("browse")} →</a>
  </article>})}</div>
  {billing==="annual"&&<p className={css.terms}>{c("annualGrant")}</p>}<p className={css.terms}>{c("creditTerms")}</p>
  <div className={css.entitlements}><h3>{c("outputTitle")}</h3><p>{c("sameAccess")} {c("outputsNote")}</p><div className={css.outputList}>{Object.entries(outputFormats).map(([key,format])=><div key={key}><strong>{t(key as keyof typeof outputFormats)}</strong><span>{format}</span></div>)}</div></div>
  <SpaceCreditSteps lang={lang}/>
  <div className={css.enterprise}><div><h3>{t("custom")}</h3><p>{t("customNote")}</p></div><a href={spaceContactHref(lang)}>{t("contact")}</a></div>
 </section>
}
