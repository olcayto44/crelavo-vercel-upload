import {creativePackages,creativeBudget} from "@/lib/ecommerce-creative-packages";
import {businessPath} from "@/lib/business-locales";
import Link from "next/link";
import {businessServiceCopy,businessServiceSchema} from "@/lib/business-service-content";
import {businessCopy,type BusinessLocale} from "@/lib/business-locales";
export function BusinessServiceOverview({locale="en"}:{locale?:BusinessLocale}){
 const t=businessServiceCopy[locale];
 const faq=businessCopy[locale];
 const url="https://www.crelavo.com"+businessPath(locale);
 const details=JSON.stringify({"@context":"https://schema.org","@graph":[
 {"@type":"FAQPage","@id":url+"#faq",inLanguage:locale,mainEntity:faq.questions.map(([name,text])=>({"@type":"Question",name,acceptedAnswer:{"@type":"Answer",text}}))},
 {"@type":"OfferCatalog","@id":url+"#packages",name:t.title,itemListElement:creativePackages.flatMap(p=>(["monthly","annual"] as const).map(cycle=>({"@type":"Offer",url,name:p.name+" · "+cycle,itemOffered:{"@type":"Service",name:"Crelavo Business "+p.name},priceSpecification:{"@type":"UnitPriceSpecification",priceCurrency:"USD",price:creativeBudget(p,cycle).totalUSD,billingDuration:cycle==="monthly"?"P1M":"P1Y"}})))}
 ]}).replace(/</g,"\\u003c");
 const schema=JSON.stringify(businessServiceSchema(locale)).replace(/</g,"\\u003c");
 return <section id="business-service-overview" style={{margin:"0 auto 48px",maxWidth:1140,scrollMarginTop:90}}>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:details}}/>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:schema}}/>
 <h2>{t.title}</h2><p style={{marginBlock:20}}>{t.intro}</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:20}}>
 {t.items.map(([id,title,description])=><article className="card" id={id} key={id}><h3>{title}</h3><p>{description}</p></article>)}
 </div>
 <h2 style={{marginBlock:24}}>{faq.faq}</h2>
 {faq.questions.map(([question,answer])=><details key={question} style={{paddingBlock:14,borderBottom:"1px solid #334155"}}>
   <summary style={{cursor:"pointer",fontWeight:600}}>{question}</summary>
   <p style={{marginTop:10}}>{answer}</p>
 </details>)}
 <div className="button-nav" style={{marginTop:16}}><Link className="btn" href={locale==="ar"||locale==="es"?"#production-packages":"mailto:business@crelavo.com?subject=Crelavo%20Business"}>{t.cta}</Link></div>
 </section>;
}
