import Link from "next/link";
import {businessServiceCopy,businessServiceSchema} from "@/lib/business-service-content";
import type {BusinessLocale} from "@/lib/business-locales";
export function BusinessServiceOverview({locale="en"}:{locale?:BusinessLocale}){
 const t=businessServiceCopy[locale];
 const schema=JSON.stringify(businessServiceSchema(locale)).replace(/</g,"\\u003c");
 return <section id="business-service-overview" style={{marginBlock:48,scrollMarginTop:90}}>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:schema}}/>
 <h2>{t.title}</h2><p>{t.intro}</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:20}}>
 {t.items.map(([id,title,description])=><article className="card" id={id} key={id}><h3>{title}</h3><p>{description}</p></article>)}
 </div><div className="button-nav" style={{marginTop:16}}><Link className="btn" href="/contact?business=1">{t.cta}</Link></div>
 </section>;
}
