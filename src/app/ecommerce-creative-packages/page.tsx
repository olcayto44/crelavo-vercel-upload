import Link from "next/link";
import { Header } from "@/components/Header";
import { InnerMobileNav } from "@/components/InnerMobileNav";
import { getConfiguredSiteContentConfig } from "@/lib/site-content-loader";

export const metadata={
 title:"E-commerce Product Photography & Video Ad Packages | Crelavo",
 description:"Request a tailored quote for product images, short video ads and creative content packages for your e-commerce brand.",
 alternates:{canonical:"/ecommerce-creative-packages"},
 robots:{index:false,follow:true}
};
const packs=[
 {name:"Starter",images:10,videos:5,price:199},
 {name:"Growth",images:20,videos:10,price:399},
 {name:"Premium",images:40,videos:20,price:699}
];
export default async function Page(){
 const site=await getConfiguredSiteContentConfig();
 return <><Header navLinks={site.navLinks}/><InnerMobileNav/><main className="container section cr-public-page">
 <section className="blog-hero-panel"><span className="badge">E-commerce creative services</span><h1>Product images and video ads for your brand</h1><p>Plan a coordinated set of product visuals and short advertising videos for your store, campaigns and social channels. Request a tailored proposal before ordering.</p></section>
 <section className="grid" style={{marginTop:24}}>{packs.map(p=><article className="card" key={p.name}><h2>{p.name}</h2><p><strong>{p.images} product images + {p.videos} short videos</strong></p><p>Indicative budget: ${p.price} USD</p><p>Final scope, pricing, formats, delivery date and revision terms require written confirmation.</p><Link className="btn" href="/contact">Request a quote</Link></article>)}</section>
 <section className="card" style={{marginTop:24}}><h2>What to include in your request</h2><ul><li>Your brand and product URL</li><li>Product reference photos you have permission to use</li><li>Target audience, platform and preferred language</li><li>Desired package, creative style and video length</li></ul><p>No payment is collected on this page. Production availability and delivery are confirmed individually before an order is accepted.</p><Link href="/contact" className="btn secondary">Contact Crelavo</Link></section>
 </main></>;
}
