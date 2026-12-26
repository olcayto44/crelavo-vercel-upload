import {CategoryResearchGuide} from "./CategoryResearchGuide";
import {studioText} from "@/lib/space-studio-copy";
import {Header} from "./Header";
import {StagingDemo} from "./StagingDemo";
import {SpaceDesignExamples} from "./SpaceDesignExamples";
import {roomExampleIds,roomExample,roomExampleText} from "@/lib/space-design-room-examples";
import {spaceExampleIds,spaceExample,spaceExampleText} from "@/lib/space-design-examples";
import SpaceDesignPackages from "./SpaceDesignPackages";
import {SpaceCatalogExplorer} from "./SpaceCatalogExplorer";
import {spacePageCopy} from "@/lib/space-design-page-copy";
import css from "./StagingPublic.module.css";
import {stagingCopy,stagingTags,stagingLanguages,stagingPath,type StagingLocale} from "@/lib/staging-public";
import {resolveSpaceConfiguration,spaceStudioPreviewHref} from "@/lib/space-design-public-config";
const spaceUseCaseGuide = {
  "en": [
    "Plan furnishing concepts for different spaces",
    "Home and room design",
    "Compare furniture arrangements and finishes for living rooms, bedrooms and kitchens using reference photos. Check dimensions before purchasing furniture.",
    "Retail, restaurant and office planning",
    "Explore display furniture, seating, reception areas and brand colors. Use the preview to discuss merchandising and customer flow, not to determine construction or safety requirements.",
    "Garden and outdoor design",
    "Compare outdoor furniture and visual styles for gardens and terraces. Check weather exposure, access and site conditions independently.",
    "Virtual staging for property listings",
    "Use empty and furnished references to communicate a visual concept. Disclose digitally staged listing imagery; automatic production and commercial downloads are not yet available."
  ],
  "tr": [
    "Farklı mekânlar için döşeme konseptleri",
    "Yapay zekâ ev ve oda tasarımı",
    "Salon, yatak odası ve mutfak için referans fotoğraflarla mobilya düzenini ve malzemeleri karşılaştırın. Mobilya satın almadan önce ölçüleri doğrulayın.",
    "Mağaza, restoran ve ofis tasarımı",
    "Vitrin mobilyaları, oturma alanları, resepsiyon ve marka renklerini inceleyin. Önizlemeyi müşteri dolaşımı ve ürün sergileme fikirleri için kullanın; uygulama projesi veya güvenlik planı olarak kullanmayın.",
    "Bahçe ve dış mekân tasarımı",
    "Bahçe ve teras için dış mekân mobilyalarını ve görsel tarzları karşılaştırın. Hava koşullarını, erişimi ve zemin şartlarını bağımsız olarak kontrol edin.",
    "Emlak ilanları için sanal dekorasyon",
    "Boş ve döşenmiş referansları görsel konsepti anlatmak için kullanın. Dijital olarak döşenmiş ilan görsellerini belirtin. Otomatik üretim ve ticari indirmeler henüz açık değildir."
  ],
  "de": [
    "Einrichtungskonzepte für verschiedene Räume",
    "KI-Raumgestaltung für Wohnung und Haus",
    "Vergleichen Sie Möbelanordnungen und Oberflächen für Wohnzimmer, Schlafzimmer und Küchen anhand von Referenzfotos. Prüfen Sie Maße vor dem Möbelkauf.",
    "Laden-, Restaurant- und Bürogestaltung",
    "Vergleichen Sie Präsentationsmöbel, Sitzbereiche, Empfang und Markenfarben. Nutzen Sie die Vorschau für Ideen zur Warenpräsentation und Kundenführung, nicht als Bau- oder Sicherheitsplan.",
    "Garten- und Außengestaltung",
    "Vergleichen Sie Gartenmöbel und Gestaltungsstile für Gärten und Terrassen. Prüfen Sie Wetterbedingungen, Zugang und Standort separat.",
    "Virtuelles Home Staging für Immobilien",
    "Nutzen Sie leere und möblierte Referenzen zur Visualisierung. Kennzeichnen Sie digital möblierte Immobilienbilder. Automatische Erstellung und kommerzielle Downloads sind noch nicht verfügbar."
  ],
  "fr": [
    "Des concepts d’aménagement pour différents espaces",
    "Aménagement intérieur IA pour maisons et appartements",
    "Comparez les meubles et les finitions du salon, de la chambre ou de la cuisine à partir de photos de référence. Vérifiez les dimensions avant tout achat.",
    "Aménagement de magasins, restaurants et bureaux",
    "Explorez le mobilier de présentation, les sièges, l’accueil et les couleurs de marque. Utilisez l’aperçu pour discuter des parcours clients, non comme plan de travaux ou de sécurité.",
    "Aménagement de jardin et de terrasse",
    "Comparez le mobilier extérieur et les styles visuels. Vérifiez séparément l’exposition, l’accès et les conditions du site.",
    "Home staging virtuel pour l’immobilier",
    "Utilisez des références vides et meublées pour communiquer un concept. Signalez les images immobilières mises en scène numériquement. La génération automatique et les téléchargements commerciaux ne sont pas encore disponibles."
  ],
  "es": [
    "Conceptos de decoración para distintos espacios",
    "Diseño de interiores con IA para viviendas",
    "Compara muebles y acabados de salones, dormitorios y cocinas con fotos de referencia. Comprueba las medidas antes de comprar mobiliario.",
    "Diseño de tiendas, restaurantes y oficinas",
    "Explora expositores, asientos, recepciones y colores de marca. Usa la vista previa para conversar sobre recorridos y exposición de productos, no como plano de obra o seguridad.",
    "Diseño de jardines y terrazas",
    "Compara mobiliario exterior y estilos visuales. Comprueba por separado la exposición al clima, el acceso y las condiciones del lugar.",
    "Home staging virtual para inmuebles",
    "Usa referencias vacías y amuebladas para comunicar un concepto visual. Indica cuando las imágenes de anuncios inmobiliarios se hayan amueblado digitalmente. La generación automática y las descargas comerciales aún no están disponibles."
  ],
  "ar": [
    "تصوّر أفكار التأثيث لمختلف المساحات",
    "تصميم المنازل والغرف بالذكاء الاصطناعي",
    "قارن ترتيب الأثاث والتشطيبات لغرف المعيشة والنوم والمطابخ باستخدام صور مرجعية. تحقق من المقاسات قبل شراء الأثاث.",
    "تصميم المتاجر والمطاعم والمكاتب",
    "استكشف أثاث العرض ومناطق الجلوس والاستقبال وألوان العلامة التجارية. استخدم المعاينة لمناقشة عرض المنتجات وحركة العملاء، لا كمخطط إنشائي أو خطة سلامة.",
    "تصميم الحدائق والمساحات الخارجية",
    "قارن الأثاث الخارجي والأنماط البصرية للحدائق والشرفات. تحقق من ظروف الطقس والوصول والموقع بصورة مستقلة.",
    "التأثيث الافتراضي للعقارات",
    "استخدم صوراً مرجعية لمساحات فارغة ومؤثثة لشرح الفكرة البصرية. وضّح إذا كانت صور الإعلان العقاري مؤثثة رقمياً. التوليد التلقائي والتنزيلات التجارية غير متاحة بعد."
  ],
  "zh": [
    "为不同空间规划布置概念",
    "AI 家居与房间设计",
    "通过参考照片对比客厅、卧室和厨房的家具布局及材质。购买家具前请核实实际尺寸。",
    "店铺、餐厅和办公室设计",
    "浏览展示家具、座位区、接待区及品牌配色。预览可用于讨论商品陈列和顾客动线，不是施工图或安全方案。",
    "花园与户外空间设计",
    "对比花园和露台的户外家具及视觉风格。另行核实天气、通行及场地条件。",
    "房产虚拟布置",
    "通过空房和布置后参考图传达视觉概念。房源图片如经数字布置，应明确标注。自动生成及商业下载尚未开放。"
  ]
} satisfies Record<StagingLocale, readonly string[]>;

const industryTranslations: Partial<Record<StagingLocale, readonly string[]>> = {"tr":["Sektöre göre mekân tasarımı","Restoran ve kafe","Perakende mağazası","Ofis","Sanal dekorasyon","Daire","Villa","Salon","Yatak odası","Mutfak","Giyim mağazası","Süpermarket","Showroom","Güzellik salonu","Otel","Fabrika","Depo","Okul","Klinik","Bahçe","Teras"],"de":["Raumgestaltung nach Branche","Restaurant und Café","Einzelhandel","Büro","Virtuelles Home Staging","Wohnung","Villa","Wohnzimmer","Schlafzimmer","Küche","Modegeschäft","Supermarkt","Showroom","Kosmetiksalon","Hotel","Fabrik","Lager","Schule","Klinik","Garten","Terrasse"],"fr":["Aménagement par secteur","Restaurant et café","Commerce","Bureau","Home staging virtuel","Appartement","Villa","Salon","Chambre","Cuisine","Boutique de vêtements","Supermarché","Showroom","Salon de beauté","Hôtel","Usine","Entrepôt","École","Clinique","Jardin","Terrasse"],"es":["Diseño de espacios por sector","Restaurante y cafetería","Comercio","Oficina","Home staging virtual","Apartamento","Villa","Salón","Dormitorio","Cocina","Tienda de ropa","Supermercado","Sala de exposición","Salón de belleza","Hotel","Fábrica","Almacén","Escuela","Clínica","Jardín","Terraza"],"ar":["تصميم المساحات حسب القطاع","مطعم ومقهى","متجر تجزئة","مكتب","تأثيث افتراضي","شقة","فيلا","غرفة معيشة","غرفة نوم","مطبخ","متجر ملابس","سوبر ماركت","صالة عرض","صالون تجميل","فندق","مصنع","مستودع","مدرسة","عيادة","حديقة","شرفة"],"zh":["按行业探索空间设计","餐厅和咖啡馆","零售店","办公室","虚拟布置","公寓","别墅","客厅","卧室","厨房","服装店","超市","展厅","美容院","酒店","工厂","仓库","学校","诊所","花园","露台"]};

export function stagingMeta(lang:StagingLocale){
 const [title,baseDescription]=stagingCopy[lang],canonical=stagingLanguages[stagingTags[lang]];
 const description=lang==="en"?"Explore furnishing concepts across four budget levels for homes, offices, retail stores, restaurants, salons and classrooms in the Crelavo preview.":baseDescription;
 const seoTitles:Record<StagingLocale,string>={en:"AI Space Design & Virtual Staging for Homes & Commercial Spaces",tr:"Yapay Zekâ Mekân, Ev ve İş Yeri Tasarımı",de:"KI-Raumgestaltung für Zuhause und Gewerbe",fr:"Aménagement intérieur IA pour maisons et commerces",es:"Diseño de interiores con IA para casas y negocios",ar:"تصميم المنازل والأعمال بالذكاء الاصطناعي",zh:"AI 室内与商业空间设计"};
 const seoTitle=seoTitles[lang]+" | Crelavo";
 return {title:seoTitle,description,robots:{index:true,follow:true,googleBot:{"max-image-preview":"large" as const,"max-snippet":-1}},alternates:{canonical,languages:stagingLanguages},openGraph:{title,description,url:canonical,type:"website" as const,siteName:"Crelavo",locale:stagingTags[lang].replace("-","_"),images:[{url:"https://www.crelavo.com/space-design/residential.webp",alt:spaceExample(lang,"residential").title}]},twitter:{card:"summary_large_image" as const,title,description,images:["https://www.crelavo.com/space-design/residential.webp"]}}
}
export function StagingPublic({lang}:{lang:StagingLocale}){
 const [title,desc,before,after,,label,help]=stagingCopy[lang];
 const guide=spaceUseCaseGuide[lang];
 const copy=spacePageCopy[lang],canonical=stagingLanguages[stagingTags[lang]];
 const structured={"@context":"https://schema.org","@type":"WebPage","@id":canonical+"#webpage",url:canonical,name:title,description:desc,inLanguage:stagingTags[lang],isPartOf:{"@type":"WebSite",name:"Crelavo",url:"https://www.crelavo.com"},about:{"@type":"Thing",name:title,description:help},primaryImageOfPage:{"@type":"ImageObject",url:"https://www.crelavo.com/space-design/residential.webp",caption:spaceExample(lang,"residential").title},hasPart:[...spaceExampleIds.map(id=>({anchor:"space-"+id,example:spaceExample(lang,id)})),...roomExampleIds.map(id=>({anchor:"room-example-"+id,example:roomExample(lang,id)}))].map(({anchor,example})=>{return {"@type":"WebPageElement","@id":canonical+"#"+anchor,name:example.title,description:example.description,image:(["before","after"] as const).map(phase=>({"@type":"ImageObject",contentUrl:"https://www.crelavo.com"+example[phase],caption:example.title+" — "+(anchor.startsWith("room-example-")&&phase==="before"?roomExampleText(lang,"unfurnished"):spaceExampleText(lang,phase))}))}})};
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify([structured,{"@context":"https://schema.org","@type":"FAQPage","mainEntity":copy.qa.map(([question,answer])=>({"@type":"Question",name:question,acceptedAnswer:{"@type":"Answer",text:answer}}))},{"@context":"https://schema.org","@type":"SoftwareApplication",name:title,description:desc,url:canonical,applicationCategory:"DesignApplication",operatingSystem:"Web browser",inLanguage:stagingTags[lang]}]).replace(/</g,"\\u003c")}}/><Header languageOverride={lang} hideLanguageLinks spaceDesignMode/><main className={css.page} lang={lang} dir={lang==="ar"?"rtl":"ltr"}>
  <section className={css.hero}>
   <div className={css.heroText}><h1>{title}</h1><p>{desc}</p><div className={css.heroActions}><a className={css.heroAction} href={spaceStudioPreviewHref(lang,resolveSpaceConfiguration())}>{studioText(lang,"previewLink")} <span aria-hidden="true">→</span></a><a className={css.secondaryAction} href="#space-config">{copy.explore} <span aria-hidden="true">↓</span></a></div><p className={css.status}>{label}</p><div className={css.heroLinks}><a className={css.guide} href="#room-examples">{roomExampleText(lang,"title")} →</a><a className={css.guide} href="#space-packages">{studioText(lang,"packages")} →</a></div></div>
   <div className={css.heroImage}><StagingDemo before={before} after={after} label={copy.compare} caption={copy.demo} beforeSrc={spaceExample(lang,"residential").before} afterSrc={spaceExample(lang,"residential").after} beforeAlt={spaceExample(lang,"residential").title+" — "+spaceExampleText(lang,"before")} afterAlt={spaceExample(lang,"residential").title+" — "+spaceExampleText(lang,"after")}/></div>
  </section>

  <nav aria-label={copy.explore} style={{display:"flex",flexWrap:"wrap",gap:12,marginBlock:"16px 24px",justifyContent:"center"}}>{[["#space-config",copy.explore],["#space-industries",industryTranslations[lang]?.[0]??"Explore space design by industry"],["#room-examples",roomExampleText(lang,"title")],["#space-packages",studioText(lang,"packages")]].map(([href,label])=><a key={href} className={css.secondaryAction} href={href}>{label}</a>)}</nav>
  <SpaceCatalogExplorer lang={lang}/>
  {<section className={css.industry} id="space-industries"><h2>{industryTranslations[lang]?.[0]??"Explore space design by industry"}</h2><div className={css.industryGrid}>{[["restaurant-cafe","AI Restaurant & Cafe Interior Design"],["retail-store","AI Retail Store Layout & Interior Design"],["office","AI Office Space Design Tool"],["virtual-staging","AI Virtual Staging for Residential & Commercial Spaces"],["apartment","AI Apartment Interior Design"],["villa","AI Villa Interior Design"],["living-room","AI Living Room Design"],["bedroom","AI Bedroom Interior Design"],["kitchen","AI Kitchen Design Concepts"],["clothing-store","AI Clothing Store Interior Design"],["supermarket","AI Supermarket Interior Layout Concepts"],["showroom","AI Showroom Interior Design"],["beauty-salon","AI Beauty Salon Interior Design"],["hotel","AI Hotel Interior Design"],["factory","AI Factory Space Visualization"],["warehouse","AI Warehouse Space Visualization"],["school","AI Classroom Interior Design"],["clinic","AI Clinic Interior Design"],["garden","AI Garden Design Concepts"],["terrace","AI Terrace Design Concepts"]].map(([slug,label],index)=><a key={slug} href={"/ai-space-design/"+slug} hrefLang="en"><img src={"/space-design/"+["hospitality","retail","office","residential","residential","residential","residential","room-child-bedroom","room-kitchen","retail","retail","retail","services","hospitality","industrial","industrial","education","services","outdoor","outdoor"][index]+".webp"} alt="" loading="lazy" decoding="async" width={320} height={180}/><span className={css.industryLabel}>{industryTranslations[lang]?.[index+1]??label}{lang!=="en"&&<small> (EN)</small>}<span aria-hidden="true">→</span></span></a>)}</div></section>}
  <SpaceDesignExamples lang={lang}/>
  <SpaceDesignPackages lang={lang}/>

  <CategoryResearchGuide locale={lang} category="space"/>

  <section className={css.faq}><h2>{guide[0]}</h2><div className={css.questions}>{[1,3,5,7].map(i=><div key={i}><h3>{guide[i]}</h3><p>{guide[i+1]}</p></div>)}</div></section>

  <section className={css.faq}><h2>{copy.faq}</h2><div className={css.questions}>{copy.qa.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  {(lang==="en"||lang==="tr")&&<a className={css.guide} href="/blog/ai-space-design-virtual-staging-guide">{lang==="tr"?"Mekân tasarımı rehberini okuyun (İngilizce)":"Read the space design and virtual staging guide"} →</a>}</section>
 </main></>
}

