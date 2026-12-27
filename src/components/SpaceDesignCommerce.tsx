"use client";
import {useState,type FormEvent} from "react";
import {SiteBrandLogo} from "@/components/SiteBrandLogo";
import {spaceCommerceLocales,spaceCommerceLocaleName,spaceCommerceLanding,type SpaceCommerceLocale} from "@/lib/space-commerce-locales";
import {spaceCreditDrafts,resolveSpaceCreditPack,spaceCreditPreviewHref,spaceContactHref,spaceMoney,spaceSubscriptionQuote,resolveSpaceBillingPeriod,type SpaceBillingPeriod} from "@/lib/space-design-credit-packs";
import {spaceCreditText,commerceStudioText} from "@/lib/space-design-credit-copy";
import {SpaceCreditSteps,SpaceBillingSwitch} from "./SpaceDesignPackages";
import css from "./SpaceDesignCommerce.module.css";
function CommerceHeader({lang,path,pack,billing}:{lang:SpaceCommerceLocale;path:"credits"|"contact";pack?:string;billing?:SpaceBillingPeriod}){
 return <header className={css.top}><a href={spaceCommerceLanding(lang)} aria-label="Crelavo"><SiteBrandLogo compact/></a><div className={css.topNav}><a className={css.back} href={spaceCommerceLanding(lang)+"#space-packages"}>{spaceCreditText(lang,"back")}</a><select aria-label={spaceCreditText(lang,"language")} className={css.language} value={lang} onChange={e=>{const next=spaceCommerceLocales.find(l=>l===e.target.value)??"en";location.href="/ai-space-design/"+path+"?"+new URLSearchParams({lang:next,...(pack?{pack}:{}),...(billing?{billing}:{})})}}>{spaceCommerceLocales.map(l=><option value={l} key={l}>{spaceCommerceLocaleName(l)}</option>)}</select></div></header>
}
const packName=(id:string)=>"Space "+(id==="starter"?"Starter":id==="professional"?"Professional":"Business");
export function SpaceDesignCreditCheckout({lang,initialPack,initialBilling}:{lang:SpaceCommerceLocale;initialPack?:string;initialBilling?:string}){
 const [selected,setSelected]=useState(()=>resolveSpaceCreditPack(initialPack).id);
 const [billing,setBilling]=useState(()=>resolveSpaceBillingPeriod(initialBilling));
 const plan=spaceSubscriptionQuote(selected,billing),number=new Intl.NumberFormat(lang),money=(cents:number)=>spaceMoney(lang,cents);
 const c=(key:Parameters<typeof spaceCreditText>[1])=>spaceCreditText(lang,key),annual=billing==="annual";
 return <main className={css.page} lang={lang} dir={lang==="ar"?"rtl":"ltr"}><div className={css.shell}>
  <CommerceHeader lang={lang} path="credits" pack={selected} billing={billing}/>
  <section className={css.hero}><h1>{commerceStudioText(lang,"packages")}</h1><p>{c("previewNote")}</p></section>
  <div className={css.layout}><section className={css.panel}><h2>{c("wallet")}</h2>
  <SpaceBillingSwitch lang={lang} billing={billing} onChange={next=>{setBilling(next);history.replaceState(null,"",spaceCreditPreviewHref(lang,selected,next))}}/>
  <p>{c(annual?"billedAnnual":"billedMonthly")}</p>
  <div className={css.choices}>{spaceCreditDrafts.map(p=>{const quote=spaceSubscriptionQuote(p.id,billing);return <button key={p.id} type="button" className={css.choice} aria-pressed={selected===p.id} onClick={()=>{setSelected(p.id);history.replaceState(null,"",spaceCreditPreviewHref(lang,p.id,billing))}}><span><strong>{packName(p.id)}</strong><small>{number.format(p.credits)} · {c("monthlyCredits")}</small>{annual&&<small>{number.format(quote.termCredits)} · {c("termCredits")}</small>}</span><span className={css.choicePrice}><b dir="ltr">{money(quote.totalCents)}</b><small>{c(annual?"perYear":"perMonth")}</small></span></button>})}</div><SpaceCreditSteps lang={lang}/></section>
  <aside className={css.panel+" "+css.summary} aria-live="polite"><h2>{c("order")}</h2><strong>{packName(plan.id)} · {c(billing)}</strong>
  <dl><div><dt>{c("totalDue")}</dt><dd dir="ltr">{money(plan.totalCents)}</dd></div>{annual&&<><div><dt>{c("regularAnnual")}</dt><dd dir="ltr"><s>{money(plan.regularCents)}</s></dd></div><div><dt>{c("saving")}</dt><dd className={css.discount} dir="ltr">{money(plan.savingsCents)} (25%)</dd></div><div><dt>{c("effective")}</dt><dd dir="ltr">{money(plan.monthlyEquivalentCents)}</dd></div></>}
  <div><dt>{c("monthlyCredits")}</dt><dd>{number.format(plan.monthlyCredits)}</dd></div>{annual&&<div><dt>{c("termCredits")}</dt><dd>{number.format(plan.termCredits)}</dd></div>}
  <div><dt>{c("renewal")}</dt><dd>{c(annual?"annualManual":"autoRenew")}</dd></div></dl>{annual&&<small>{c("annualGrant")}</small>}<small>{c("creditTerms")}</small><p className={css.notice}>{c("previewNote")}</p><button type="button" disabled>{c("paymentClosed")}</button><small>{c("noCharge")}</small><a className={css.contact} href={spaceContactHref(lang)}>{commerceStudioText(lang,"contact")} →</a></aside></div>
 </div></main>
}
export function SpaceDesignContact({lang,allowSend}:{lang:SpaceCommerceLocale;allowSend:boolean}){
 const [pending,setPending]=useState(false),[notice,setNotice]=useState("");
 const c=(key:Parameters<typeof spaceCreditText>[1])=>spaceCreditText(lang,key);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!allowSend||pending)return;const form=event.currentTarget,data=new FormData(form);setPending(true);setNotice("");
  try{
   const response=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fullName:String(data.get("name")??"").trim(),email:String(data.get("email")??"").trim(),company:String(data.get("company")??"").trim(),requesterType:"Company / enterprise",topic:"Space Design enterprise / credit package",message:String(data.get("message")??"").trim(),verification:String(data.get("verification")??"").trim(),website:String(data.get("website")??"")})});
   if(!response.ok)throw Error("contact_unconfirmed");form.reset();setNotice(c("sent"));
  }catch{setNotice(c("sendError"))}finally{setPending(false)}
 }
 return <main lang={lang} dir={lang==="ar"?"rtl":"ltr"} className={css.page}><div className={css.shell}><CommerceHeader lang={lang} path="contact"/>
 <section className={css.hero}><h1>{c("contactTitle")}</h1><p>{allowSend?c("contactInfo"):c("previewContact")}</p></section>
 <div className={css.layout}><section className={css.panel}><form className={css.form} onSubmit={submit}>
   <label>{c("name")}<input name="name" required maxLength={120} autoComplete="name"/></label>
   <label>{c("email")}<input name="email" required type="email" maxLength={180} autoComplete="email"/></label>
   <label>{c("company")}<input name="company" maxLength={160} autoComplete="organization"/></label>
   <label>{c("volume")}<textarea name="message" required minLength={20} maxLength={4000} rows={6}/></label>
   <label>{c("security")}<input name="verification" required maxLength={40} autoComplete="off" placeholder="CRELAVO"/></label>
   <input aria-hidden="true" className={css.hide} name="website" autoComplete="off" tabIndex={-1}/>
   <button type="submit" disabled={!allowSend||pending}>{pending?"…":c("send")}</button>{notice&&<p role="status">{notice}</p>}
 </form></section><aside className={css.panel}><h2>{commerceStudioText(lang,"custom")}</h2><p>{commerceStudioText(lang,"customNote")}</p><strong>{c("direct")}</strong><p>support@crelavo.com</p><a href={spaceCreditPreviewHref(lang)} className={css.back}>{commerceStudioText(lang,"packages")} →</a></aside></div>
 </div></main>
}
