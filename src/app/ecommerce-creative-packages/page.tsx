import Link from "next/link";
import { BusinessVideoGallery } from "@/components/BusinessVideoGallery";
import { featuredVideoMirror } from "@/lib/featured-video-mirror.generated";
import { Header } from "@/components/Header";
import { InnerMobileNav } from "@/components/InnerMobileNav";
import { getConfiguredSiteContentConfig } from "@/lib/site-content-loader";
import { getConfiguredShowcaseVideos } from "@/lib/showcase-video-config";
import { publicBusinessConfig,businessBudget } from "@/lib/business-sales-config";

export async function generateMetadata(){const config=await publicBusinessConfig();return {
 title:config.seoTitle,
 description:config.seoDescription,
 alternates:{canonical:"/ecommerce-creative-packages"},
 openGraph:{title:"Crelavo AI Marketing Studio",description:"Compare creative packages for your brand, products and social channels.",type:"website",url:"/ecommerce-creative-packages"},
 robots:{index:false,follow:true}
};}
const audiences=[
 ["E-commerce & marketplaces","Product photography, listing content and promotional videos for Trendyol, Amazon, Shopify and WooCommerce sellers."],
 ["Websites & brands","Hero banners, brand storytelling, product landing page visuals and search-oriented copy."],
 ["Social media creators","Vertical short videos, content calendars, captions and consistent digital brand characters."],
 ["Agencies & enterprise","Multi-brand briefs, coordinated campaign assets, team review and custom production proposals."]
];
const features=[
 ["Brand identity","Plan consistent colors, logos, tone of voice and product reference use."],
 ["Product-to-campaign","Request coordinated advertising concepts from your product or website URL."],
 ["Virtual brand ambassador","Discuss a recurring digital character and voice with appropriate usage permissions."],
 ["Creative planning","Request seasonal campaigns, content calendars, advertising copy and localized variants."],
 ["Quality review","Confirm product accuracy, brand consistency, formats and revision scope before delivery."],
 ["Performance-led concepts","Discuss new creative variations based on authorized campaign data; no guaranteed performance."]
];
const faq=[
 ["Is this an automatic subscription?","No. These are indicative monthly or annual proposals. No payment or automatic renewal is activated by submitting an inquiry."],
 ["What does the annual price include?","The displayed annual discount is applied to twelve monthly payments. Creative quantities remain monthly, not a single annual allocation."],
 ["What video formats can I request?","Target 1080p in 9:16, 16:9 or 1:1. Confirm the chosen format, length, audio, subtitles and delivery specification in your proposal."],
 ["Are publishing and store integrations included?","Direct publishing, platform connections and automated brand analysis require separate availability confirmation. A quote does not activate these integrations."],
 ["Can I use the content commercially?","Commercial usage terms, source material permissions and any model-specific restrictions are confirmed in writing before production."],
 ["What about revisions and unused monthly capacity?","The proposed revision rounds appear in the comparison below. Delivery dates, revision scope, rollover, cancellation, taxes and refunds must be agreed before any payment."]
];
export default async function Page({searchParams}:{searchParams:Promise<{billing?:string|string[]}>}){
 const billing=(await searchParams).billing==="annual"?"annual":"monthly";
 const [site,videos,config]=await Promise.all([getConfiguredSiteContentConfig(),getConfiguredShowcaseVideos(),publicBusinessConfig()]);
 const packs=config.packages;
 const examples=videos.filter(v=>v.publishStatus==="published"&&v.videoUrl&&(config.galleryIds.length?config.galleryIds.includes(v.id):/ad\b|advertis|product|commercial|ugc|ecommerce|fashion|beauty|skincare|perfume|unboxing|earbuds|headphone|soda|ramen|lifestyle|presenter|brand film|gift box|luxury|avatar/i.test(v.title+" "+v.kicker))).sort((a,b)=>config.galleryIds.length?config.galleryIds.indexOf(a.id)-config.galleryIds.indexOf(b.id):Number(Boolean(b.heroEnabled))-Number(Boolean(a.heroEnabled))||(a.heroEnabled&&b.heroEnabled?(a.heroOrder??a.order)-(b.heroOrder??b.order):a.order-b.order)).map(v=>{
 const tag=v.title+" "+v.kicker;
 const category=/ugc|creator|presenter|avatar|try-on/i.test(tag)?"UGC & presenters":/cgi|3d|cinematic|film/i.test(tag)?"Cinematic & CGI":/unboxing|reveal/i.test(tag)?"Unboxing":"Product ads";
 const sector=/skincare|beauty|serum|perfume|lip balm|face mist|cosmetic/i.test(tag)?"Beauty & cosmetics":/fashion|bag|dress|wear|sweater/i.test(tag)?"Fashion & accessories":/earbuds|headphone|tech|electronic/i.test(tag)?"Electronics":/food|ramen|soda|drink|fruit/i.test(tag)?"Food & drink":/dog|pet/i.test(tag)?"Pets":"Other brands";
 const mirror=featuredVideoMirror[v.id];
 return {id:v.id,title:v.title,description:v.description,kicker:v.kicker,videoUrl:mirror?.source===v.videoUrl?mirror.local:v.videoUrl,imageUrl:v.imageUrl,orientation:v.orientation,category,sector};
 });
 const hero=config.heroId?videos.find(v=>v.id===config.heroId&&v.videoUrl&&v.publishStatus==="published"):videos.find(v=>v.id==="crelavo-coastal-bag-escape"&&v.publishStatus==="published"&&v.videoUrl);
 const heroMirror=hero?featuredVideoMirror[hero.id]:undefined;
 return <><Header navLinks={site.navLinks}/><InnerMobileNav/><main className="cr-public-page" style={{width:"min(1480px,100%)",margin:"0 auto",padding:"clamp(20px,4vw,60px) clamp(16px,4vw,64px)"}}>
 <section style={{textAlign:"center",padding:"clamp(28px,5vw,64px) 0"}}>
 <span className="badge">Crelavo AI Marketing Studio</span><h1 style={{fontSize:"clamp(32px,5vw,68px)",lineHeight:1.08}}>{config.headline}</h1><p style={{maxWidth:720,margin:"16px auto"}}>{config.description}</p>
 {hero&&<div style={{maxWidth:hero.orientation==="portrait"?420:1080,margin:"24px auto",background:"#080b12",borderRadius:20,overflow:"hidden",display:"flex",justifyContent:"center"}}><video controls playsInline preload="metadata" poster={hero.imageUrl} src={heroMirror?.source===hero.videoUrl?heroMirror.local:hero.videoUrl} aria-label={hero.title} style={{display:"block",width:hero.orientation==="portrait"?"auto":"100%",maxWidth:"100%",maxHeight:"min(78vh,740px)",aspectRatio:hero.orientation==="portrait"?"9/16":"16/9",objectFit:"contain"}}/></div>}
 <form action="/contact" method="get" style={{display:"flex",flexWrap:"wrap",gap:12,maxWidth:660,margin:"24px auto",alignItems:"end",textAlign:"left"}}><div style={{flex:"1 1 240px",minWidth:0}}><label htmlFor="creative-brand-url" style={{display:"block",marginBottom:6}}>Website or product URL</label><input id="creative-brand-url" name="brandUrl" type="url" required maxLength={500} placeholder="https://your-brand.com" style={{width:"100%",padding:12,boxSizing:"border-box"}}/></div><button className="btn" type="submit">Request free brand consultation</button></form><p style={{fontSize:13}}>Send your link for review. This is a consultation request, not an automated website scan.</p><div className="button-nav" style={{justifyContent:"center",marginTop:24}}><Link className="btn" href="/contact">Discuss your campaign</Link><a className="btn secondary" href="#creative-pricing">Compare packages</a></div><p>No payment required to request a quote.</p>
 </section>
 <BusinessVideoGallery examples={examples}/>
 <section id="business-solutions" style={{marginTop:48,scrollMarginTop:90}}><h2>Creative solutions for your business</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,250px),1fr))",gap:24}}>{audiences.map(([title,body],i)=><article key={title} id={["marketplaces","websites","creators","agencies"][i]} style={{borderTop:"1px solid var(--cr-line)",paddingTop:16,scrollMarginTop:90}}><h3>{title}</h3><p>{body}</p><Link href="/contact">Discuss your creative brief →</Link></article>)}</div><div style={{display:"flex",flexWrap:"wrap",gap:12,marginTop:18}}><Link className="btn secondary" href="/tools/amazon-product-video-tool-ai">Amazon product videos</Link><Link className="btn secondary" href="/blog/how-to-generate-shopify-product-videos-with-ai">Shopify video guide</Link><Link className="btn secondary" href="/tools/ai-video-generator-for-ecommerce">Marketplace video tools</Link></div></section>
 {config.photos.length>0&&<section id="product-photography" style={{marginBlock:56}}><h2>Product photography and creative transformations</h2><p>Explore product visuals and paired before / after examples selected by Crelavo.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,300px),1fr))",gap:24}}>{config.photos.map((p,i)=><article key={i}><div style={{display:"grid",gridTemplateColumns:p.before?"1fr 1fr":"1fr",gap:8}}>{p.before&&<figure style={{margin:0}}><img src={p.before} alt={p.title+" — before"} loading="lazy" style={{width:"100%",aspectRatio:"1",objectFit:"contain",background:"var(--cr-surface)"}}/><figcaption>Before</figcaption></figure>}<figure style={{margin:0}}><img src={p.image} alt={p.title+(p.before?" — after":"")} loading="lazy" style={{width:"100%",aspectRatio:"1",objectFit:"contain",background:"var(--cr-surface)"}}/><figcaption>{p.before?"After":p.sector}</figcaption></figure></div><h3>{p.title}</h3><p>{p.sector}</p></article>)}</div></section>}
 <section id="brand-identity" style={{marginTop:48,scrollMarginTop:90}}><h2>More than individual images and videos</h2><p>Discuss these options in your brief. Availability and included scope are confirmed individually.</p><div className="grid">{features.map(([title,body])=><article className="card" key={title}><h3>{title}</h3><p>{body}</p></article>)}</div></section>

 <section id="creative-pricing" style={{marginTop:48,scrollMarginTop:90}}><h2>Monthly creative packages</h2><p>Indicative USD pricing. Monthly content quantities apply to both billing options.</p>
 <nav className="button-nav" aria-label="Billing period"><Link className={billing==="monthly"?"btn":"btn secondary"} aria-current={billing==="monthly"?"page":undefined} href="?billing=monthly#creative-pricing">Monthly</Link><Link className={billing==="annual"?"btn":"btn secondary"} aria-current={billing==="annual"?"page":undefined} href="?billing=annual#creative-pricing">Annual · Save {config.annualDiscount}%</Link></nav>
 <div className="grid" style={{marginTop:20}}>{packs.map(p=>{const budget=businessBudget(p.price,billing,config.annualDiscount);return <article className="card" key={p.id} style={{display:"flex",flexDirection:"column",gap:12}}><h3>{p.name}</h3><p style={{fontSize:"2rem",fontWeight:800,margin:0}}>${budget.monthlyUSD.toFixed(2)} <small style={{fontSize:14}}>/ month</small></p><p>{billing==="annual"?`USD ${budget.totalUSD.toFixed(2)} proposed annual payment`:"Proposed monthly payment"}</p><ul><li>{p.images} product images per month</li><li>{p.videos} videos per month</li><li>{p.minSeconds}–{p.maxSeconds} seconds per video</li><li>Up to {p.videos*p.maxSeconds} video seconds per month</li><li>Target 1080p · 9:16, 16:9 or 1:1</li><li>{p.brands} brand workspace{p.brands===1?"":"s"}</li><li>{p.ambassadors} proposed virtual ambassadors</li><li>{p.revisions} proposed revision round{p.revisions===1?"":"s"}</li></ul><Link style={{marginTop:"auto"}} className="btn" href={"/contact?creativePackage="+p.id+"&billing="+billing}>Request {p.name} quote</Link></article>})}</div>
 <p>Final availability, taxes, pricing, deliverables and terms require written confirmation. No checkout or subscription is activated here.</p>
 </section>
 <section id="package-comparison" style={{marginTop:48,scrollMarginTop:90}}><h2>Compare package limits</h2><div style={{overflowX:"auto"}}><table style={{width:"100%",minWidth:480,textAlign:"left",borderCollapse:"collapse"}}><thead><tr><th scope="col">Monthly allowance</th>{packs.map(p=><th scope="col" key={p.id}>{p.name}</th>)}</tr></thead><tbody>{[["Images",...packs.map(p=>p.images)],["Videos",...packs.map(p=>p.videos)],["Seconds per video",...packs.map(p=>p.minSeconds+"–"+p.maxSeconds)],["Maximum video seconds",...packs.map(p=>p.videos*p.maxSeconds)],["Brands",...packs.map(p=>p.brands)],["Virtual ambassadors",...packs.map(p=>p.ambassadors)],["Revision rounds",...packs.map(p=>p.revisions)]].map(row=><tr key={String(row[0])}>{row.map((v,i)=>i===0?<th scope="row" key={i} style={{padding:12}}>{v}</th>:<td key={i} style={{padding:12}}>{v}</td>)}</tr>)}</tbody></table></div></section>
 <section id="enterprise" style={{marginTop:48,scrollMarginTop:90}}><h2>Agency & enterprise</h2><p>Request a custom proposal for higher volumes, multiple brands, approval workflows, white-label delivery or API requirements. Integration and support commitments are agreed separately.</p><Link className="btn" href="/contact">Request custom offer</Link></section>
 <section style={{marginTop:32}}><h2>How your creative project works</h2><div className="grid">{[["01 · Share your brief","Provide product links, brand references, audience, channels and preferred languages."],["02 · Approve the proposal","Review deliverables, costs, formats, usage rights, deadlines and revision terms."],["03 · Production and delivery","After approval and agreed payment, production and quality review follow the confirmed scope."]].map(([title,body])=><article className="card" key={title}><h3>{title}</h3><p>{body}</p></article>)}</div></section>
 <section id="business-faq" style={{marginTop:48,scrollMarginTop:90}}><h2>Frequently asked questions</h2>{faq.map(([q,a])=><details className="card" key={q} style={{marginBottom:10}}><summary style={{fontWeight:700,cursor:"pointer"}}>{q}</summary><p>{a}</p></details>)}</section>
 <section id="business-contact" style={{marginTop:48,scrollMarginTop:90}}><h2>Tell us about your brand</h2><p>Send your product or website address, preferred package, campaign objective and reference materials you have permission to use.</p><Link className="btn" href="/contact">Start a proposal</Link> <Link className="btn secondary" href="/privacy-policy">Privacy policy</Link></section>
 </main></>;
}
