import {guideLocales,guideSlugs,getDecisionGuide,guidePath,type GuideLocale} from "./decision-guides";
import {publishedComparisonSlugs,getLocalComparison,comparisonPath} from "./localized-category-comparisons";
import {getAlternativePage} from "./all-alternative-pages";
import {comparisonGroup} from "./comparison-workflows";
import {businessLanguageLinks} from "./business-locales";
import {stagingLanguages} from "./staging-public";

export const hubLocales=guideLocales;
export type HubLocale=GuideLocale;
export const hubCopy={
  "en": [
    "AI tool alternatives and comparisons",
    "Compare AI video, ecommerce creatives and space design tools. Find the workflow that fits your project and verify delivery, cost and usage rights before choosing.",
    "Video, images and digital production",
    "Ecommerce ads and creative services",
    "Interior design and virtual staging",
    "Practical buying guides",
    "All comparisons",
    "Choose language",
    "Business packages",
    "Explore space design"
  ],
  "tr": [
    "Yapay zekâ araçları: alternatifler ve karşılaştırmalar",
    "Yapay zekâ video, e-ticaret reklamı ve mekân tasarımı araçlarını karşılaştırın. Projenize uygun iş akışını seçmeden önce teslimatı, maliyeti ve kullanım haklarını doğrulayın.",
    "Video, görsel ve dijital üretim",
    "E-ticaret reklamları ve kreatif hizmetler",
    "İç mekân tasarımı ve sanal dekorasyon",
    "Uygulamalı seçim rehberleri",
    "Tüm karşılaştırmalar",
    "Dil seçin",
    "Business paketleri",
    "Mekân tasarımını incele"
  ],
  "de": [
    "KI-Tools: Alternativen und Vergleiche",
    "Vergleichen Sie KI-Video, E-Commerce-Werbemittel und Raumgestaltung. Prüfen Sie vor der Auswahl Arbeitsablauf, Lieferumfang, Kosten und Nutzungsrechte.",
    "Video, Bilder und digitale Produktion",
    "E-Commerce-Werbung und Kreativleistungen",
    "Raumgestaltung und virtuelles Home Staging",
    "Praktische Entscheidungshilfen",
    "Alle Vergleiche",
    "Sprache wählen",
    "Business-Pakete",
    "Raumgestaltung ansehen"
  ],
  "fr": [
    "Outils IA : alternatives et comparatifs",
    "Comparez les outils de vidéo IA, de création e-commerce et d’aménagement. Vérifiez le processus, les livrables, les coûts et les droits avant de choisir.",
    "Vidéo, images et création numérique",
    "Publicité e-commerce et services créatifs",
    "Aménagement intérieur et home staging virtuel",
    "Guides pratiques de choix",
    "Tous les comparatifs",
    "Choisir la langue",
    "Offres Business",
    "Explorer l’aménagement"
  ],
  "es": [
    "Herramientas de IA: alternativas y comparativas",
    "Compara herramientas de vídeo con IA, publicidad para ecommerce y diseño de espacios. Revisa el flujo de trabajo, las entregas, los costes y los derechos antes de elegir.",
    "Vídeo, imágenes y producción digital",
    "Publicidad ecommerce y servicios creativos",
    "Diseño de interiores y home staging virtual",
    "Guías prácticas de elección",
    "Todas las comparativas",
    "Elegir idioma",
    "Paquetes Business",
    "Explorar diseño de espacios"
  ],
  "zh": [
    "AI 工具替代方案与对比",
    "比较 AI 视频、电商广告素材和空间设计工具。选择适合项目的工作流程，并事先确认交付内容、费用和使用权。",
    "视频、图像与数字制作",
    "电商广告与创意服务",
    "室内设计与虚拟布置",
    "实用选型指南",
    "全部对比",
    "选择语言",
    "Business 套餐",
    "查看空间设计"
  ],
  "ar": [
    "بدائل أدوات الذكاء الاصطناعي ومقارناتها",
    "قارن أدوات الفيديو والإعلانات للتجارة الإلكترونية وتصميم المساحات. تحقق من سير العمل والتسليم والتكلفة وحقوق الاستخدام قبل الاختيار.",
    "الفيديو والصور والإنتاج الرقمي",
    "إعلانات التجارة الإلكترونية والخدمات الإبداعية",
    "التصميم الداخلي والتأثيث الافتراضي",
    "أدلة عملية للاختيار",
    "جميع المقارنات",
    "اختر اللغة",
    "باقات Business",
    "استكشف تصميم المساحات"
  ],
  "nl": [
    "AI-tools: alternatieven en vergelijkingen",
    "Vergelijk AI-video, e-commerceadvertenties en ruimtelijk ontwerp. Controleer werkwijze, leveringen, kosten en gebruiksrechten voordat je kiest.",
    "Video, beelden en digitale productie",
    "E-commerceadvertenties en creatieve diensten",
    "Interieurontwerp en virtuele woningstyling",
    "Praktische keuzegidsen",
    "Alle vergelijkingen",
    "Kies taal",
    "Business-pakketten",
    "Bekijk ruimteontwerp"
  ],
  "it": [
    "Strumenti IA: alternative e confronti",
    "Confronta strumenti per video IA, pubblicità e-commerce e progettazione degli spazi. Verifica flusso di lavoro, consegne, costi e diritti prima di scegliere.",
    "Video, immagini e produzione digitale",
    "Pubblicità e-commerce e servizi creativi",
    "Interior design e home staging virtuale",
    "Guide pratiche alla scelta",
    "Tutti i confronti",
    "Scegli lingua",
    "Pacchetti Business",
    "Esplora il design degli spazi"
  ],
  "el": [
    "Εργαλεία AI: εναλλακτικές και συγκρίσεις",
    "Συγκρίνετε εργαλεία για βίντεο AI, διαφημίσεις ηλεκτρονικού εμπορίου και σχεδιασμό χώρων. Ελέγξτε τη ροή εργασίας, τα παραδοτέα, το κόστος και τα δικαιώματα χρήσης.",
    "Βίντεο, εικόνες και ψηφιακή παραγωγή",
    "Διαφημίσεις ηλεκτρονικού εμπορίου και δημιουργικές υπηρεσίες",
    "Εσωτερική διακόσμηση και εικονική επίπλωση",
    "Πρακτικοί οδηγοί επιλογής",
    "Όλες οι συγκρίσεις",
    "Επιλογή γλώσσας",
    "Πακέτα Business",
    "Δείτε τον σχεδιασμό χώρων"
  ],
  "ro": [
    "Instrumente AI: alternative și comparații",
    "Compară instrumente pentru video AI, reclame e-commerce și design de spații. Verifică fluxul de lucru, livrabilele, costurile și drepturile de utilizare înainte de alegere.",
    "Video, imagini și producție digitală",
    "Reclame e-commerce și servicii creative",
    "Design interior și home staging virtual",
    "Ghiduri practice de alegere",
    "Toate comparațiile",
    "Alege limba",
    "Pachete Business",
    "Explorează designul spațiilor"
  ],
  "az": [
    "Süni intellekt alətləri: alternativlər və müqayisələr",
    "Süni intellekt video alətlərini, elektron ticarət reklamlarını və məkan dizaynını müqayisə edin. Seçimdən əvvəl iş axınını, təhvil şərtlərini, xərcləri və istifadə hüquqlarını yoxlayın.",
    "Video, şəkil və rəqəmsal istehsal",
    "Elektron ticarət reklamları və kreativ xidmətlər",
    "İnteryer dizaynı və virtual dekorasiya",
    "Praktik seçim bələdçiləri",
    "Bütün müqayisələr",
    "Dil seçin",
    "Business paketləri",
    "Məkan dizaynına baxın"
  ]
} as const;
export const hubLanguageNames={
  "en": "English",
  "tr": "Türkçe",
  "de": "Deutsch",
  "fr": "Français",
  "es": "Español",
  "zh": "中文",
  "ar": "العربية",
  "nl": "Nederlands",
  "it": "Italiano",
  "el": "Ελληνικά",
  "ro": "Română",
  "az": "Azərbaycanca"
} as const;
export const hubOrigin="https://www.crelavo.com";
export const hubPath=(locale:HubLocale)=>locale==="en"?"/alternatives":"/"+locale+"/alternatives";
export const hubLanguages=Object.fromEntries([...hubLocales.map(l=>[l,hubOrigin+hubPath(l)]),["x-default",hubOrigin+hubPath("en")]]);
type Entry={slug:string;path:string;title:string;description:string;group:0|1|2|3};
const bizGroups=new Set(["shopify-video","product-image","ad-video","creator","agency","marketing-copy"]);
export function hubEntries(locale:HubLocale):Entry[]{
 const out:Entry[]=[];
 for(const slug of publishedComparisonSlugs()){
  const en=getAlternativePage(slug);if(!en)continue;
  const p=locale==="en"?null:getLocalComparison(locale,slug);
  if(locale!=="en"&&!p?.approved)continue;
  const group= comparisonGroup(slug)??"";
  const category:0|1|2=group.startsWith("space-")||p?.space||en.category==="AI space design"?2:bizGroups.has(group)?1:0;
  out.push({slug,path:comparisonPath(locale,slug),title:p?.name??en.competitor,description:p?.focus??en.competitorFit,group:category});
 }
 for(const slug of guideSlugs){const guide=getDecisionGuide(locale,slug);if(guide)out.push({slug,path:guidePath(locale,slug),title:guide.title,description:guide.body,group:3});}
 return out;
}
export function hubCategoryLinks(locale:HubLocale){
 const tags:Record<HubLocale,string>={en:"en-US",tr:"tr-TR",de:"de-DE",fr:"fr-FR",zh:"zh-Hans",es:"es",ar:"ar",nl:"nl",it:"it",el:"el",ro:"ro",az:"az"};
 const tag=tags[locale];
 return {business:businessLanguageLinks[tag as keyof typeof businessLanguageLinks],space:stagingLanguages[tag]};
}
