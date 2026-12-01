import Link from "next/link";
import { Header } from "@/components/Header";
import { InnerMobileNav } from "@/components/InnerMobileNav";
import {getConfiguredShowcaseVideo} from "@/lib/showcase-video-config";
import { ContactForm } from "@/components/ContactForm";
import {getCreativeBilling} from "@/lib/ecommerce-creative-packages";
import {publicBusinessConfig,businessBudget} from "@/lib/business-sales-config";
import { getConfiguredSiteContentConfig } from "@/lib/site-content-loader";

export const metadata = {
  title: "Contact Crelavo | Production Support and Account Help",
  description: "Reach Crelavo support for production delivery, account help, AI + human QA creative requests and launch preparation.",
  alternates: { canonical: "/contact" }
};

const contactCards = [
  {
    title: "Production support",
    body: "Questions about active productions, delivery status, revisions, provider failures, or admin review should start from the production dashboard so the production ID stays connected.",
    href: "/dashboard/productions",
    label: "Open productions"
  },
  {
    title: "Project and package questions",
    body: "For websites, mobile apps, SaaS panels, e-commerce campaigns, AI videos, voice, brand kits, and AI + human QA requests, start a structured brief in the assistant workspace.",
    href: "/dashboard/assistant-workspace",
    label: "Start a brief"
  },
  {
    title: "Credits and account help",
    body: "For credit balance, package readiness, account access, and non-payment launch checks, use the dashboard credit and account areas before opening a production request.",
    href: "/dashboard/credits",
    label: "Open credits"
  }
];

export default async function ContactPage({searchParams}:{searchParams:Promise<{creativePackage?:string|string[];billing?:string|string[];brandUrl?:string|string[];creativeExample?:string|string[];business?:string|string[]}>}) {
  const params=await searchParams;
  const config=await publicBusinessConfig();
  const selected=config.packages.find(p=>p.id===params.creativePackage);
  const billing=getCreativeBilling(params.billing)??"monthly";
  const budget=selected?businessBudget(selected.price,billing,config.annualDiscount):null;
  const siteContent = await getConfiguredSiteContentConfig();
  let brandUrl="";
  if(typeof params.brandUrl==="string"&&params.brandUrl.length<=500){try{const u=new URL(params.brandUrl);if(["http:","https:"].includes(u.protocol)&&!u.username&&!u.password)brandUrl=u.href}catch{}}
  const example=typeof params.creativeExample==="string"&&/^[a-z0-9-]{1,120}$/i.test(params.creativeExample)?await getConfiguredShowcaseVideo(params.creativeExample):undefined;
  const creativeBrief=[brandUrl?"Brand or product URL: "+brandUrl:"",example?.publishStatus==="published"?"Reference example: "+example.title+" ("+example.id+")":"",brandUrl||example?"Campaign goals, target audience and desired deliverables:":""].filter(Boolean).join("\n");
  

  return (
    <>
      <Header navLinks={siteContent.navLinks} /><InnerMobileNav />
      <main className="container section cr-public-page">
        <section className="blog-hero-panel">
          <span className="badge">Contact</span>
          <h1>Contact Crelavo</h1>
          <p>
            Reach the right Crelavo support path for production delivery, account help, AI + human QA creative requests, and launch preparation.
          </p>
          <div className="button-nav" style={{ marginTop: 18 }}>
            <Link className="btn" href="/dashboard/assistant-workspace">Start production</Link>
            <Link className="btn secondary" href="/dashboard/productions">Open dashboard</Link>
          </div>
        </section>

        <section className="card" style={{ marginTop: 24 }}>
          <h2>Send a contact request</h2>
          <p style={{ color: "var(--muted)" }}>
            Fill out the form below for support, launch, account, or AI + human QA delivery questions. The security check helps block automated spam submissions.
          </p>
          {selected?<p><strong>Creative package: {selected.name} — {selected.images} images + {selected.videos} videos per month.</strong> Proposed {billing} payment: USD {budget?.totalUSD.toFixed(2)}. Video duration: {selected.minSeconds}–{selected.maxSeconds} seconds. Indicative budget only; no payment is collected.</p>:null}
          <ContactForm creativePackage={selected?.id} creativeBilling={selected?billing:undefined} creativeBrief={creativeBrief||undefined} businessInquiry={params.business==="1"||Boolean(selected||brandUrl||example)} />
        </section>

        <section className="grid" style={{ marginTop: 24 }}>
          {contactCards.map((card) => (
            <Link className="card clickable-credit-card" href={card.href} key={card.title}>
              <h2>{card.title}</h2>
              <p>{card.body}</p>
              <span className="btn">{card.label}</span>
            </Link>
          ))}
        </section>

        <section className="card" style={{ marginTop: 24 }}>
          <h2>Direct contact</h2>
          <p style={{ color: "var(--muted)" }}>
            Use dashboard paths first for production-specific issues. For general launch, partnership, or account questions, contact Crelavo directly.
          </p>
          <div className="grid" style={{ marginTop: 16 }}>
            <div>
              <strong>Email</strong>
              <p style={{ color: "var(--muted)", marginTop: 6 }}>support@crelavo.com</p>
            </div>
            <div>
              <strong>Support priority</strong>
              <p style={{ color: "var(--muted)", marginTop: 6 }}>Active production blockers, delivery issues, account access, and launch readiness requests.</p>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
