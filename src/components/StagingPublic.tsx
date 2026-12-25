import {Header} from "./Header";
import {StagingDemo} from "./StagingDemo";
import {stagingCopy,stagingTags,stagingLanguages,stagingPath,type StagingLocale} from "@/lib/staging-public";
import {supportedLanguages} from "@/lib/i18n";
export function stagingMeta(lang:StagingLocale){
 const [title,description]=stagingCopy[lang],canonical=stagingLanguages[stagingTags[lang]];
 const seoTitle=lang==="en"?"AI Interior Design, Room Design & Virtual Staging | Crelavo":lang==="tr"?"Yapay Zekâ Ev ve Oda Tasarımı, Sanal Dekorasyon | Crelavo":title;
 return {title:seoTitle,description,alternates:{canonical,languages:stagingLanguages},openGraph:{title,description,url:canonical,type:"website" as const,siteName:"Crelavo",locale:stagingTags[lang].replace("-","_"),images:[{url:"https://www.crelavo.com/staging-sample.webp",alt:title}]},twitter:{card:"summary_large_image" as const,title,description,images:["https://www.crelavo.com/staging-sample.webp"]}}
}
export function StagingPublic({lang}:{lang:StagingLocale}){
 const [title,desc,before,after,open,label,help,tiers]=stagingCopy[lang];
 const canonical=stagingLanguages[stagingTags[lang]];
 const structured={"@context":"https://schema.org","@type":"WebPage","@id":canonical+"#webpage",url:canonical,name:title,description:desc,inLanguage:stagingTags[lang],isPartOf:{"@type":"WebSite",name:"Crelavo",url:"https://www.crelavo.com"},about:{"@type":"Thing",name:title,description:help},primaryImageOfPage:{"@type":"ImageObject",url:"https://www.crelavo.com/staging-sample.webp"}};
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,"\\u003c")}}/><Header languageOverride={lang}/><main lang={lang} dir={lang==="ar"?"rtl":"ltr"} style={{width:"min(94%,1000px)",margin:"40px auto 80px",lineHeight:1.55}}>
 <nav style={{display:"flex",flexWrap:"wrap",gap:14}}>{supportedLanguages.map(l=><a key={l.code} lang={l.code} href={stagingPath(l.code)} aria-current={lang===l.code?"page":undefined} style={{textDecoration:lang===l.code?"underline":"none"}}>{l.label}</a>)}</nav>
 <h1 style={{fontSize:"clamp(30px,5vw,58px)",lineHeight:1.1,marginBlock:24}}>{title}</h1><p>{desc}</p>
 <StagingDemo before={before} after={after} label={label}/>
 {lang==="en"&&<section><h2>What is AI space design?</h2><p>AI space design visualizes furnishing and layout concepts from a photograph of an existing space. It covers residential interiors, virtual staging, offices, retail stores, hospitality venues, gardens and industrial spaces. Concepts are not measured architectural or engineering plans.</p><h2>Compare four furnishing budgets</h2><p>Economy, mid-range, luxury and ultra luxury represent different furnishing concepts, not verified purchase prices. Style and budget are separate choices.</p><h2>Can I download AI designs?</h2><p>Automatic AI generation is currently in internal testing. Commercial image and video delivery is not yet available.</p><p><a href="/blog/ai-space-design-virtual-staging-guide">Read the AI space design and virtual staging guide</a>.</p></section>}
 {lang==="tr"&&<section><h2>Yapay zekâ mekân tasarımı nedir?</h2><p>Mevcut bir mekânın fotoğrafından mobilya ve yerleşim fikirleri oluşturmayı amaçlayan görsel tasarım yöntemidir. Ev, oda, ofis, mağaza, restoran, bahçe ve endüstriyel alanları kapsar. Görseller ölçülü mimari veya mühendislik projesi değildir.</p><h2>Dört dekorasyon bütçesi nasıl karşılaştırılır?</h2><p>Ekonomik, orta sınıf, lüks ve ultra lüks seçenekleri farklı görsel konseptleri ifade eder; kesin satın alma fiyatları değildir.</p><h2>Görseller indirilebilir mi?</h2><p>Otomatik AI üretimi yönetici testindedir. Ticari görsel ve video teslimatı henüz açık değildir.</p><p><a href="/blog/ai-space-design-virtual-staging-guide">İngilizce mekân tasarımı rehberini okuyun.</a></p></section>}
 <h2 style={{fontSize:"clamp(18px,3vw,26px)"}}>{tiers}</h2><p style={{maxWidth:"70ch",marginBlock:18}}>{help}</p>
 <a className="btn" href={"/dashboard/real-estate?lang="+(lang==="tr"?"tr":"en")}>{open}{lang==="tr"||lang==="en"?"":" (EN)"}</a>
 </main></>
}