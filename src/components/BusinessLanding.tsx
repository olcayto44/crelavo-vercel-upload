import {CategoryResearchGuide} from "./CategoryResearchGuide";
import {businessCheckoutLinks} from "@/lib/business-checkout";
import type { Metadata } from "next";
import { Header } from "./Header";
import { BusinessPlans } from "./BusinessPlans";
import { BusinessServiceOverview } from "./BusinessServiceOverview";
import { businessCopy, businessLanguageLinks, businessPath, type BusinessLocale } from "@/lib/business-locales";
import { manualServiceEnabled } from "@/lib/business-manual-service";

const businessCreativeGuide = {
  "en": [
    "Creative content for ecommerce brands",
    "Compare monthly product photography, product videos and advertising creative packages for your sales channels. Choose a package based on your catalog size, content requirements and available deliverables.",
    "Product photography and product videos",
    "Prepare product reference images, brand guidelines and a list of required formats. Confirm the scope, usage rights and delivery availability before ordering.",
    "Shopify, Amazon and online stores",
    "Plan product demonstrations, listing visuals and short advertising concepts around each channel's requirements. Publishing and advertising management are separate from creative delivery.",
    "Monthly creative packages",
    "Compare recurring content allowances, revision limits and monthly or annual billing options in the packages above."
  ],
  "tr": [
    "E-ticaret markaları için kreatif içerik üretimi",
    "Satış kanallarınız için aylık ürün fotoğrafı, ürün tanıtım videosu ve reklam içeriği paketlerini karşılaştırın. Katalog büyüklüğünüze, ihtiyaçlarınıza ve sunulan teslimatlara göre seçim yapın.",
    "Ürün fotoğraf çekimi ve yapay zekâ reklam videoları",
    "Ürün referans görsellerini, marka kurallarını ve gereken formatları hazırlayın. Siparişten önce kapsamı, kullanım haklarını ve teslimat durumunu doğrulayın.",
    "Trendyol, Shopify, Amazon ve online mağazalar",
    "Her satış kanalının gereksinimlerine göre ürün tanıtımı, listeleme görselleri ve kısa reklam konseptleri planlayın. İçerik teslimi, reklam yönetimi ve otomatik yayın hizmetlerinden ayrıdır.",
    "Aylık kreatif paketler",
    "Yukarıdaki paketlerin düzenli içerik haklarını, revizyon sınırlarını ve aylık veya yıllık ödeme seçeneklerini karşılaştırın."
  ],
  "de": [
    "Produktfotografie und kreative Inhalte für den E-Commerce",
    "Vergleichen Sie monatliche Angebote für Produktbilder, Produktvideos und KI-Werbemittel. Wählen Sie nach Kataloggröße, benötigten Formaten und verfügbaren Leistungen.",
    "Produktfotos und KI-Werbevideos",
    "Bereiten Sie Referenzbilder, Markenrichtlinien und benötigte Formate vor. Prüfen Sie Leistungsumfang, Nutzungsrechte und Liefermöglichkeiten vor der Bestellung.",
    "Shopify, Amazon und Onlineshops",
    "Planen Sie Produktpräsentationen, Angebotsbilder und kurze Werbekonzepte passend zu Ihren Vertriebskanälen. Veröffentlichung und Anzeigenverwaltung sind getrennte Leistungen.",
    "Monatliche Kreativpakete",
    "Vergleichen Sie die enthaltenen Inhalte, Korrekturschleifen sowie monatliche oder jährliche Zahlungsoptionen."
  ],
  "fr": [
    "Création de contenu pour les marques e-commerce",
    "Comparez les offres mensuelles de photographie produit, de vidéos produit et de création publicitaire IA selon votre catalogue et les livrables disponibles.",
    "Photographie produit et vidéos publicitaires IA",
    "Préparez les images de référence, la charte de marque et les formats nécessaires. Vérifiez le périmètre, les droits d’utilisation et la disponibilité des livrables avant de commander.",
    "Shopify, Amazon et boutiques en ligne",
    "Planifiez les démonstrations produit, les visuels de fiches et les concepts publicitaires courts selon chaque canal. La publication et la gestion des annonces sont des prestations distinctes.",
    "Offres créatives mensuelles",
    "Comparez les quotas de contenu, le nombre de révisions et les modalités de paiement mensuel ou annuel."
  ],
  "es": [
    "Contenido creativo para marcas de comercio electrónico",
    "Compara paquetes mensuales de fotografía de producto, vídeos de producto y anuncios con IA según tu catálogo, formatos y entregables disponibles.",
    "Fotografía de producto y vídeos publicitarios con IA",
    "Prepara imágenes de referencia, pautas de marca y formatos necesarios. Confirma el alcance, los derechos de uso y la disponibilidad de entrega antes de contratar.",
    "Shopify, Amazon y tiendas online",
    "Planifica demostraciones, imágenes de fichas de producto y conceptos publicitarios breves según cada canal. La publicación y la gestión de anuncios son servicios independientes.",
    "Paquetes creativos mensuales",
    "Compara las cantidades de contenido, los límites de revisión y las opciones de pago mensual o anual."
  ],
  "zh": [
    "电商品牌创意内容制作",
    "根据商品目录规模、内容需求及可交付项，对比每月产品摄影、产品视频和 AI 广告素材方案。",
    "产品摄影与 AI 广告视频",
    "准备商品参考图、品牌规范和所需格式。下单前确认服务范围、使用权与交付条件。",
    "Shopify、Amazon 与在线商店",
    "根据销售渠道要求规划商品演示、商品详情图及短广告创意。内容交付与广告管理及发布属于不同服务。",
    "月度创意套餐",
    "比较各套餐的内容数量、修改次数和月付或年付选项。"
  ],
  "ar": [
    "محتوى إبداعي لعلامات التجارة الإلكترونية",
    "قارن الباقات الشهرية لتصوير المنتجات وفيديوهات المنتجات والمواد الإعلانية بالذكاء الاصطناعي بحسب حجم الكتالوج والمحتوى والتسليمات المتاحة.",
    "تصوير المنتجات وفيديوهات الإعلانات بالذكاء الاصطناعي",
    "جهّز الصور المرجعية وإرشادات العلامة التجارية والصيغ المطلوبة. تحقق من نطاق الخدمة وحقوق الاستخدام وإمكانية التسليم قبل الطلب.",
    "شوبيفاي وأمازون والمتاجر الإلكترونية",
    "خطط لعروض المنتجات وصور صفحات البيع والأفكار الإعلانية القصيرة وفق متطلبات القناة. نشر الإعلانات وإدارتها خدمتان منفصلتان عن تسليم المحتوى.",
    "الباقات الإبداعية الشهرية",
    "قارن كميات المحتوى وحدود التعديلات وخيارات الدفع الشهري أو السنوي."
  ]
} satisfies Record<BusinessLocale, readonly string[]>;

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
  const guide=businessCreativeGuide[locale];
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
    <Header languageOverride={locale} hideLanguageLinks businessMode />
    <main lang={locale} dir={locale==="ar" ? "rtl" : "ltr"}>
      <BusinessPlans locale={locale} checkoutLinks={businessCheckoutLinks()} />
      <div className="container">
        <BusinessServiceOverview locale={locale}/>
        <section className="card" aria-labelledby="business-creative-guide" style={{marginBlock:32,padding:"clamp(16px, 3vw, 32px)"}}>
          <h2 id="business-creative-guide">{guide[0]}</h2><p style={{maxWidth:"75ch",lineHeight:1.65}}>{guide[1]}</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,240px),1fr))",gap:16,marginBlockStart:20}}>
            {[2,4,6].map(i=><article key={i} style={{border:"1px solid currentColor",borderRadius:12,padding:16,minWidth:0,overflowWrap:"anywhere"}}><h3 style={{marginBlockStart:0}}>{guide[i]}</h3><p style={{lineHeight:1.65,marginBlockEnd:0}}>{guide[i+1]}</p></article>)}
          </div>
        </section><CategoryResearchGuide locale={locale} category="business"/><aside className="card" style={{marginBlock:24}}><details><summary>{label}</summary><p>{permission}</p><a className="btn secondary" href={"mailto:business@crelavo.com?subject="+encodeURIComponent("Crelavo Business opt-in · "+locale)+"&body="+encodeURIComponent(permission)}>{label}</a><p>{help}</p></details></aside>
        {manualServiceEnabled() && <a className="btn" href="/dashboard/business">Crelavo Business · {businessCopy[locale].title}</a>}
      </div>
    </main>
  </>;
}
