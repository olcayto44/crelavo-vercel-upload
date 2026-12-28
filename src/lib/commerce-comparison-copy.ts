import type {AlternativePage} from "./alternative-pages";
// Reviewed 2026-12-28 against the official provider and Shopify listing.
export const commerceComparisonSlugs=["luma-alternative","provid-ai-alternative"] as const;
const sources=["https://lumalabs.ai/ray","https://apps.shopify.com/provid-ai"] as const;
const copy={
  "en": [
    [
      "AI video generation and footage transformation",
      "Test Luma with the same approved reference image and shot brief. Check whether camera movement, product proportions and continuity meet the brief; compare retries and export options."
    ],
    [
      "Shopify catalog videos and product-page publishing",
      "Provid.AI uses existing listing details and imagery to create branded videos, with bulk creation and product-page publishing options. Test one SKU first: verify title, price, visual accuracy, permissions and whether the published video can be updated or removed."
    ],
    [
      "AI product video planning",
      "Crelavo describes a product-video brief and campaign workflow. Confirm actual output formats, credits and delivery. Direct Shopify publishing is not guaranteed."
    ]
  ],
  "tr": [
    [
      "Yapay zekâ video oluşturma ve mevcut görüntüyü dönüştürme",
      "Luma’da aynı onaylı referans görseli ve sahne tarifini deneyin. Kamera hareketini, ürün oranlarını ve sahne sürekliliğini kontrol edin; tekrar deneme ve dışa aktarma koşullarını karşılaştırın."
    ],
    [
      "Shopify ürün kataloğu videoları ve ürün sayfasında yayınlama",
      "Provid.AI mevcut ilan bilgilerini ve görselleri kullanarak markalı videolar oluşturur; toplu üretim ve ürün sayfasında yayınlama seçenekleri sunar. Önce tek bir ürünle başlık, fiyat, görsel doğruluk, izinler ve videonun güncellenmesi veya kaldırılmasını kontrol edin."
    ],
    [
      "Yapay zekâ ürün videosu planlama",
      "Crelavo ürün videosu briefi ve kampanya iş akışı sunar. Gerçek çıktı biçimlerini, kredileri ve teslimatı doğrulayın. Shopify’a doğrudan yayınlama garantisi yoktur."
    ]
  ],
  "de": [
    [
      "KI-Videogenerierung und Bearbeitung vorhandener Aufnahmen",
      "Testen Sie Luma mit demselben freigegebenen Referenzbild und derselben Szenenbeschreibung. Prüfen Sie Kamerabewegung, Produktproportionen, Kontinuität sowie Kosten für Wiederholungen und Export."
    ],
    [
      "Shopify-Katalogvideos und Veröffentlichung auf Produktseiten",
      "Provid.AI nutzt vorhandene Produktdaten und Bilder für Markenvideos und bietet Stapelerstellung und Veröffentlichung auf Produktseiten. Prüfen Sie zunächst einen Artikel: Titel, Preis, Bildtreue, Berechtigungen und Aktualisierung oder Entfernung des Videos."
    ],
    [
      "KI-Produktvideo planen",
      "Crelavo beschreibt einen Ablauf für Produktvideo-Briefings und Kampagnen. Prüfen Sie Ausgabeformate, Credits und Lieferung. Direkte Shopify-Veröffentlichung ist nicht garantiert."
    ]
  ],
  "fr": [
    [
      "Génération vidéo IA et transformation de séquences existantes",
      "Testez Luma avec la même image de référence autorisée et le même descriptif de plan. Vérifiez les mouvements de caméra, les proportions du produit, la continuité, le coût des essais et les options d’export."
    ],
    [
      "Vidéos de catalogue Shopify et publication sur les fiches produits",
      "Provid.AI exploite les données et images des fiches existantes pour créer des vidéos de marque, avec création en lot et publication sur les fiches. Testez d’abord une référence : titre, prix, fidélité visuelle, autorisations et possibilités de modifier ou retirer la vidéo."
    ],
    [
      "Planifier une vidéo produit IA",
      "Crelavo décrit un brief vidéo produit et un flux de campagne. Vérifiez formats, crédits et livraison réels. La publication directe sur Shopify n’est pas garantie."
    ]
  ],
  "es": [
    [
      "Generación de vídeo IA y transformación de metraje",
      "Prueba Luma con la misma imagen de referencia autorizada y descripción de escena. Comprueba movimiento de cámara, proporciones, continuidad, coste de los reintentos y opciones de exportación."
    ],
    [
      "Vídeos del catálogo Shopify y publicación en fichas de producto",
      "Provid.AI aprovecha datos e imágenes existentes para crear vídeos de marca, con opciones de creación masiva y publicación en fichas. Prueba primero un SKU: verifica título, precio, fidelidad visual, permisos y actualización o retirada del vídeo."
    ],
    [
      "Planificar vídeo de producto con IA",
      "Crelavo describe un flujo para briefs de vídeo de producto y campañas. Confirma formatos reales, créditos y entrega. No se garantiza la publicación directa en Shopify."
    ]
  ],
  "zh": [
    [
      "AI 视频生成与现有视频画面转换",
      "使用同一张获授权的参考图和镜头说明测试 Luma。检查运镜、产品比例、连续性，并比较重试成本和导出条件。若视频用于电商广告，还应检查包装文字、颜色和产品外形是否准确，核实素材商用授权及目标平台所需的画幅。"
    ],
    [
      "Shopify 商品目录视频及商品页发布",
      "Provid.AI 利用现有商品信息和图片制作品牌视频，并提供批量创建与商品页发布选项。先测试一个商品：核对标题、价格、画面准确性、权限，以及视频能否更新或移除。"
    ],
    [
      "AI 商品视频策划",
      "Crelavo 提供商品视频需求与营销活动工作流程说明。确认实际输出格式、积分及交付条件；不保证直接发布至 Shopify。"
    ]
  ],
  "ar": [
    [
      "توليد الفيديو بالذكاء الاصطناعي وتحويل اللقطات الموجودة",
      "جرّب Luma بالصورة المرجعية المصرح بها ووصف اللقطة نفسه. تحقق من حركة الكاميرا ونسب المنتج واستمرارية المشهد، وقارن تكاليف إعادة المحاولة وخيارات التصدير."
    ],
    [
      "فيديوهات كتالوج Shopify والنشر في صفحات المنتجات",
      "يستخدم Provid.AI بيانات المنتجات وصورها الموجودة لإنشاء فيديوهات للعلامة التجارية، مع خيارات الإنشاء الجماعي والنشر في صفحات المنتجات. اختبر منتجاً واحداً أولاً وتحقق من العنوان والسعر ودقة الصورة والصلاحيات وإمكانية تحديث الفيديو أو إزالته."
    ],
    [
      "تخطيط فيديو المنتج بالذكاء الاصطناعي",
      "يصف Crelavo سير عمل لموجز فيديو المنتج والحملات. تحقق من صيغ الإخراج والرصيد والتسليم الفعلي؛ النشر المباشر على Shopify غير مضمون."
    ]
  ],
  "nl": [
    [
      "AI-videogeneratie en bewerking van bestaande beelden",
      "Test Luma met dezelfde goedgekeurde referentiefoto en scènebeschrijving. Controleer camerabeweging, productverhoudingen en continuïteit; vergelijk kosten van herhalingen en exportopties."
    ],
    [
      "Shopify-catalogusvideo’s en publicatie op productpagina’s",
      "Provid.AI benut bestaande productgegevens en afbeeldingen voor merkvideo’s, met opties voor bulkcreatie en publicatie op productpagina’s. Test eerst één artikel: controleer titel, prijs, beeldgetrouwheid, rechten en het bijwerken of verwijderen van video’s."
    ],
    [
      "AI-productvideo plannen",
      "Crelavo beschrijft een briefing- en campagneproces voor productvideo’s. Bevestig uitvoerformaten, credits en oplevering. Direct publiceren op Shopify is niet gegarandeerd."
    ]
  ],
  "it": [
    [
      "Generazione video IA e trasformazione di filmati esistenti",
      "Prova Luma con la stessa immagine di riferimento autorizzata e descrizione dell’inquadratura. Verifica movimento della camera, proporzioni, continuità, costi dei tentativi e opzioni di esportazione."
    ],
    [
      "Video di catalogo Shopify e pubblicazione nelle schede prodotto",
      "Provid.AI usa dati e immagini esistenti per creare video di marca, con opzioni di creazione in blocco e pubblicazione nelle schede prodotto. Prova prima un articolo: controlla titolo, prezzo, fedeltà visiva, permessi e aggiornamento o rimozione del video."
    ],
    [
      "Pianificare video prodotto con IA",
      "Crelavo descrive un flusso per brief di video prodotto e campagne. Verifica formati disponibili, crediti e consegna. La pubblicazione diretta su Shopify non è garantita."
    ]
  ],
  "el": [
    [
      "Δημιουργία βίντεο με AI και μετατροπή υπαρχόντων πλάνων",
      "Δοκιμάστε το Luma με την ίδια εγκεκριμένη εικόνα αναφοράς και περιγραφή πλάνου. Ελέγξτε κίνηση κάμερας, αναλογίες προϊόντος, συνέχεια, κόστος επαναλήψεων και επιλογές εξαγωγής."
    ],
    [
      "Βίντεο καταλόγου Shopify και δημοσίευση σε σελίδες προϊόντων",
      "Το Provid.AI χρησιμοποιεί υπάρχοντα στοιχεία και εικόνες προϊόντων για επώνυμα βίντεο, με επιλογές μαζικής δημιουργίας και δημοσίευσης. Δοκιμάστε πρώτα έναν κωδικό: ελέγξτε τίτλο, τιμή, πιστότητα εικόνας, άδειες και ενημέρωση ή κατάργηση του βίντεο."
    ],
    [
      "Σχεδιασμός βίντεο προϊόντος με AI",
      "Το Crelavo περιγράφει ροή εργασίας για βίντεο προϊόντων και καμπάνιες. Επιβεβαιώστε μορφές εξόδου, πιστώσεις και παράδοση. Η απευθείας δημοσίευση στο Shopify δεν είναι εγγυημένη."
    ]
  ],
  "ro": [
    [
      "Generarea video cu AI și transformarea filmărilor existente",
      "Testează Luma cu aceeași imagine de referință autorizată și descriere a cadrului. Verifică mișcarea camerei, proporțiile produsului, continuitatea, costul reluărilor și opțiunile de export."
    ],
    [
      "Videoclipuri pentru catalogul Shopify și publicare pe paginile produselor",
      "Provid.AI folosește datele și imaginile existente pentru videoclipuri de marcă, cu opțiuni de creare în masă și publicare pe paginile produselor. Testează întâi un articol: verifică titlul, prețul, fidelitatea vizuală, permisiunile și actualizarea sau eliminarea videoclipului."
    ],
    [
      "Planificare video de produs cu AI",
      "Crelavo descrie un flux de briefuri video și campanii. Confirmă formatele disponibile, creditele și livrarea. Publicarea directă pe Shopify nu este garantată."
    ]
  ],
  "az": [
    [
      "Süni intellektlə video yaratmaq və mövcud kadrları dəyişdirmək",
      "Luma-da eyni icazəli istinad şəklini və kadr təsvirini sınayın. Kamera hərəkətini, məhsul nisbətlərini, davamlılığı, təkrar sınaq xərclərini və ixrac seçimlərini yoxlayın."
    ],
    [
      "Shopify kataloq videoları və məhsul səhifəsində yayım",
      "Provid.AI mövcud məhsul məlumatlarından və şəkillərdən brend videoları yaradır; toplu yaratma və məhsul səhifəsində yayım seçimləri təqdim edir. Əvvəl bir məhsulla başlığı, qiyməti, təsvirin dəqiqliyini, icazələri və videonun yenilənməsini və ya silinməsini yoxlayın."
    ],
    [
      "AI məhsul videosunun planlaşdırılması",
      "Crelavo məhsul videosu brifi və kampaniya iş axınını təsvir edir. Mövcud çıxış formatlarını, kreditləri və təslimi təsdiqləyin. Shopify-da birbaşa yayım zəmanətli deyil."
    ]
  ]
} as const;
export const commerceComparisonSources=Object.fromEntries(commerceComparisonSlugs.map((slug,i)=>[slug,sources[i]]));
export function commerceComparisonCopy(locale:keyof typeof copy,slug:string){const i=commerceComparisonSlugs.findIndex(s=>s===slug);if(i<0)return undefined;const [focus,body]=copy[locale][i as 0|1];return {focus,body};}
export function shopifyWorkflowCopy(locale:keyof typeof copy){return copy[locale][2];}
export const commerceComparisonPages:AlternativePage[]=commerceComparisonSlugs.map((slug,i)=>{
 const name=i===0?"Luma AI":"Provid.AI", [focus,body]=copy.en[i as 0|1], fit=i===0?"Crelavo lists AI video planning and generation workflows. Check supported models, motion, credits and export availability.":copy.en[2][1];
 const title=name+" vs Crelavo: "+(i===0?"AI Video Generation":"Shopify Product Video")+" Comparison";
 return {slug,competitor:name,category:i===0?"AI video generation":"Ecommerce product video",title:name+" alternative",metaTitle:title,metaDescription:"Compare "+name+" and Crelavo for "+focus.toLowerCase()+". Check project requirements, costs and availability.",h1:title,summary:focus+". "+fit,bestFor:focus,competitorFit:focus,crelavoFit:fit,primaryKeyword:name+" alternative",secondaryKeywords:i===0?["Luma AI alternative","Luma Dream Machine alternative","Luma Ray video comparison","Crelavo vs Luma"]:["Provid.AI alternative","Shopify product video generator","Shopify catalog video","Crelavo vs Provid.AI"],h2Sections:[{title:"Evaluate a representative project",body,bullets:[]},{title:"Check the Crelavo workflow",body:fit,bullets:[]}],comparison:[{feature:"Workflow",competitor:focus,crelavo:fit},{feature:"Project test",competitor:body,crelavo:"Review the same authorized material and confirmed delivery scope."},{feature:"Costs and availability",competitor:"Check the official product listing and current plan terms.",crelavo:"Confirm credits, formats, availability and commercial rights before approval."}],faq:[{question:"Which option fits my project?",answer:body+" "+fit},{question:"Does a preview guarantee commercial delivery?",answer:"No. Verify model or app access, usage rights, costs, export and current delivery conditions."}],relatedSlugs:i===0?["runway-alternative","kling-alternative","higgsfield-alternative"]:["pippit-alternative","creatify-alternative","topview-alternative"]};
});
