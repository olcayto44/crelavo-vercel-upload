"use client";
import "./plan-cards.css";

import { businessTitle, agencyName, campaignPackages } from "@/lib/b2b-package-mail";
import { type SupportedLanguage } from "@/lib/i18n";
import { packageCopy } from "@/lib/package-copy";
import { useState, useEffect } from "react";

const quoteLabel:Record<SupportedLanguage,string>={en:"Request a quote",tr:"Teklif iste",de:"Angebot anfragen",fr:"Demander un devis",es:"Solicitar presupuesto",ar:"اطلب عرض سعر",zh:"申请报价"};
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
    return "/contact?business="+encodeURIComponent(name+" · "+price)+"#contact-form";
  }
  const [cycle, setCycle] = useState<Cycle>("monthly");
  return <section id="clp" className="clp" style={{paddingBottom:32}}>
    <section className="clp-sec" id="production-packages" lang={language} dir={language==="ar"?"rtl":"ltr"} style={{scrollMarginTop:100,marginTop:18}}>
      <div className="business-plan-intro"><h1>{language==="en"?businessTitle:"Crelavo Business — "+copy.title}</h1>
      <p className="clp-sub">{copy.intro}</p></div>
      <div className="clp-toggle" role="group" aria-label={copy.title}>
        <button type="button" onClick={()=>setCycle("monthly")} aria-pressed={cycle==="monthly"}>{copy.month}</button>
        <button type="button" onClick={()=>setCycle("annual")} aria-pressed={cycle==="annual"}>{copy.year}</button>
      </div>
      <p aria-live="polite" style={{color:"var(--cyan)",margin:"12px 0 28px"}}>{cycle==="annual"?copy.discount:"\u00a0"}</p>
      <div className="clp-grid clp-3 business-plan-grid">
        {packages.map(plan=>{
          const recommended=plan.name==="Growth";
          const price=plan[cycle];
          const checkout=available[plan.name.toLowerCase()+"_"+cycle]===true?checkoutLinks[plan.name+"_"+cycle]:null;

          return <article key={plan.name} className={recommended?"clp-card is-popular":"clp-card"}>
            {recommended && <span className="clp-pop" style={{textAlign:"center"}}>{copy.recommended}</span>}
            <h3>{plan.name}</h3>
            <div style={{display:"flex",flexDirection:"column",gap:4}}><strong dir="ltr" style={{fontSize:"clamp(24px,3vw,32px)",color:"var(--cyan)"}}>{price}</strong><span className="clp-sub" style={{margin:0}}>{cycle==="monthly"?copy.month:copy.year}</span></div>
            <p className="clp-sub">{plan.values[3]} / {copy.month} · {copy.labels[3]}</p>
            <ul>{copy.labels.map((label,i)=>i===3||plan.values[i]===0?null:
              <li key={label}><span>{label}</span><bdi>{plan.values[i]}</bdi></li>)}</ul>
            <a className={recommended?"clp-cta fill":"clp-cta"} href={checkout || inquiry(plan.name,price)}>
              {checkout?copy.buy:quoteLabel[language]}
            </a>
          </article>;
        })}
        <article className="clp-card business-enterprise-card">
          <h3>{agencyName}</h3>
          <strong style={{fontSize:20,color:"var(--cyan)"}}>{copy.custom}</strong>
          <p className="clp-sub" style={{flex:1,marginTop:16}}>{copy.agency}</p>
          <a className="clp-cta" href={inquiry(agencyName,copy.custom)}>{quoteLabel[language]}</a>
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
      <p className="clp-sub" style={{marginTop:12}}><a href="/contact?business=Crelavo%20Business#contact-form" dir="ltr">business@crelavo.com</a></p>
    </section>
  </section>;
}
