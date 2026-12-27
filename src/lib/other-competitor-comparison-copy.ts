// Selection criteria reviewed against official product documentation on 2026-12-28.
// Do not equate a project preview, plan, or creative brief with a commercially available deliverable.
import type {AlternativePage} from "./alternative-pages";
export const otherComparisonSlugs=["canva-alternative","elevenlabs-alternative","jasper-ai-alternative","wix-ai-alternative","framer-ai-alternative","durable-ai-alternative"] as const;
const sources=["https://www.canva.com/help/brand-kit-best-practices/","https://elevenlabs.io/text-to-speech","https://www.jasper.ai/solutions/campaigns","https://www.wix.com/ai-website-builder","https://www.framer.com/solutions/ai-website-builder/","https://durable.com/ai-website-builder"] as const;
const copy={
  "en": [
    [
      "Brand kits, editable templates and visual design",
      "Apply the same approved logo, palette and typography to a social graphic and a product flyer in Canva. Review contrast, brand consistency, editability and asset licenses for each export."
    ],
    [
      "Text-to-speech and authorized voice cloning",
      "Compare narration of the same script using ElevenLabs with a licensed voice. Listen for pronunciation, pacing and consistency across sentences; check consent, permitted uses, audio formats and plan limits."
    ],
    [
      "Brand-voice-aware marketing and campaign content",
      "Give Jasper one approved product brief and brand writing sample. Compare a landing-page headline and an email subject line; verify product claims, tone and localization before publication."
    ],
    [
      "AI-assisted website generation, visual editing and hosting",
      "Describe a small business with the same services and contact information in Wix. Test mobile layouts, navigation, contact forms and ownership of the domain; compare publishing and export requirements separately."
    ],
    [
      "Responsive visual website design with AI and editable canvas",
      "Build a sample portfolio in Framer with the same sections and assets. Check breakpoints, typography, CMS needs, SEO metadata and what is required to publish or move the project."
    ],
    [
      "AI-generated small-business websites with service pages and brand assets",
      "Describe a local service business in Durable and review its proposed pages, contact details and mobile layout. Verify every generated business claim, search settings and domain/hosting terms before launch."
    ]
  ],
  "tr": [
    [
      "Marka kiti, düzenlenebilir şablonlar ve görsel tasarım",
      "Canva’da aynı onaylı logo, renk paleti ve tipografiyle sosyal medya görseli ve ürün broşürü hazırlayın. Kontrastı, marka tutarlılığını, düzenlenebilirliği ve görsel kullanım haklarını inceleyin."
    ],
    [
      "Metinden sese dönüştürme ve izinli ses klonlama",
      "ElevenLabs’te aynı metni lisanslı bir sesle seslendirin. Telaffuzu, tempoyu ve cümleler arası tutarlılığı dinleyin; izinleri, ticari kullanım şartlarını, ses biçimlerini ve paket limitlerini kontrol edin."
    ],
    [
      "Marka diline uygun pazarlama ve kampanya içeriği",
      "Jasper’a aynı onaylı ürün briefini ve marka yazı örneğini verin. Açılış sayfası başlığı ile e-posta konu satırını karşılaştırın; yayımlamadan önce iddiaları, üslubu ve yerelleştirmeyi doğrulayın."
    ],
    [
      "Yapay zekâyla web sitesi oluşturma, görsel düzenleme ve barındırma",
      "Wix’te aynı hizmet ve iletişim bilgileriyle küçük işletme sitesi planlayın. Mobil görünümü, menüleri, iletişim formlarını ve alan adı sahipliğini test edin; yayınlama ve dışa aktarma koşullarını ayrı karşılaştırın."
    ],
    [
      "Yapay zekâ ve düzenlenebilir tuval ile duyarlı web tasarımı",
      "Framer’da aynı bölümler ve görsellerle örnek portföy oluşturun. Ekran boyutlarına uyumu, tipografiyi, CMS ihtiyacını, SEO etiketlerini ve yayınlama ya da taşıma koşullarını kontrol edin."
    ],
    [
      "Küçük işletmeler için yapay zekâ sitesi ve hizmet sayfaları",
      "Durable’da yerel hizmet işletmesini tanımlayın; önerilen sayfaları, iletişim bilgilerini ve mobil yerleşimi inceleyin. Yayından önce oluşturulan işletme iddialarını, arama ayarlarını ve alan adı/barındırma şartlarını doğrulayın."
    ]
  ],
  "de": [
    [
      "Brand Kits, bearbeitbare Vorlagen und visuelle Gestaltung",
      "Nutzen Sie in Canva dasselbe freigegebene Logo, dieselbe Palette und Typografie für einen Social-Media-Entwurf und einen Produktflyer. Prüfen Sie Kontrast, Konsistenz, Bearbeitbarkeit und Medienrechte."
    ],
    [
      "Text-to-Speech und autorisiertes Stimmenklonen",
      "Lassen Sie dasselbe Skript mit einer lizenzierten ElevenLabs-Stimme sprechen. Prüfen Sie Aussprache, Tempo, Konsistenz, Einwilligung, Nutzungsrechte, Audioformate und Tarifgrenzen."
    ],
    [
      "Marketing- und Kampagneninhalte im Markenton",
      "Geben Sie Jasper dasselbe freigegebene Produktbriefing und ein Textbeispiel der Marke. Vergleichen Sie Landingpage-Titel und E-Mail-Betreff; prüfen Sie Aussagen, Ton und Lokalisierung vor Veröffentlichung."
    ],
    [
      "KI-Website-Erstellung, visuelle Bearbeitung und Hosting",
      "Planen Sie in Wix eine Kleinunternehmensseite mit identischen Leistungen und Kontaktdaten. Testen Sie mobile Ansicht, Navigation, Formulare und Domaininhaberschaft; trennen Sie Veröffentlichung und Export."
    ],
    [
      "Responsives KI-Webdesign mit bearbeitbarer Designfläche",
      "Erstellen Sie in Framer ein Beispielportfolio mit denselben Abschnitten und Medien. Prüfen Sie Breakpoints, Typografie, CMS-Anforderungen, SEO-Metadaten und Bedingungen für Veröffentlichung oder Umzug."
    ],
    [
      "KI-Websites für Kleinunternehmen mit Leistungsseiten",
      "Beschreiben Sie in Durable einen lokalen Dienstleister. Prüfen Sie vorgeschlagene Seiten, Kontakte, mobile Darstellung, generierte Geschäftsaussagen, Sucheinstellungen und Domain- sowie Hostingbedingungen."
    ]
  ],
  "fr": [
    [
      "Kits de marque, modèles modifiables et création visuelle",
      "Dans Canva, appliquez le même logo, les mêmes couleurs et la même typographie approuvés à un visuel social et un prospectus produit. Vérifiez contraste, cohérence, facilité de modification et droits des médias."
    ],
    [
      "Synthèse vocale et clonage de voix autorisé",
      "Faites lire le même script par une voix ElevenLabs sous licence. Écoutez prononciation, rythme et cohérence ; contrôlez consentement, usages autorisés, formats audio et limites du forfait."
    ],
    [
      "Contenu marketing et campagnes dans la voix de marque",
      "Donnez à Jasper le même brief produit approuvé et un exemple rédactionnel de la marque. Comparez un titre de page et un objet d’e-mail ; vérifiez les affirmations, le ton et la localisation."
    ],
    [
      "Création de sites assistée par IA, édition visuelle et hébergement",
      "Dans Wix, préparez un site de petite entreprise avec les mêmes services et contacts. Testez navigation, affichage mobile, formulaires et propriété du domaine ; comparez publication et export séparément."
    ],
    [
      "Webdesign responsive avec IA et canevas modifiable",
      "Dans Framer, créez un portfolio exemple avec les mêmes sections et médias. Vérifiez points de rupture, typographie, CMS, métadonnées SEO et modalités de publication ou de transfert."
    ],
    [
      "Sites IA pour petites entreprises avec pages de services",
      "Décrivez dans Durable une entreprise de services locale. Examinez pages, coordonnées, affichage mobile, affirmations générées, paramètres de recherche et conditions de domaine et d’hébergement."
    ]
  ],
  "es": [
    [
      "Kits de marca, plantillas editables y diseño visual",
      "Aplica en Canva el mismo logotipo, paleta y tipografía aprobados a un gráfico social y un folleto de producto. Revisa contraste, coherencia, edición y licencias de los recursos."
    ],
    [
      "Texto a voz y clonación de voz autorizada",
      "Narra el mismo guion con una voz licenciada de ElevenLabs. Escucha pronunciación, ritmo y coherencia; revisa consentimiento, derechos, formatos de audio y límites del plan."
    ],
    [
      "Contenido de marketing y campañas con voz de marca",
      "Da a Jasper el mismo brief aprobado y una muestra de escritura de la marca. Compara el titular de una página y el asunto de un correo; verifica afirmaciones, tono y localización."
    ],
    [
      "Creación web con IA, edición visual y alojamiento",
      "Prepara en Wix un sitio de pequeña empresa con los mismos servicios y contacto. Prueba navegación, versión móvil, formularios y propiedad del dominio; separa publicación y exportación."
    ],
    [
      "Diseño web adaptable con IA y lienzo editable",
      "Crea en Framer un portafolio con las mismas secciones y recursos. Revisa puntos de ruptura, tipografía, CMS, metadatos SEO y requisitos de publicación o traslado."
    ],
    [
      "Sitios IA para pequeñas empresas con páginas de servicios",
      "Describe en Durable una empresa local de servicios. Revisa páginas propuestas, contactos, versión móvil, afirmaciones generadas, ajustes de búsqueda y condiciones del dominio y alojamiento."
    ]
  ],
  "zh": [
    [
      "品牌套件、可编辑模板与视觉设计",
      "在 Canva 中使用同一获授权标志、配色和字体制作社交图以及商品宣传页。核对对比度、品牌一致性、可编辑性及素材授权。"
    ],
    [
      "文本转语音与获授权的声音克隆",
      "使用 ElevenLabs 的授权声音朗读同一脚本。检查发音、语速及句间一致性，同时核对同意、使用权、音频格式和套餐限制。"
    ],
    [
      "遵循品牌语调的营销和活动内容",
      "为 Jasper 提供同一获批准商品简报和品牌文案样本。比较落地页标题和邮件主题，发布前核实商品声明、语调和本地化。"
    ],
    [
      "AI 网站生成、可视化编辑与托管",
      "在 Wix 中用相同服务和联系信息规划小企业网站。测试移动布局、导航、表单及域名归属，并分别比较发布与导出要求。"
    ],
    [
      "AI 响应式网页设计与可编辑画布",
      "在 Framer 中使用相同栏目和素材建立示例作品集。核对断点、排版、CMS 需求、SEO 元数据以及发布或迁移条件。"
    ],
    [
      "面向小企业的 AI 网站与服务页面",
      "在 Durable 中描述一家本地服务企业，检查建议页面、联系方式和移动布局。上线前核实生成的业务声明、搜索设置、域名与托管条款。"
    ]
  ],
  "ar": [
    [
      "أدوات هوية العلامة والقوالب القابلة للتحرير والتصميم البصري",
      "في Canva استخدم الشعار والألوان والخطوط المعتمدة نفسها لتصميم منشور اجتماعي ونشرة منتج. تحقق من التباين واتساق العلامة وقابلية التحرير وتراخيص الوسائط."
    ],
    [
      "تحويل النص إلى كلام واستنساخ الصوت المصرح به",
      "استخدم صوتاً مرخصاً من ElevenLabs لقراءة النص نفسه. تحقق من النطق والإيقاع والاتساق، ومن الموافقة وحقوق الاستخدام وصيغ الصوت وحدود الباقة."
    ],
    [
      "محتوى تسويقي وحملات بنبرة العلامة التجارية",
      "قدّم إلى Jasper موجز المنتج المعتمد نفسه وعينة من كتابة العلامة. قارن عنوان صفحة الهبوط وموضوع البريد؛ تحقق من الادعاءات والنبرة والتوطين قبل النشر."
    ],
    [
      "إنشاء مواقع بالذكاء الاصطناعي وتحرير بصري واستضافة",
      "في Wix خطط لموقع شركة صغيرة بالخدمات ومعلومات الاتصال نفسها. اختبر عرض الهاتف والتنقل والنماذج وملكية النطاق؛ قارن متطلبات النشر والتصدير بصورة منفصلة."
    ],
    [
      "تصميم مواقع متجاوبة بالذكاء الاصطناعي ولوحة قابلة للتحرير",
      "في Framer أنشئ معرض أعمال بالأقسام والوسائط نفسها. تحقق من نقاط العرض والخطوط ونظام إدارة المحتوى وبيانات SEO وشروط النشر أو النقل."
    ],
    [
      "مواقع بالذكاء الاصطناعي للشركات الصغيرة وصفحات الخدمات",
      "صف في Durable شركة خدمات محلية وراجع الصفحات المقترحة والاتصال وعرض الهاتف. تحقق من الادعاءات وإعدادات البحث وشروط النطاق والاستضافة قبل الإطلاق."
    ]
  ],
  "nl": [
    [
      "Merksets, bewerkbare sjablonen en visueel ontwerp",
      "Gebruik in Canva hetzelfde goedgekeurde logo, kleurenpalet en lettertype voor een sociale afbeelding en productflyer. Controleer contrast, merkconsistentie, bewerkbaarheid en licenties."
    ],
    [
      "Tekst-naar-spraak en geautoriseerd stemklonen",
      "Laat dezelfde tekst inspreken met een gelicentieerde ElevenLabs-stem. Controleer uitspraak, tempo, consistentie, toestemming, gebruiksrechten, audioformaten en abonnementsgrenzen."
    ],
    [
      "Marketing- en campagnecontent in de merkstem",
      "Geef Jasper dezelfde goedgekeurde productbriefing en schrijfvoorbeeld. Vergelijk een landingspaginakop en e-mailonderwerp; controleer beweringen, toon en lokalisatie vóór publicatie."
    ],
    [
      "AI-websites, visuele bewerking en hosting",
      "Plan in Wix een bedrijfswebsite met dezelfde diensten en contactgegevens. Test mobiele weergave, navigatie, formulieren en domeineigendom; vergelijk publicatie en export afzonderlijk."
    ],
    [
      "Responsief AI-webdesign met bewerkbaar canvas",
      "Maak in Framer een voorbeeldportfolio met dezelfde secties en media. Controleer breekpunten, typografie, CMS, SEO-metadata en voorwaarden voor publicatie of migratie."
    ],
    [
      "AI-websites voor kleine bedrijven met dienstenpagina’s",
      "Beschrijf in Durable een lokaal dienstverlenend bedrijf. Controleer voorgestelde pagina’s, contacten, mobiele indeling, claims, zoekinstellingen en domein- en hostingvoorwaarden."
    ]
  ],
  "it": [
    [
      "Kit del marchio, modelli modificabili e design visivo",
      "In Canva usa lo stesso logo, palette e tipografia approvati per una grafica social e un volantino. Verifica contrasto, coerenza, modificabilità e licenze delle risorse."
    ],
    [
      "Sintesi vocale e clonazione della voce autorizzata",
      "Fai leggere lo stesso copione con una voce ElevenLabs autorizzata. Controlla pronuncia, ritmo, coerenza, consenso, diritti d’uso, formati audio e limiti del piano."
    ],
    [
      "Marketing e campagne in linea con la voce del marchio",
      "Fornisci a Jasper lo stesso brief approvato e un esempio di scrittura. Confronta il titolo di una landing page e l’oggetto di un’e-mail; verifica affermazioni, tono e localizzazione."
    ],
    [
      "Creazione siti con IA, modifica visuale e hosting",
      "In Wix progetta un sito aziendale con gli stessi servizi e contatti. Testa visualizzazione mobile, navigazione, moduli e proprietà del dominio; confronta pubblicazione ed esportazione a parte."
    ],
    [
      "Web design responsive con IA e canvas modificabile",
      "In Framer crea un portfolio con le stesse sezioni e risorse. Verifica breakpoint, tipografia, CMS, metadati SEO e condizioni per pubblicazione o migrazione."
    ],
    [
      "Siti IA per piccole imprese con pagine dei servizi",
      "Descrivi in Durable un’impresa locale di servizi. Controlla pagine proposte, contatti, layout mobile, affermazioni, impostazioni di ricerca e condizioni di dominio e hosting."
    ]
  ],
  "el": [
    [
      "Σετ εταιρικής ταυτότητας, επεξεργάσιμα πρότυπα και οπτικός σχεδιασμός",
      "Στο Canva χρησιμοποιήστε το ίδιο εγκεκριμένο λογότυπο, χρώματα και γραμματοσειρές για κοινωνικό γραφικό και φυλλάδιο. Ελέγξτε αντίθεση, συνέπεια, δυνατότητα επεξεργασίας και άδειες υλικού."
    ],
    [
      "Μετατροπή κειμένου σε ομιλία και εξουσιοδοτημένη κλωνοποίηση φωνής",
      "Χρησιμοποιήστε αδειοδοτημένη φωνή ElevenLabs για το ίδιο σενάριο. Ελέγξτε προφορά, ρυθμό, συνέπεια, συγκατάθεση, δικαιώματα, μορφές ήχου και όρια πακέτου."
    ],
    [
      "Περιεχόμενο μάρκετινγκ και καμπανιών με εταιρικό ύφος",
      "Δώστε στο Jasper το ίδιο εγκεκριμένο brief και δείγμα γραφής. Συγκρίνετε τίτλο σελίδας και θέμα email· ελέγξτε ισχυρισμούς, ύφος και τοπική προσαρμογή πριν τη δημοσίευση."
    ],
    [
      "Δημιουργία ιστοτόπων με AI, οπτική επεξεργασία και φιλοξενία",
      "Στο Wix σχεδιάστε εταιρικό ιστότοπο με ίδιες υπηρεσίες και στοιχεία επικοινωνίας. Ελέγξτε κινητή προβολή, πλοήγηση, φόρμες και ιδιοκτησία domain· συγκρίνετε δημοσίευση και εξαγωγή χωριστά."
    ],
    [
      "Αποκριτικός σχεδιασμός ιστοτόπων με AI και επεξεργάσιμο καμβά",
      "Στο Framer δημιουργήστε χαρτοφυλάκιο με ίδιες ενότητες και υλικό. Ελέγξτε σημεία αλλαγής διάταξης, τυπογραφία, CMS, μεταδεδομένα SEO και όρους δημοσίευσης ή μεταφοράς."
    ],
    [
      "Ιστότοποι AI για μικρές επιχειρήσεις με σελίδες υπηρεσιών",
      "Περιγράψτε στο Durable μια τοπική επιχείρηση υπηρεσιών. Ελέγξτε προτεινόμενες σελίδες, επικοινωνία, κινητή διάταξη, ισχυρισμούς, ρυθμίσεις αναζήτησης και όρους domain και φιλοξενίας."
    ]
  ],
  "ro": [
    [
      "Kituri de brand, șabloane editabile și design vizual",
      "În Canva folosiți același logo, culori și tipografie aprobate pentru o grafică socială și un pliant de produs. Verificați contrastul, coerența, editabilitatea și licențele materialelor."
    ],
    [
      "Sinteză vocală și clonare de voce autorizată",
      "Redați același scenariu cu o voce ElevenLabs licențiată. Verificați pronunția, ritmul, coerența, consimțământul, drepturile de utilizare, formatele audio și limitele planului."
    ],
    [
      "Conținut de marketing și campanii în vocea brandului",
      "Furnizați Jasper același brief aprobat și un exemplu de scriere. Comparați titlul unei pagini și subiectul unui e-mail; verificați afirmațiile, tonul și localizarea."
    ],
    [
      "Creare site-uri cu AI, editare vizuală și găzduire",
      "În Wix planificați un site cu aceleași servicii și contacte. Testați afișarea mobilă, navigarea, formularele și proprietatea domeniului; comparați separat publicarea și exportul."
    ],
    [
      "Design web adaptabil cu AI și spațiu editabil",
      "În Framer creați un portofoliu cu aceleași secțiuni și materiale. Verificați pragurile de afișare, tipografia, CMS, metadatele SEO și condițiile publicării sau migrării."
    ],
    [
      "Site-uri AI pentru întreprinderi mici cu pagini de servicii",
      "Descrieți în Durable o firmă locală de servicii. Verificați paginile propuse, contactele, afișarea mobilă, afirmațiile generate, setările de căutare și condițiile domeniului și găzduirii."
    ]
  ],
  "az": [
    [
      "Brend dəsti, redaktə edilən şablonlar və vizual dizayn",
      "Canva-da eyni təsdiqli loqo, rənglər və şriftlə sosial şəbəkə şəkli və məhsul broşürü hazırlayın. Kontrastı, brend uyğunluğunu, redaktəni və material lisenziyalarını yoxlayın."
    ],
    [
      "Mətnin səsə çevrilməsi və icazəli səs klonlama",
      "Eyni ssenarini lisenziyalı ElevenLabs səsi ilə oxudun. Tələffüzü, tempi, ardıcıllığı, razılığı, istifadə hüquqlarını, səs formatlarını və paket limitlərini yoxlayın."
    ],
    [
      "Brend üslubuna uyğun marketinq və kampaniya məzmunu",
      "Jasper-ə eyni təsdiqli məhsul brifini və yazı nümunəsini verin. Açılış səhifəsinin başlığını və e-poçt mövzusunu müqayisə edin; iddiaları, tonu və lokallaşdırmanı yoxlayın."
    ],
    [
      "AI veb sayt yaratma, vizual redaktə və hostinq",
      "Wix-də eyni xidmət və əlaqə məlumatları ilə biznes saytı planlaşdırın. Mobil görünüşü, naviqasiyanı, formaları və domen sahibliyini yoxlayın; yayım və ixracı ayrı müqayisə edin."
    ],
    [
      "AI ilə responsiv veb dizayn və redaktə olunan kətan",
      "Framer-də eyni bölmələr və materiallarla portfel hazırlayın. Ekran ölçülərinə uyğunluğu, tipoqrafiyanı, CMS-i, SEO metadatasını və yayım və ya köçürmə şərtlərini yoxlayın."
    ],
    [
      "Kiçik bizneslər üçün AI saytları və xidmət səhifələri",
      "Durable-da yerli xidmət biznesini təsvir edin. Təklif olunan səhifələri, əlaqə məlumatlarını, mobil görünüşü, iddiaları, axtarış parametrlərini və domen/hostinq şərtlərini yoxlayın."
    ]
  ]
} as const;
export const otherWorkflowCopy={
  "en": {
    "brand-design": [
      "AI brand kit",
      "Compare the same authorized logo, palette and typography; check consistency, editability, usage rights and export formats."
    ],
    "voice": [
      "AI voice cloning",
      "Use an authorized voice and identical script; verify consent, pronunciation, pacing and output format."
    ],
    "marketing-copy": [
      "AI ecommerce campaign planning",
      "Compare the same approved product brief, audience and channel; verify claims, tone and available deliverables."
    ],
    "site-builder": [
      "AI website builder",
      "Compare the same site brief and mobile layout. Verify navigation, accessibility, form behavior, domain ownership and actual delivery options; do not equate preview with publishing."
    ]
  },
  "tr": {
    "brand-design": [
      "Yapay zekâ marka kiti",
      "Aynı izinli logo, renk ve tipografiyi karşılaştırın; tutarlılığı, düzenlenebilirliği, hakları ve çıktı biçimlerini kontrol edin."
    ],
    "voice": [
      "Yapay zekâ ses klonlama",
      "İzinli ses ve aynı metni kullanın; rızayı, telaffuzu, tempoyu ve çıktı biçimini kontrol edin."
    ],
    "marketing-copy": [
      "Yapay zekâ e-ticaret kampanya planı",
      "Aynı onaylı ürün briefini, hedef kitleyi ve kanalı kullanın; iddiaları, marka dilini ve teslim kapsamını kontrol edin."
    ],
    "site-builder": [
      "Yapay zekâ web sitesi oluşturucu",
      "Aynı site briefini ve mobil yerleşimi karşılaştırın. Menüleri, erişilebilirliği, formları, alan adı sahipliğini ve gerçek teslim seçeneklerini kontrol edin; önizleme yayınlama değildir."
    ]
  },
  "de": {
    "brand-design": [
      "KI-Brand-Kit",
      "Vergleichen Sie freigegebenes Logo, Farben und Typografie; prüfen Sie Konsistenz, Bearbeitung, Rechte und Ausgabeformate."
    ],
    "voice": [
      "KI-Stimmenklonen",
      "Nutzen Sie berechtigte Stimme und identisches Skript; prüfen Sie Einwilligung, Aussprache, Tempo und Ausgabeformat."
    ],
    "marketing-copy": [
      "KI-E-Commerce-Kampagnenplanung",
      "Vergleichen Sie freigegebenes Produktbriefing, Publikum und Kanal; prüfen Sie Aussagen, Ton und verfügbare Ergebnisse."
    ],
    "site-builder": [
      "KI-Website-Builder",
      "Vergleichen Sie Briefing und mobile Darstellung. Prüfen Sie Navigation, Barrierefreiheit, Formulare, Domaininhaberschaft und Lieferung; Vorschau ist keine Veröffentlichung."
    ]
  },
  "fr": {
    "brand-design": [
      "Kit de marque IA",
      "Comparez logo, couleurs et typographie autorisés ; vérifiez cohérence, modification, droits et formats d’export."
    ],
    "voice": [
      "Clonage vocal IA",
      "Utilisez une voix autorisée et le même script ; vérifiez consentement, prononciation, rythme et format."
    ],
    "marketing-copy": [
      "Planification de campagnes e-commerce IA",
      "Comparez brief produit approuvé, public et canal ; contrôlez affirmations, ton et livrables disponibles."
    ],
    "site-builder": [
      "Créateur de sites web IA",
      "Comparez brief et version mobile. Vérifiez navigation, accessibilité, formulaires, domaine et livraison ; une prévisualisation n’est pas une publication."
    ]
  },
  "es": {
    "brand-design": [
      "Kit de marca IA",
      "Compara logotipo, colores y tipografía autorizados; verifica coherencia, edición, derechos y formatos."
    ],
    "voice": [
      "Clonación de voz IA",
      "Usa voz autorizada y el mismo guion; verifica consentimiento, pronunciación, ritmo y formato."
    ],
    "marketing-copy": [
      "Planificación de campañas ecommerce con IA",
      "Compara brief aprobado, público y canal; verifica afirmaciones, tono y entregables."
    ],
    "site-builder": [
      "Creador web IA",
      "Compara el mismo brief y diseño móvil. Verifica navegación, accesibilidad, formularios, dominio y entrega; una vista previa no es publicación."
    ]
  },
  "zh": {
    "brand-design": [
      "AI 品牌套件",
      "比较同一获授权标志、配色和字体；核对一致性、可编辑性、使用权及导出格式。"
    ],
    "voice": [
      "AI 声音克隆",
      "使用获授权声音和相同脚本；核对同意、发音、语速及输出格式。"
    ],
    "marketing-copy": [
      "AI 电商活动规划",
      "比较同一获批准的商品简报、受众和渠道；核实声明、语调和可交付内容。"
    ],
    "site-builder": [
      "AI 网站生成器",
      "比较相同网站简报与移动布局。核对导航、无障碍、表单、域名归属和真实交付选项；预览不等于发布。"
    ]
  },
  "ar": {
    "brand-design": [
      "هوية العلامة بالذكاء الاصطناعي",
      "قارن الشعار والألوان والخطوط المصرح بها؛ تحقق من الاتساق والتحرير والحقوق وصيغ التصدير."
    ],
    "voice": [
      "استنساخ الصوت بالذكاء الاصطناعي",
      "استخدم صوتاً مصرحاً به والنص نفسه؛ تحقق من الموافقة والنطق والإيقاع وصيغة الإخراج."
    ],
    "marketing-copy": [
      "تخطيط حملات التجارة الإلكترونية بالذكاء الاصطناعي",
      "قارن موجز المنتج المعتمد والجمهور والقناة؛ تحقق من الادعاءات والنبرة والتسليمات."
    ],
    "site-builder": [
      "منشئ مواقع بالذكاء الاصطناعي",
      "قارن الموجز وعرض الهاتف. تحقق من التنقل وإمكانية الوصول والنماذج وملكية النطاق والتسليم؛ المعاينة ليست نشراً."
    ]
  },
  "nl": {
    "brand-design": [
      "AI-merkset",
      "Vergelijk hetzelfde toegestane logo, kleuren en lettertype; controleer consistentie, bewerkbaarheid, rechten en export."
    ],
    "voice": [
      "AI-stemklonen",
      "Gebruik een toegestane stem en identiek script; controleer toestemming, uitspraak, tempo en uitvoerformaat."
    ],
    "marketing-copy": [
      "AI-e-commercecampagneplanning",
      "Vergelijk goedgekeurde productbriefing, doelgroep en kanaal; controleer claims, toon en beschikbare resultaten."
    ],
    "site-builder": [
      "AI-websitebouwer",
      "Vergelijk briefing en mobiele lay-out. Controleer navigatie, toegankelijkheid, formulieren, domeineigendom en levering; preview is geen publicatie."
    ]
  },
  "it": {
    "brand-design": [
      "Kit del marchio IA",
      "Confronta logo, colori e tipografia autorizzati; verifica coerenza, modifica, diritti e formati."
    ],
    "voice": [
      "Clonazione vocale IA",
      "Usa voce autorizzata e stesso copione; verifica consenso, pronuncia, ritmo e formato."
    ],
    "marketing-copy": [
      "Pianificazione campagne e-commerce IA",
      "Confronta brief approvato, pubblico e canale; verifica affermazioni, tono e risultati disponibili."
    ],
    "site-builder": [
      "Generatore siti web IA",
      "Confronta brief e layout mobile. Verifica navigazione, accessibilità, moduli, dominio e consegna; anteprima non significa pubblicazione."
    ]
  },
  "el": {
    "brand-design": [
      "Εταιρική ταυτότητα AI",
      "Συγκρίνετε εγκεκριμένο λογότυπο, χρώματα και γραμματοσειρές· ελέγξτε συνέπεια, επεξεργασία, δικαιώματα και μορφές."
    ],
    "voice": [
      "Κλωνοποίηση φωνής AI",
      "Χρησιμοποιήστε εξουσιοδοτημένη φωνή και ίδιο σενάριο· ελέγξτε συναίνεση, προφορά, ρυθμό και μορφή."
    ],
    "marketing-copy": [
      "Σχεδιασμός καμπανιών ηλεκτρονικού εμπορίου AI",
      "Συγκρίνετε εγκεκριμένο brief προϊόντος, κοινό και κανάλι· ελέγξτε ισχυρισμούς, ύφος και παραδοτέα."
    ],
    "site-builder": [
      "Δημιουργός ιστοτόπων AI",
      "Συγκρίνετε brief και κινητή διάταξη. Ελέγξτε πλοήγηση, προσβασιμότητα, φόρμες, domain και παράδοση· η προεπισκόπηση δεν είναι δημοσίευση."
    ]
  },
  "ro": {
    "brand-design": [
      "Kit de brand AI",
      "Comparați logo, culori și tipografie autorizate; verificați coerența, editarea, drepturile și formatele."
    ],
    "voice": [
      "Clonare voce AI",
      "Utilizați voce autorizată și același scenariu; verificați consimțământul, pronunția, ritmul și formatul."
    ],
    "marketing-copy": [
      "Planificarea campaniilor ecommerce cu AI",
      "Comparați brief-ul aprobat, publicul și canalul; verificați afirmațiile, tonul și livrabilele."
    ],
    "site-builder": [
      "Creator site-uri web AI",
      "Comparați brief-ul și afișarea mobilă. Verificați navigarea, accesibilitatea, formularele, domeniul și livrarea; previzualizarea nu este publicare."
    ]
  },
  "az": {
    "brand-design": [
      "AI brend dəsti",
      "Eyni icazəli loqo, rənglər və şriftləri müqayisə edin; uyğunluğu, redaktəni, hüquqları və ixrac formalarını yoxlayın."
    ],
    "voice": [
      "AI səs klonlama",
      "İcazəli səs və eyni ssenarini istifadə edin; razılığı, tələffüzü, tempi və çıxış formatını yoxlayın."
    ],
    "marketing-copy": [
      "AI e-ticarət kampaniya planı",
      "Təsdiqli məhsul brifini, auditoriyanı və kanalı müqayisə edin; iddiaları, tonu və təslim nəticələrini yoxlayın."
    ],
    "site-builder": [
      "AI veb sayt yaradıcısı",
      "Eyni brifi və mobil görünüşü müqayisə edin. Naviqasiyanı, əlçatanlığı, formaları, domen sahibliyini və təslimi yoxlayın; önizləmə yayım deyil."
    ]
  }
} as const;
export const otherComparisonSources=Object.fromEntries(otherComparisonSlugs.map((slug,i)=>[slug,sources[i]]));
export function otherComparisonCopy(locale:keyof typeof copy,slug:string){const i=otherComparisonSlugs.findIndex(s=>s===slug);if(i<0)return undefined;const [focus,body]=copy[locale][i];return {focus,body};}
export function updateEnglishOtherComparison(page:AlternativePage):AlternativePage {
 const local=otherComparisonCopy("en",page.slug);if(!local)return page;
 const kind=page.slug==="canva-alternative"?"Brand Design":page.slug==="elevenlabs-alternative"?"Voice":page.slug==="jasper-ai-alternative"?"Marketing":"Website Creation";
 const title=page.competitor+" vs Crelavo: "+kind+" Comparison";
 const desc="Compare "+page.competitor+" and Crelavo for "+local.focus.toLowerCase()+". Review project requirements, rights and current availability.";
 const fit=page.slug==="canva-alternative"?"Crelavo lists a brand-kit workflow. Confirm currently available asset preparation, formats and usage rights.":page.slug==="elevenlabs-alternative"?"Crelavo lists an authorized voice and audio workflow. Verify supported voices, consent, model access, formats and credits.":page.slug==="jasper-ai-alternative"?"Crelavo lists ecommerce campaign planning and creative workflows. Verify approved product information, actual content types and production availability.":"Crelavo describes a website planning and design-preview workflow. Verify editor access, export and delivery terms; a preview alone does not provide a published hosted site.";
 return {...page,title:page.competitor+" alternative",metaTitle:title,metaDescription:desc,h1:title,summary:local.focus+". "+fit,bestFor:local.focus,competitorFit:local.focus,crelavoFit:fit,h2Sections:[{title:"Evaluate a representative project",body:local.body,bullets:["Use approved project inputs.","Review the selected plan, output requirements and terms."]},{title:"Check the Crelavo workflow",body:fit,bullets:[]}],comparison:[{feature:"Focus",competitor:local.focus,crelavo:fit},{feature:"Project test",competitor:local.body,crelavo:"Check the same brief, assets and actual deliverable."},{feature:"Availability and costs",competitor:"Consult official information for current terms.",crelavo:"Confirm required workflow, available formats, credits and delivery before approval."}],faq:[{question:"Which workflow fits my project?",answer:local.body+" "+fit},{question:"Does an overview guarantee commercial delivery?",answer:"No. Confirm current plan limits, licensed inputs, permitted uses, export and delivery availability separately."}]};
}
