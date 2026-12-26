"use client";
import {useState,type FormEvent} from "react";
import {SiteBrandLogo} from "@/components/SiteBrandLogo";
import {spaceLanguages,spaceLanguageNames,type SpaceLanguage} from "@/lib/space-design-i18n";
import {spaceCreditDrafts,resolveSpaceCreditPack,spaceCreditPreviewHref,spaceContactHref} from "@/lib/space-design-credit-packs";
import {spaceCreditText} from "@/lib/space-design-credit-copy";
import {studioText} from "@/lib/space-studio-copy";
import {stagingPath} from "@/lib/staging-public";
import {SpaceCreditSteps} from "./SpaceDesignPackages";
import css from "./SpaceDesignCommerce.module.css";
function CommerceHeader({lang,path,pack}:{lang:SpaceLanguage;path:"credits"|"contact";pack?:string}){
 return <header className={css.top}><a href={stagingPath(lang)} aria-label="Crelavo"><SiteBrandLogo compact/></a><div className={css.topNav}><a className={css.back} href={stagingPath(lang)+"#space-packages"}>{spaceCreditText(lang,"back")}</a><select aria-label="Language" className={css.language} value={lang} onChange={e=>{const next=spaceLanguages.find(l=>l===e.target.value)??"en";location.href="/ai-space-design/"+path+"?"+new URLSearchParams({lang:next,...(pack?{pack}:{})})}}>{spaceLanguages.map(l=><option value={l} key={l}>{spaceLanguageNames[l]}</option>)}</select></div></header>
}
const packName=(id:string)=>"Space "+(id==="starter"?"Starter":id==="professional"?"Professional":"Business");
export function SpaceDesignCreditCheckout({lang,initialPack}:{lang:SpaceLanguage;initialPack?:string}){
 const [selected,setSelected]=useState(()=>resolveSpaceCreditPack(initialPack).id);
 const plan=resolveSpaceCreditPack(selected),number=new Intl.NumberFormat(lang);
 const c=(key:Parameters<typeof spaceCreditText>[1])=>spaceCreditText(lang,key);
 return <main className={css.page} lang={lang} dir={lang==="ar"?"rtl":"ltr"}><div className={css.shell}>
  <CommerceHeader lang={lang} path="credits" pack={selected}/>
  <section className={css.hero}><h1>{studioText(lang,"packages")}</h1><p>{c("previewNote")}</p></section>
  <div className={css.layout}><section className={css.panel}><h2>{c("wallet")}</h2><div className={css.choices}>{spaceCreditDrafts.map(p=><button key={p.id} type="button" className={css.choice} aria-pressed={selected===p.id} onClick={()=>{setSelected(p.id);history.replaceState(null,"",spaceCreditPreviewHref(lang,p.id))}}><span><strong>{packName(p.id)}</strong><small>{number.format(p.credits)} {c("creditUnit")} · {c("oneTime")}</small></span><b>${p.usd}</b></button>)}</div><SpaceCreditSteps lang={lang}/></section>
  <aside className={css.panel+" "+css.summary} aria-live="polite"><h2>{c("order")}</h2><strong>{packName(plan.id)}</strong><dl><div><dt>USD</dt><dd>${plan.usd}</dd></div><div><dt>{c("creditUnit")}</dt><dd>{number.format(plan.credits)}</dd></div><div><dt>{c("oneTime")}</dt><dd>Whop</dd></div></dl><p className={css.notice}>{c("previewNote")}</p><button type="button" disabled>{c("paymentClosed")}</button><small>{c("noCharge")}</small><a className={css.contact} href={spaceContactHref(lang)}>{studioText(lang,"contact")} →</a></aside></div>
 </div></main>
}
export function SpaceDesignContact({lang,allowSend}:{lang:SpaceLanguage;allowSend:boolean}){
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
 </form></section><aside className={css.panel}><h2>{studioText(lang,"custom")}</h2><p>{studioText(lang,"customNote")}</p><strong>{c("direct")}</strong><p>support@crelavo.com</p><a href={spaceCreditPreviewHref(lang)} className={css.back}>{studioText(lang,"packages")} →</a></aside></div>
 </div></main>
}
