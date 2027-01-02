import {marketGuide,marketGuideSlugs} from "@/lib/market-comparison-guides";
import {guidePath} from "@/lib/decision-guides";
import {hubPath,hubCopy} from "@/lib/comparison-hub";
import {comparisonPath,getLocalComparison,type ComparisonLocale} from "@/lib/localized-category-comparisons";
type Locale="en"|ComparisonLocale;
const copy={
  "en": {
    "business": [
      "AI product photography or UGC video: which fits your campaign?",
      "Use AI product photography for concept variations from an approved reference. For a real product demonstration or genuine customer endorsement, plan a creator-led shoot instead. Compare the scope of monthly creative packages, review rights and confirm availability before ordering."
    ],
    "space": [
      "AI room design or a room planner: what is the difference?",
      "Use visual concepts to discuss furnishing, office interiors, retail displays and virtual staging. A measured floor plan requires a dedicated planner and verified dimensions. Crelavo's automated generation and commercial downloads are not yet available."
    ],
    "related": "Compare related tools"
  },
  "tr": {
    "business": [
      "Yapay zekâ reklam videosu mu, gerçek UGC çekimi mi?",
      "Ürün fotoğraf çekimi ve reklam videosu için önce gerçek ürün referansını, ambalajı ve kullanılacak kanalı belirleyin. Yapay zekâ reklam içeriği konsept geliştirmek için değerlendirilebilir; gerçek müşteri deneyimi izlenimi veren sentetik beyanlardan kaçının. Paket kapsamı ve teslimat durumunu sipariş öncesinde kontrol edin."
    ],
    "space": [
      "Yapay zekâ iç mekân tasarımı ile oda planlama arasındaki fark nedir?",
      "Ev ve oda dekorasyonu, mağaza düzenleme, ofis tasarımı ve bahçe tasarımı için görsel fikirleri kıyaslayın. Ölçülü kat planı, yapı ve güvenlik hesabı için ayrıca uzman kontrolü gerekir. Otomatik üretim ve ticari indirme henüz açık değildir."
    ],
    "related": "İlgili araçları karşılaştır"
  },
  "de": {
    "business": [
      "Produktfotografie oder KI-Werbevideo für den Onlineshop?",
      "Nutzen Sie Produktreferenzen für kreative Varianten. Ein echtes UGC-Video oder eine Kundenstimme erfordert eine tatsächliche Erfahrung und passende Rechte. Prüfen Sie Paketumfang und Verfügbarkeit vor der Bestellung."
    ],
    "space": [
      "KI-Raumgestaltung oder maßgenauer Raumplaner?",
      "Für Bürogestaltung, Ladeneinrichtung und Gartenideen können Sie visuelle Einrichtungskonzepte vergleichen. Für einen maßgenauen Grundriss benötigen Sie geprüfte Maße und geeignete Planungswerkzeuge. Automatische Erstellung und kommerzielle Downloads sind noch nicht verfügbar."
    ],
    "related": "Verwandte Werkzeuge vergleichen"
  },
  "fr": {
    "business": [
      "Photographie produit ou vidéo UGC pour votre campagne ?",
      "Les concepts publicitaires IA permettent de préparer des variantes à partir d'une référence produit. Une démonstration réelle ou un témoignage UGC authentique exige une véritable expérience et les autorisations adaptées. Vérifiez les livrables et leur disponibilité."
    ],
    "space": [
      "Aménagement intérieur IA ou plan de maison 3D ?",
      "Explorez l'aménagement de bureaux, l'agencement de magasins, le jardin et le home staging virtuel comme pistes visuelles. Pour un plan coté, utilisez un outil dédié et vérifiez les dimensions. La génération automatique et les téléchargements commerciaux ne sont pas encore disponibles."
    ],
    "related": "Comparer les outils associés"
  },
  "es": {
    "business": [
      "¿Fotografía de producto o vídeos UGC para ecommerce?",
      "Los conceptos publicitarios con IA sirven para explorar variantes de imágenes y vídeos a partir de referencias. Una reseña auténtica exige una experiencia real y permisos. Comprueba el alcance y la disponibilidad del paquete antes de contratar."
    ],
    "space": [
      "¿Diseño de interiores con IA o planos de casas 3D?",
      "Compara ideas visuales para viviendas, diseño de oficinas, tiendas y home staging virtual. Un plano a escala exige medidas verificadas y una herramienta específica. La generación automática y las descargas comerciales aún no están disponibles."
    ],
    "related": "Comparar herramientas relacionadas"
  },
  "zh": {
    "business": [
      "AI产品摄影还是UGC广告视频？",
      "以获准使用的商品图片为参考，规划电商广告素材和产品视频。真实体验分享或客户评价须基于实际体验并取得授权。订购前核对套餐范围、使用权和交付状态。"
    ],
    "space": [
      "AI室内设计与户型图软件有什么区别？",
      "通过空间照片比较住宅、办公室设计、店铺装修设计和虚拟布置的视觉方案。精确的平面图须使用专业工具并核实尺寸。自动生成和商业下载尚未开放。"
    ],
    "related": "比较相关工具"
  },
  "ar": {
    "business": [
      "تصوير المنتجات بالذكاء الاصطناعي أم فيديو UGC حقيقي؟",
      "استخدم صور المنتج المصرّح بها لتخطيط أفكار الإعلانات والفيديوهات. تتطلب شهادة العميل الحقيقية تجربة فعلية وأذونات مناسبة. تحقق من نطاق الباقة وحقوق الاستخدام وتوفر التسليم قبل الطلب."
    ],
    "space": [
      "تصميم داخلي بالذكاء الاصطناعي أم مخطط منزل دقيق؟",
      "قارن أفكار تصميم المكاتب والمتاجر والمنازل والتأثيث الافتراضي بصرياً. يتطلب المخطط الدقيق قياسات موثقة وأداة تخطيط مناسبة. التوليد التلقائي والتنزيلات التجارية غير متاحة بعد."
    ],
    "related": "قارن الأدوات ذات الصلة"
  },
  "nl": {
    "business": [
      "Productfotografie of AI-reclamevideo voor je webshop?",
      "Gebruik goedgekeurde productreferenties voor creatieve varianten. Een echte UGC-video of klantbeoordeling vraagt om een werkelijke ervaring en de juiste gebruiksrechten. Controleer pakketinhoud en beschikbaarheid voordat je bestelt."
    ],
    "space": [
      "AI-interieur ontwerpen of een plattegrond maken?",
      "Vergelijk visuele ideeën voor kantoorinrichting, winkelinrichting en woningen. Gebruik voor een maatvaste plattegrond geschikte software en controleer de afmetingen. Automatische generatie en commerciële downloads zijn nog niet beschikbaar."
    ],
    "related": "Vergelijk verwante tools"
  },
  "it": {
    "business": [
      "Fotografia di prodotto o video UGC per ecommerce?",
      "Usa riferimenti approvati per esplorare immagini e video pubblicitari con AI. Una testimonianza autentica richiede esperienza reale e permessi. Controlla le consegne e la disponibilità dei pacchetti."
    ],
    "space": [
      "Interior design AI o planimetria della casa?",
      "Esplora idee per arredamento ufficio, negozi, ristoranti e casa. Per una planimetria in scala servono misure verificate e strumenti dedicati. Generazione automatica e download commerciali non sono ancora disponibili."
    ],
    "related": "Confronta strumenti correlati"
  },
  "el": {
    "business": [
      "Φωτογράφιση προϊόντων ή βίντεο UGC για το eshop;",
      "Χρησιμοποιήστε εγκεκριμένες φωτογραφίες για ιδέες διαφημιστικών εικόνων και βίντεο με AI. Μια αυθεντική μαρτυρία απαιτεί πραγματική εμπειρία και δικαιώματα χρήσης. Ελέγξτε το περιεχόμενο και τη διαθεσιμότητα του πακέτου."
    ],
    "space": [
      "Διακόσμηση εσωτερικών χώρων με AI ή ακριβής κάτοψη;",
      "Συγκρίνετε οπτικές ιδέες για σπίτια, διακόσμηση γραφείου, καταστήματα και εστιατόρια. Η ακριβής κάτοψη απαιτεί επαληθευμένες μετρήσεις και κατάλληλο εργαλείο. Η αυτόματη παραγωγή και οι εμπορικές λήψεις δεν είναι ακόμα διαθέσιμες."
    ],
    "related": "Συγκρίνετε σχετικά εργαλεία"
  },
  "ro": {
    "business": [
      "Fotografie de produs sau video UGC pentru magazinul online?",
      "Folosește imagini de referință aprobate pentru concepte publicitare cu AI. O mărturie autentică necesită experiență reală și drepturi de utilizare. Verifică livrabilele și disponibilitatea pachetului."
    ],
    "space": [
      "Design interior AI sau plan de casă 3D?",
      "Compară idei vizuale pentru amenajare birou, locuințe și magazine. Un plan exact necesită dimensiuni verificate și un instrument dedicat. Generarea automată și descărcările comerciale nu sunt încă disponibile."
    ],
    "related": "Compară instrumentele similare"
  },
  "az": {
    "business": [
      "Məhsul foto çəkilişi, yoxsa süni intellektlə reklam videosu?",
      "Təsdiqlənmiş məhsul şəkillərindən reklam və video konseptləri üçün istifadə edin. Həqiqi müştəri rəyi real təcrübə və istifadə icazələri tələb edir. Sifarişdən əvvəl paketin tərkibini və təhvil imkanını yoxlayın."
    ],
    "space": [
      "Süni intellekt interyer dizaynı, yoxsa ölçülü ev planı?",
      "Ev, mağaza, ofis və bağ dizaynı üçün vizual konseptləri müqayisə edin. Dəqiq plan üçün ölçüləri yoxlayın və uyğun planlaşdırma alətindən istifadə edin. Avtomatik istehsal və kommersiya yükləmələri hələ mövcud deyil."
    ],
    "related": "Əlaqəli alətləri müqayisə edin"
  }
} satisfies Record<Locale,{business:string[];space:string[];related:string}>;
const names = {business:[["superside","Superside"],["photoroom","Photoroom"],["creatify","Creatify"],["billo","Billo"],["designity","Designity"],["vidpros","Vidpros"],["pixelcut","Pixelcut"],["pebblely","Pebblely"],["claid-ai","Claid.ai"]],space:[["roomgpt","RoomGPT"],["planner-5d","Planner 5D"],["homestyler","Homestyler"],["virtual-staging-ai","Virtual Staging AI"],["roomsketcher","RoomSketcher"],["remodel-ai","Remodel AI"],["magicplan","magicplan"]]} as const;
export function CategoryResearchGuide({locale,category}:{locale:Locale;category:"business"|"space"}){
 const c=copy[locale], [question,answer]=c[category];
 const market=marketGuide(locale,marketGuideSlugs[category==="business"?0:1]);
 const links=names[category].map(([id,name])=>({slug:id+"-alternative",name})).filter(x=>locale==="en"||getLocalComparison(locale,x.slug)?.approved);
 return <section className="card" lang={locale} dir={locale==="ar"?"rtl":"ltr"} style={{marginBlock:24,padding:24}}>
 <h2>{question}</h2><p>{answer}</p>
 {links.length>0&&<><h3>{c.related}</h3><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,200px),1fr))",gap:10}}>{links.map(x=><a key={x.slug} href={comparisonPath(locale,x.slug)} hrefLang={locale} style={{padding:"10px 14px",border:"1px solid #354461",borderRadius:10,color:"#e3e9ff",textDecoration:"none"}}>{x.name} / Crelavo →</a>)}</div></>}
 {market&&<p style={{marginTop:16}}><a href={guidePath(locale,market.slug)} hrefLang={locale}>{market.title} →</a></p>}
 <p style={{marginTop:16}}><a href={hubPath(locale)}>{hubCopy[locale][6]} →</a></p>
 </section>;
}

