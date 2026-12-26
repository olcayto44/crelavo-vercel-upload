import {businessCheckoutLinks} from "@/lib/business-checkout";
import type { Metadata } from "next";
import { Header } from "./Header";
import { BusinessPlans } from "./BusinessPlans";
import { BusinessServiceOverview } from "./BusinessServiceOverview";
import { businessCopy, businessLanguageLinks, businessPath, type BusinessLocale } from "@/lib/business-locales";
import { manualServiceEnabled } from "@/lib/business-manual-service";

export function businessMetadata(locale: BusinessLocale): Metadata {
  const {title, description} = businessCopy[locale];
  const url = businessPath(locale);
  return {
    title, description,
    alternates: {canonical: url, languages: businessLanguageLinks},
    openGraph: {title, description, url, type: "website"}
  };
}

export function BusinessLanding({locale}: {locale: BusinessLocale}) {
  const [label,permission,help]={
    en:["Request updates","I want to receive Crelavo Business offers and one follow-up by email. I can unsubscribe at any time.","Send the draft from your own address to request updates."],
    tr:["Kampanya duyurularını iste","Crelavo Business tekliflerini ve bir takip mesajını e-postayla almak istiyorum. İstediğim zaman abonelikten çıkabilirim.","Talep oluşturmak için taslağı kendi adresinizden gönderin."],
    fr:["Demander les offres","Je souhaite recevoir les offres Crelavo Business et une relance par e-mail. Je peux me désinscrire à tout moment.","Envoyez le brouillon depuis votre adresse."],
    de:["Angebote anfordern","Ich möchte Angebote von Crelavo Business und eine Erinnerungsmail erhalten. Abmeldung jederzeit möglich.","Senden Sie den Entwurf von Ihrer eigenen Adresse."],
    es:["Solicitar ofertas","Quiero recibir ofertas de Crelavo Business y un correo de seguimiento. Puedo darme de baja cuando quiera.","Envía el borrador desde tu dirección."],
    zh:["申请接收优惠","我希望通过邮件接收 Crelavo Business 优惠和一次跟进消息，可随时退订。","请从自己的邮箱发送草稿。"],
    ar:["طلب العروض","أرغب في تلقي عروض Crelavo Business ورسالة متابعة واحدة بالبريد الإلكتروني. يمكنني إلغاء الاشتراك في أي وقت.","أرسل المسودة من بريدك الإلكتروني."]
  }[locale];
  return <>
    <Header languageOverride={locale} />
    <main lang={locale} dir={locale==="ar" ? "rtl" : "ltr"}>
      <BusinessPlans locale={locale} checkoutLinks={businessCheckoutLinks()} />
      <div className="container">
        <BusinessServiceOverview locale={locale}/>
        {locale === "en" && <section className="card" style={{marginBlock:24}}>
          <h2>Creative content for ecommerce brands</h2>
          <p>Compare monthly product photography, product videos and advertising creative packages for your sales channels. Choose a package based on your catalog size, content requirements and available deliverables.</p>
          <h3>Product photography and product videos</h3>
          <p>Prepare product reference images, brand guidelines and a list of required formats. Confirm the scope, usage rights and delivery availability before ordering.</p>
          <h3>Shopify, Amazon and online stores</h3>
          <p>Plan product demonstrations, listing visuals and short advertising concepts around each channel's requirements. Publishing and advertising management are separate from creative delivery.</p>
          <h3>Monthly creative packages</h3>
          <p>Compare recurring content allowances, revision limits and monthly or annual billing options in the packages above.</p>
        </section>}<aside className="card" style={{marginBlock:24}}><p>{permission}</p><a className="btn secondary" href={"mailto:business@crelavo.com?subject="+encodeURIComponent("Crelavo Business opt-in · "+locale)+"&body="+encodeURIComponent(permission)}>{label}</a><p>{help}</p></aside>
        {manualServiceEnabled() && <a className="btn" href="/dashboard/business">Crelavo Business · {businessCopy[locale].title}</a>}
      </div>
    </main>
  </>;
}
