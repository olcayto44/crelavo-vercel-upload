import {shopifyWorkflowCopy} from "./commerce-comparison-copy";
import {otherWorkflowCopy} from "./other-competitor-comparison-copy";
import {editorWorkflowCopy} from "./editor-comparison-copy";
// Workflow groups differentiate comparison intent; all slugs already published.
export const comparisonGroups={
  "shopify-video":["provid-ai"],
  "brand-design":["canva"],
  "voice":["elevenlabs"],
  "marketing-copy":["jasper-ai"],
  "site-builder":["wix-ai","framer-ai","durable-ai"],
  "avatar": [
    "synthesia",
    "heygen"
  ],
  "video": [
    "luma",
    "invideo",
    "pictory",
    "runway",
    "kling",
    "higgsfield",
    "pollo-ai"
  ],
  "video-edit": ["capcut","descript","kapwing","veed"],
  "image": [
    "openart"
  ],
  "product-image": [
    "pixelcut",
    "pebblely",
    "claid-ai",
    "flair-ai",
    "photoroom"
  ],
  "ad-video": [
    "creatify",
    "arcads",
    "topview",
    "adcreative-ai",
    "pippit"
  ],
  "creator": [
    "billo",
    "insense",
    "cohley",
    "influee",
    "soona"
  ],
  "agency": [
    "designity",
    "vidpros",
    "superside",
    "design-pickle",
    "penji",
    "kimp",
    "manypixels",
    "flocksy",
    "nolimit-creatives",
    "video-husky"
  ],
  "space-visual": [
    "reimaginehome",
    "roomgpt",
    "interior-ai",
    "collov-ai",
    "decormatters",
    "homedesigns-ai",
    "ai-room-planner",
    "sofabrain",
    "spacely-ai",
    "mnml-ai",
    "promeai",
    "archivinci",
    "decor8-ai",
    "paintit-ai",
    "remodel-ai"
  ],
  "space-plan": [
    "planner-5d",
    "homestyler",
    "foyr-neo",
    "coohom",
    "homebyme",
    "roomsketcher",
    "magicplan"
  ],
  "space-staging": [
    "virtual-staging-ai",
    "apply-design",
    "styldod",
    "boxbrownie",
    "roomstage",
    "ai-homedesign"
  ]
} as const;
export type ComparisonGroup=keyof typeof comparisonGroups;
export function comparisonGroup(slug:string):ComparisonGroup|undefined{return (Object.keys(comparisonGroups) as ComparisonGroup[]).find(group=>Array.from<string>(comparisonGroups[group]).some(id=>id+"-alternative"===slug));}
const nearby:Record<ComparisonGroup,readonly ComparisonGroup[]>={"shopify-video":["ad-video","video","product-image"],"brand-design":["product-image","image","ad-video"],voice:["avatar","video-edit"],"marketing-copy":["ad-video","agency","brand-design"],"site-builder":["brand-design","marketing-copy","ad-video"],avatar:["ad-video","video"],video:["image","avatar","ad-video","video-edit"],"video-edit":["video","ad-video"],image:["video","product-image"],"product-image":["image","ad-video"],"ad-video":["shopify-video","creator","video","product-image"],creator:["ad-video","agency"],agency:["creator","ad-video"],"space-visual":["space-staging","space-plan"],"space-plan":["space-visual","space-staging"],"space-staging":["space-visual","space-plan"]};
export function workflowPeers(slug:string):string[]{const group=comparisonGroup(slug);if(!group)return [];return [group,...nearby[group]].flatMap(g=>Array.from<string>(comparisonGroups[g]).map(id=>id+"-alternative")).filter(s=>s!==slug);}
const copy={
  "en": {
    "avatar": [
      "AI avatar studio",
      "Compare one authorized speaking character with the same script, voice and target language. Inspect lip sync, pronunciation, likeness and consent before choosing."
    ],
    "video": [
      "AI video generator",
      "Compare the same image or text brief, shot duration, motion and camera direction. Check continuity, resolution, audio, retry costs and export availability."
    ],
    "image": [
      "AI image generator",
      "Compare the same authorized image or prompt across styles and character references. Check identity consistency, details, aspect ratio and editing options."
    ],
    "product-image": [
      "AI product photography",
      "Use the same approved product photo to compare background replacement and lifestyle scenes. Check packaging text, shape, color, shadows and edges; do not present a concept as a real product photo."
    ],
    "cost": "Check the selected model, output format, credits and current Studio availability. A monthly managed creative service is not equivalent to a self-serve model subscription.",
    "related": "Compare tools for this workflow",
    "more": "English page"
  },
  "tr": {
    "avatar": [
      "Yapay zekâ avatar stüdyosu",
      "Aynı metin, ses ve hedef dille izinli bir konuşan karakteri karşılaştırın. Dudak senkronu, telaffuz, yüz tutarlılığı ve kullanım iznini kontrol edin."
    ],
    "video": [
      "Yapay zekâ video üretici",
      "Aynı metin veya fotoğrafı, sahne süresini, hareketi ve kamera yönünü kullanın. Sürekliliği, çözünürlüğü, sesi, tekrar deneme maliyetini ve teslimatı kontrol edin."
    ],
    "image": [
      "Yapay zekâ görsel oluşturucu",
      "Aynı izinli görseli veya metni farklı tarz ve karakter referanslarıyla deneyin. Kimlik tutarlılığını, ayrıntıları, kadrajı ve düzenleme seçeneklerini inceleyin."
    ],
    "product-image": [
      "Yapay zekâ ürün fotoğrafı",
      "Aynı onaylı ürün fotoğrafıyla arka plan ve ortam değiştirme seçeneklerini karşılaştırın. Ambalaj yazısını, şekli, rengi, gölgeleri ve kenarları koruyun; konsepti gerçek çekim gibi sunmayın."
    ],
    "cost": "Seçilen modeli, çıktı biçimini, krediyi ve Studio'daki güncel erişimi kontrol edin. Aylık kreatif hizmet paketi, bireysel model aboneliğiyle aynı değildir.",
    "related": "Bu iş akışına uygun araçları karşılaştır",
    "more": "İngilizce sayfa"
  },
  "de": {
    "avatar": [
      "KI-Avatar-Generator",
      "Vergleichen Sie dieselbe autorisierte sprechende Figur mit identischem Text, Stimme und Zielsprache. Prüfen Sie Lippensynchronität, Aussprache, Ähnlichkeit und Einwilligung."
    ],
    "video": [
      "KI-Video-Generator",
      "Nutzen Sie dieselbe Bild- oder Textvorlage, Dauer und Kameraführung. Prüfen Sie Kontinuität, Auflösung, Ton, Wiederholungskosten und Export."
    ],
    "image": [
      "KI-Bildgenerator",
      "Vergleichen Sie dieselbe autorisierte Vorlage mit verschiedenen Stilen und Figurenreferenzen. Prüfen Sie Identität, Details, Bildformat und Bearbeitung."
    ],
    "product-image": [
      "KI-Produktfotos",
      "Vergleichen Sie mit demselben freigegebenen Produktfoto Hintergrundwechsel und neue Umgebungen. Prüfen Sie Verpackungstext, Form, Farbe, Schatten und Kanten; ein Konzept ist kein reales Produktfoto."
    ],
    "cost": "Prüfen Sie Modell, Ausgabeformat, Credits und aktuelle Studio-Verfügbarkeit. Ein betreutes monatliches Kreativpaket ist kein gleichwertiges Modellabo.",
    "related": "Werkzeuge für diesen Ablauf vergleichen",
    "more": "Englische Seite"
  },
  "fr": {
    "avatar": [
      "Générateur d’avatar IA",
      "Comparez le même personnage autorisé avec le même texte, la même voix et la même langue. Vérifiez la synchronisation labiale, la prononciation, la ressemblance et le consentement."
    ],
    "video": [
      "Générateur vidéo IA",
      "Utilisez la même image ou consigne, la même durée et les mêmes mouvements de caméra. Vérifiez la continuité, la résolution, le son, les coûts de reprise et l’export."
    ],
    "image": [
      "Générateur d’images IA",
      "Comparez la même référence autorisée dans différents styles et avec des références de personnages. Vérifiez l’identité, les détails, le cadrage et les retouches."
    ],
    "product-image": [
      "Photo produit IA",
      "Comparez les changements de fond et de décor avec la même photo produit approuvée. Vérifiez le texte de l’emballage, la forme, la couleur, les ombres et les contours ; un concept n’est pas une photo réelle."
    ],
    "cost": "Vérifiez le modèle, le format, les crédits et la disponibilité dans Studio. Un forfait créatif mensuel accompagné n’est pas équivalent à un abonnement à un modèle.",
    "related": "Comparer les outils de ce flux de travail",
    "more": "Page en anglais"
  },
  "es": {
    "avatar": [
      "Generador de avatares IA",
      "Compara el mismo personaje autorizado con el mismo guion, voz e idioma. Comprueba la sincronización labial, pronunciación, parecido y consentimiento."
    ],
    "video": [
      "Generador de vídeos IA",
      "Usa la misma imagen o instrucción, duración y movimiento de cámara. Comprueba continuidad, resolución, sonido, coste de reintentos y exportación."
    ],
    "image": [
      "Generador de imágenes IA",
      "Compara la misma referencia autorizada en distintos estilos y con referencias de personajes. Revisa identidad, detalles, encuadre y edición."
    ],
    "product-image": [
      "Fotografía de producto IA",
      "Compara cambios de fondo y entornos con la misma foto autorizada. Revisa texto del envase, forma, color, sombras y bordes; no presentes un concepto como fotografía real."
    ],
    "cost": "Comprueba modelo, formato, créditos y disponibilidad actual en Studio. Un paquete creativo mensual gestionado no equivale a una suscripción individual al modelo.",
    "related": "Compara herramientas para este flujo",
    "more": "Página en inglés"
  },
  "zh": {
    "avatar": [
      "AI 数字人生成器",
      "使用同一获授权角色、脚本、声音和目标语言进行比较，检查口型同步、发音、形象一致性及授权。"
    ],
    "video": [
      "AI 视频生成器",
      "使用相同图片或文字、片段时长和镜头方向，检查连贯性、分辨率、声音、重试费用及导出。"
    ],
    "image": [
      "AI 图片生成器",
      "使用同一获授权参考图或提示词比较不同风格和角色参考，检查身份一致性、细节、画幅与编辑选项。"
    ],
    "product-image": [
      "AI 商品摄影",
      "使用同一获授权商品照片比较换背景和场景效果。核对包装文字、形状、颜色、阴影和边缘，不要将概念图当成真实照片。"
    ],
    "cost": "请确认所选模型、输出格式、积分及 Studio 当前可用性。月度创意服务套餐不等同于自助模型订阅。",
    "related": "比较此工作流程的工具",
    "more": "英文页面"
  },
  "ar": {
    "avatar": [
      "مولد الأفاتار بالذكاء الاصطناعي",
      "قارن الشخصية المصرح بها بالنص والصوت واللغة نفسها. تحقق من مزامنة الشفاه والنطق وثبات الملامح والموافقة."
    ],
    "video": [
      "مولد الفيديو بالذكاء الاصطناعي",
      "استخدم الصورة أو النص نفسه والمدة وحركة الكاميرا ذاتها. تحقق من الاتساق والدقة والصوت وتكلفة المحاولات والتصدير."
    ],
    "image": [
      "مولد الصور بالذكاء الاصطناعي",
      "قارن المرجع المصرح به نفسه بأساليب ومراجع شخصيات مختلفة. تحقق من اتساق الهوية والتفاصيل والأبعاد وخيارات التحرير."
    ],
    "product-image": [
      "تصوير المنتجات بالذكاء الاصطناعي",
      "قارن تغيير الخلفية والمشهد باستخدام صورة المنتج المصرح بها نفسها. تحقق من نص العبوة والشكل واللون والظلال والحواف؛ لا تعرض التصور كصورة حقيقية."
    ],
    "cost": "تحقق من النموذج والصيغة والأرصدة والتوفر الحالي في Studio. باقة الخدمات الإبداعية الشهرية ليست اشتراكاً ذاتياً في النموذج.",
    "related": "قارن أدوات سير العمل هذا",
    "more": "صفحة باللغة الإنجليزية"
  },
  "nl": {
    "avatar": [
      "AI-avatar generator",
      "Vergelijk hetzelfde geautoriseerde sprekende personage met hetzelfde script, dezelfde stem en taal. Controleer lipsynchronisatie, uitspraak, gelijkenis en toestemming."
    ],
    "video": [
      "AI-videogenerator",
      "Gebruik dezelfde afbeelding of tekst, duur en camerabeweging. Controleer continuïteit, resolutie, geluid, kosten van nieuwe pogingen en export."
    ],
    "image": [
      "AI-beeldgenerator",
      "Vergelijk dezelfde toegestane referentie met andere stijlen en personages. Controleer identiteit, details, beeldverhouding en bewerkingsopties."
    ],
    "product-image": [
      "AI-productfotografie",
      "Vergelijk achtergrond- en omgevingswissels met dezelfde goedgekeurde productfoto. Controleer tekst, vorm, kleur, schaduwen en randen; presenteer concepten niet als echte foto's."
    ],
    "cost": "Controleer model, formaat, credits en beschikbaarheid in Studio. Een maandelijks creatief dienstenpakket is geen gelijkwaardig zelfbedieningsabonnement.",
    "related": "Vergelijk tools voor deze workflow",
    "more": "Engelstalige pagina"
  },
  "it": {
    "avatar": [
      "Generatore di avatar IA",
      "Confronta lo stesso personaggio autorizzato con identici testo, voce e lingua. Verifica sincronizzazione labiale, pronuncia, somiglianza e consenso."
    ],
    "video": [
      "Generatore video IA",
      "Usa la stessa immagine o istruzione, durata e movimento di camera. Verifica continuità, risoluzione, audio, costi dei tentativi ed esportazione."
    ],
    "image": [
      "Generatore immagini IA",
      "Confronta lo stesso riferimento autorizzato in vari stili e con riferimenti di personaggi. Verifica identità, dettagli, formato e modifica."
    ],
    "product-image": [
      "Fotografia prodotto IA",
      "Confronta cambi di sfondo e ambientazione con la stessa foto approvata. Verifica testo della confezione, forma, colore, ombre e bordi; non presentare il concept come foto reale."
    ],
    "cost": "Verifica modello, formato, crediti e disponibilità in Studio. Un pacchetto creativo mensile gestito non equivale a un abbonamento self-service al modello.",
    "related": "Confronta gli strumenti per questo flusso",
    "more": "Pagina in inglese"
  },
  "el": {
    "avatar": [
      "Δημιουργία avatar με AI",
      "Συγκρίνετε τον ίδιο εγκεκριμένο χαρακτήρα με ίδιο κείμενο, φωνή και γλώσσα. Ελέγξτε συγχρονισμό χειλιών, προφορά, ομοιότητα και συναίνεση."
    ],
    "video": [
      "Δημιουργία βίντεο με AI",
      "Χρησιμοποιήστε ίδια εικόνα ή κείμενο, διάρκεια και κίνηση κάμερας. Ελέγξτε συνέχεια, ανάλυση, ήχο, κόστος επανάληψης και εξαγωγή."
    ],
    "image": [
      "Δημιουργία εικόνων με AI",
      "Συγκρίνετε την ίδια εγκεκριμένη αναφορά με διαφορετικά στιλ και χαρακτήρες. Ελέγξτε ταυτότητα, λεπτομέρειες, κάδρο και επεξεργασία."
    ],
    "product-image": [
      "Φωτογραφία προϊόντων με AI",
      "Συγκρίνετε αλλαγές φόντου και περιβάλλοντος με την ίδια εγκεκριμένη φωτογραφία. Ελέγξτε κείμενο συσκευασίας, σχήμα, χρώμα, σκιές και άκρα· μια ιδέα δεν είναι πραγματική φωτογραφία."
    ],
    "cost": "Ελέγξτε μοντέλο, μορφή, πιστώσεις και διαθεσιμότητα στο Studio. Ένα μηνιαίο πακέτο δημιουργικών υπηρεσιών δεν ισοδυναμεί με συνδρομή μοντέλου.",
    "related": "Συγκρίνετε εργαλεία για αυτή τη ροή",
    "more": "Αγγλική σελίδα"
  },
  "ro": {
    "avatar": [
      "Generator de avatare AI",
      "Compară același personaj autorizat cu același text, voce și limbă. Verifică sincronizarea buzelor, pronunția, asemănarea și consimțământul."
    ],
    "video": [
      "Generator video AI",
      "Folosește aceeași imagine sau instrucțiune, durată și mișcare a camerei. Verifică continuitatea, rezoluția, sunetul, costul reluărilor și exportul."
    ],
    "image": [
      "Generator de imagini AI",
      "Compară aceeași referință autorizată în stiluri diferite și cu referințe de personaje. Verifică identitatea, detaliile, cadrul și editarea."
    ],
    "product-image": [
      "Fotografie de produs AI",
      "Compară schimbările de fundal și decor folosind aceeași fotografie aprobată. Verifică textul ambalajului, forma, culoarea, umbrele și marginile; un concept nu este o fotografie reală."
    ],
    "cost": "Verifică modelul, formatul, creditele și disponibilitatea în Studio. Un pachet lunar de servicii creative nu este echivalent cu un abonament individual la model.",
    "related": "Compară instrumente pentru acest flux",
    "more": "Pagină în engleză"
  },
  "az": {
    "avatar": [
      "Süni intellekt avatar generatoru",
      "Eyni icazəli danışan personajı eyni mətn, səs və dillə müqayisə edin. Dodaq sinxronunu, tələffüzü, görünüşü və razılığı yoxlayın."
    ],
    "video": [
      "Süni intellekt video generatoru",
      "Eyni şəkil və ya mətni, müddəti və kamera hərəkətini istifadə edin. Davamlılığı, ayırdetməni, səsi, təkrar sınaq xərcini və ixracı yoxlayın."
    ],
    "image": [
      "Süni intellekt şəkil generatoru",
      "Eyni icazəli istinadı müxtəlif üslub və personajlarla müqayisə edin. Kimlik ardıcıllığını, detalları, kadrı və redaktəni yoxlayın."
    ],
    "product-image": [
      "Süni intellekt məhsul fotoqrafiyası",
      "Eyni təsdiqlənmiş məhsul fotosu ilə fon və mühit dəyişikliklərini müqayisə edin. Qablaşdırma yazısını, formanı, rəngi, kölgələri və kənarları yoxlayın; konsepti real foto kimi təqdim etməyin."
    ],
    "cost": "Modeli, çıxış formatını, kreditləri və Studio-da cari mövcudluğu yoxlayın. Aylıq kreatif xidmət paketi özünəxidmət model abunəsinə bərabər deyil.",
    "related": "Bu iş axınına uyğun alətləri müqayisə edin",
    "more": "İngiliscə səhifə"
  }
} as const;
export type WorkflowLocale=keyof typeof copy;
export type SelfServeGroup="shopify-video"|"avatar"|"video"|"video-edit"|"image"|"product-image"|"brand-design"|"voice"|"marketing-copy"|"site-builder";
export function selfServeGroup(slug:string):SelfServeGroup|undefined{const group=comparisonGroup(slug);return group==="shopify-video"||group==="avatar"||group==="video"||group==="video-edit"||group==="image"||group==="product-image"||group==="brand-design"||group==="voice"||group==="marketing-copy"||group==="site-builder"?group:undefined;}
export function workflowCopy(locale:WorkflowLocale,slug:string){const group=selfServeGroup(slug);if(!group)return undefined;const [label,fit]=group==="shopify-video"?shopifyWorkflowCopy(locale):group==="video-edit"?editorWorkflowCopy[locale]:group==="brand-design"||group==="voice"||group==="marketing-copy"||group==="site-builder"?otherWorkflowCopy[locale][group]:copy[locale][group];return {group,label,fit,cost:copy[locale].cost,more:copy[locale].more};}
export function workflowRelatedLabel(locale:WorkflowLocale){return copy[locale].related;}
