"use client";
import "./plan-cards.css";

import { businessTitle, agencyName, campaignPackages } from "@/lib/b2b-package-mail";
import { supportedLanguages, languageStorageKey, type SupportedLanguage } from "@/lib/i18n";
import { packageCopy } from "@/lib/package-copy";
import { businessPath } from "@/lib/business-locales";
import { useState, useEffect } from "react";

type Cycle = "monthly" | "annual";
export function BusinessPlans({locale: language,checkoutLinks}: {locale: SupportedLanguage;checkoutLinks:Record<string,string>}) {
  const [available,setAvailable]=useState<Record<string,boolean>>({});
  useEffect(()=>{
    const c=new AbortController();
    async function verify(){
      try{
        const r=await fetch("/api/business/plans",{signal:c.signal});
        if(!r.ok)throw Error("plans");
        const result=await r.json();
        if(!c.signal.aborted)setAvailable(result??{});
      }catch{if(!c.signal.aborted)setAvailable({})}
    }
    function visible(){if(document.visibilityState==="visible")void verify()}
    void verify();
    window.addEventListener("online",visible);
    document.addEventListener("visibilitychange",visible);
    return ()=>{c.abort();window.removeEventListener("online",visible);document.removeEventListener("visibilitychange",visible)}
  },[]);
  const copy = packageCopy[language];
  const packages = campaignPackages(language);
  function inquiry(name:string, price:string) {
    const subject = "Crelavo Business — "+name+" · "+price;
    return "mailto:business@crelavo.com?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(subject+"\r\n"+copy.request);
  }
  const [cycle, setCycle] = useState<Cycle>("monthly");
  return <section id="clp" className="clp" style={{paddingBottom:32}}>
    <section className="clp-sec" id="production-packages" lang={language} dir={language==="ar"?"rtl":"ltr"} style={{scrollMarginTop:100,marginTop:18}}>
      <select aria-label="Language" value={language} style={{background:"#111c32",color:"white",padding:"8px 14px",border:"1px solid #475569",borderRadius:12,marginBottom:16}}
        onChange={event=>{
          const code=event.currentTarget.value;
          try { localStorage.setItem(languageStorageKey,code); } catch {}
          window.location.assign(businessPath(code as SupportedLanguage));
        }}>
        {supportedLanguages.map(({code,label})=><option key={code} lang={code} value={code}>{label}</option>)}
      </select>
      <h1 style={{fontSize:"clamp(25px,4vw,42px)",lineHeight:1.15}}>{businessTitle}</h1>
      <p className="clp-sub">{copy.intro}</p>
      <div className="clp-toggle" role="group" aria-label={copy.title}>
        <button type="button" onClick={()=>setCycle("monthly")} aria-pressed={cycle==="monthly"}>{copy.month}</button>
        <button type="button" onClick={()=>setCycle("annual")} aria-pressed={cycle==="annual"}>{copy.year}</button>
      </div>
      <p style={{color:"var(--cyan)",margin:"12px 0 28px"}}>{copy.discount}</p>
      <div className="clp-grid clp-4">
        {packages.map(plan=>{
          const recommended=plan.name==="Growth";
          const price=plan[cycle];
          const checkout=available[plan.name.toLowerCase()+"_"+cycle]===true?checkoutLinks[plan.name+"_"+cycle]:null;

          return <article key={plan.name} className={recommended?"clp-card is-popular":"clp-card"}>
            {recommended && <span className="clp-pop" style={{whiteSpace:"nowrap"}}>{copy.recommended}</span>}
            <h3>{plan.name}</h3>
            <strong dir="ltr" style={{fontSize:21,color:"var(--cyan)"}}>{price}</strong>
            <p className="clp-sub">{plan.values[3]} / {copy.month} · {copy.labels[3]}</p>
            <ul>{copy.labels.map((label,i)=>i===3||plan.values[i]===0?null:
              <li key={label}>{label} <bdi>{plan.values[i]}</bdi></li>)}</ul>
            <a className={recommended?"clp-cta fill":"clp-cta"} href={checkout || inquiry(plan.name,price)}>
              {checkout?copy.buy:copy.contact}
            </a>
          </article>;
        })}
        <article className="clp-card">
          <h3>{agencyName}</h3>
          <strong style={{fontSize:20,color:"var(--cyan)"}}>{copy.custom}</strong>
          <p className="clp-sub" style={{flex:1,marginTop:16}}>{copy.agency}</p>
          <a className="clp-cta" href={inquiry(agencyName,copy.custom)}>{copy.contact}</a>
        </article>
      </div>
      <details style={{marginTop:20}}>
        <summary style={{cursor:"pointer",color:"var(--cyan)"}}>{copy.compare}</summary>
        <div role="region" tabIndex={0} aria-label={copy.compare} style={{overflowX:"auto"}}>
          <table style={{width:"100%",textAlign:"start",minWidth:570}}>
            <thead><tr><th scope="col">{copy.title}</th>{packages.map(p=><th scope="col" key={p.name}>{p.name}</th>)}</tr></thead>
            <tbody>{[copy.month,copy.year,...copy.labels].map((label,i)=>
              <tr key={label}><th scope="row" style={{padding:8,textAlign:"start"}}>{label}</th>
                {packages.map(p=><td key={p.name} style={{textAlign:"center"}}><bdi>{[p.monthly,p.annual,...p.values][i]}</bdi></td>)}
              </tr>)}</tbody>
          </table>
        </div>
      </details>
      <p className="clp-sub"><a href="mailto:business@crelavo.com" dir="ltr">business@crelavo.com</a></p>
    </section>
  </section>;
}
