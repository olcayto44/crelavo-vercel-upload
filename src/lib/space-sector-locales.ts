import {sectorIntentTitles} from "./sector-search-intents";
import type {SpaceLanguage} from "./space-design-i18n";
import type {ExpansionLocale} from "./category-expansion-copy";
export type SectorLocale=SpaceLanguage|ExpansionLocale;
export const groups=[
 ["residential",["virtual-staging","apartment","villa","living-room","bedroom","kitchen"]],
 ["hospitality",["restaurant-cafe","hotel"]],
 ["retail",["retail-store","clothing-store","supermarket","showroom"]],
 ["office",["office"]],
 ["services",["beauty-salon","clinic"]],
 ["industrial",["factory","warehouse"]],
 ["education",["school"]],
 ["outdoor",["garden","terrace"]]
] as const;
export const copy:Record<SectorLocale,{title:string;note:string;groups:string[];sectors:string[];levels:string[];levelTitle:string;levelNote:string}>={
 en:{title:"Explore space design by industry",note:"Illustrative images represent each group. Explore its specific space design guides.",groups:["Homes & real estate","Hospitality","Retail","Offices","Service businesses","Industrial spaces","Education","Outdoor spaces"],sectors:["Virtual staging","Apartment","Villa","Living room","Bedroom","Kitchen","Restaurant & café","Hotel","Retail store","Clothing store","Supermarket","Showroom","Office","Beauty salon","Clinic","Factory","Warehouse","Classroom","Garden","Terrace"],levels:["Economy","Mid-range","Luxury","Ultra luxury"],levelTitle:"Compare four furnishing levels",levelNote:"Illustrative furnishing references, not guaranteed production results."},
 tr:{title:"Sektöre göre mekân tasarımı",note:"Görseller ilgili mekân grubunun örnekleridir. Sektör rehberlerini kendi dilinizde inceleyin.",groups:["Konut ve gayrimenkul","Konaklama ve yeme içme","Perakende","Ofisler","Hizmet işletmeleri","Endüstriyel alanlar","Eğitim","Açık alanlar"],sectors:["Sanal döşeme","Daire","Villa","Salon","Yatak odası","Mutfak","Restoran ve kafe","Otel","Perakende mağazası","Giyim mağazası","Süpermarket","Showroom","Ofis","Güzellik salonu","Klinik","Fabrika","Depo","Sınıf","Bahçe","Teras"],levels:["Ekonomik","Orta sınıf","Lüks","Ultra lüks"],levelTitle:"Dört döşeme seviyesini karşılaştır",levelNote:"Örnek döşeme referanslarıdır; garantili üretim sonucu değildir."},
 de:{title:"Raumgestaltung nach Branche",note:"Die Bilder zeigen Beispiele der Raumgruppen. Entdecken Sie die Branchenleitfäden.",groups:["Wohnen & Immobilien","Gastronomie & Hotels","Einzelhandel","Büros","Dienstleistungen","Industrie","Bildung","Außenbereiche"],sectors:["Virtuelles Staging","Wohnung","Villa","Wohnzimmer","Schlafzimmer","Küche","Restaurant & Café","Hotel","Laden","Modegeschäft","Supermarkt","Showroom","Büro","Kosmetiksalon","Klinik","Fabrik","Lager","Klassenzimmer","Garten","Terrasse"],levels:["Economy","Mittelklasse","Luxus","Ultraluxus"],levelTitle:"Vier Ausstattungsniveaus",levelNote:"Illustrative Einrichtungsbeispiele, keine garantierten Ergebnisse."},
 fr:{title:"Aménagement par secteur",note:"Les images illustrent chaque groupe. Explorez les guides par secteur.",groups:["Habitat et immobilier","Hôtellerie et restauration","Commerce","Bureaux","Services","Industrie","Éducation","Extérieurs"],sectors:["Home staging virtuel","Appartement","Villa","Salon","Chambre","Cuisine","Restaurant et café","Hôtel","Magasin","Boutique de vêtements","Supermarché","Showroom","Bureau","Salon de beauté","Clinique","Usine","Entrepôt","Salle de classe","Jardin","Terrasse"],levels:["Économique","Milieu de gamme","Luxe","Ultra luxe"],levelTitle:"Quatre niveaux d’aménagement",levelNote:"Exemples illustratifs, sans garantie de résultat."},
 es:{title:"Diseño de espacios por sector",note:"Las imágenes ilustran cada grupo. Explora las guías por sector.",groups:["Vivienda e inmobiliaria","Hostelería","Comercio","Oficinas","Servicios","Industria","Educación","Exteriores"],sectors:["Home staging virtual","Apartamento","Villa","Salón","Dormitorio","Cocina","Restaurante y café","Hotel","Tienda","Tienda de ropa","Supermercado","Sala de exposición","Oficina","Salón de belleza","Clínica","Fábrica","Almacén","Aula","Jardín","Terraza"],levels:["Económico","Gama media","Lujo","Ultralujo"],levelTitle:"Cuatro niveles de mobiliario",levelNote:"Referencias ilustrativas, no resultados garantizados."},
 ar:{title:"تصميم المساحات حسب القطاع",note:"الصور أمثلة لكل مجموعة. استكشف أدلة القطاعات.",groups:["السكن والعقارات","الضيافة والمطاعم","التجزئة","المكاتب","الخدمات","الصناعة","التعليم","المساحات الخارجية"],sectors:["التأثيث الافتراضي","شقة","فيلا","غرفة معيشة","غرفة نوم","مطبخ","مطعم ومقهى","فندق","متجر","متجر ملابس","سوبرماركت","صالة عرض","مكتب","صالون تجميل","عيادة","مصنع","مستودع","فصل دراسي","حديقة","تراس"],levels:["اقتصادي","متوسط","فاخر","فائق الفخامة"],levelTitle:"أربعة مستويات للتأثيث",levelNote:"أمثلة توضيحية وليست نتائج إنتاج مضمونة."},
 zh:{title:"按行业探索空间设计",note:"图片为各空间类别的示例。浏览各行业设计指南。",groups:["住宅与房地产","酒店与餐饮","零售","办公","服务业","工业空间","教育","户外空间"],sectors:["虚拟布置","公寓","别墅","客厅","卧室","厨房","餐厅与咖啡馆","酒店","零售店","服装店","超市","展厅","办公室","美容院","诊所","工厂","仓库","教室","花园","露台"],levels:["经济型","中档","豪华","超豪华"],levelTitle:"比较四种布置档次",levelNote:"仅为布置参考，不保证生成结果。"},
 nl:{title:"Ruimteontwerp per sector",note:"De afbeeldingen tonen voorbeelden per groep. Bekijk de sectorgidsen.",groups:["Wonen en vastgoed","Horeca","Detailhandel","Kantoren","Dienstverlening","Industrie","Onderwijs","Buitenruimtes"],sectors:["Virtuele woningstyling","Appartement","Villa","Woonkamer","Slaapkamer","Keuken","Restaurant en café","Hotel","Winkel","Kledingwinkel","Supermarkt","Showroom","Kantoor","Schoonheidssalon","Kliniek","Fabriek","Magazijn","Klaslokaal","Tuin","Terras"],levels:["Budget","Middenklasse","Luxe","Ultraluxe"],levelTitle:"Vier inrichtingsniveaus",levelNote:"Illustratieve inrichtingsvoorbeelden, geen gegarandeerde resultaten."},
 it:{title:"Progettazione degli spazi per settore",note:"Le immagini sono esempi di gruppo. Esplora le guide per settore.",groups:["Casa e immobili","Ospitalità","Commercio","Uffici","Servizi","Industria","Istruzione","Spazi esterni"],sectors:["Home staging virtuale","Appartamento","Villa","Soggiorno","Camera da letto","Cucina","Ristorante e caffè","Hotel","Negozio","Negozio di abbigliamento","Supermercato","Showroom","Ufficio","Salone di bellezza","Clinica","Fabbrica","Magazzino","Aula","Giardino","Terrazza"],levels:["Economico","Fascia media","Lusso","Ultra lusso"],levelTitle:"Quattro livelli di arredamento",levelNote:"Esempi illustrativi, non risultati garantiti."},
 el:{title:"Σχεδιασμός χώρων ανά κλάδο",note:"Οι εικόνες είναι παραδείγματα κάθε ομάδας. Δείτε τους οδηγούς ανά κλάδο.",groups:["Κατοικία και ακίνητα","Εστίαση και φιλοξενία","Λιανική","Γραφεία","Υπηρεσίες","Βιομηχανία","Εκπαίδευση","Εξωτερικοί χώροι"],sectors:["Εικονική διακόσμηση","Διαμέρισμα","Βίλα","Σαλόνι","Υπνοδωμάτιο","Κουζίνα","Εστιατόριο και καφέ","Ξενοδοχείο","Κατάστημα","Κατάστημα ρούχων","Σούπερ μάρκετ","Εκθεσιακός χώρος","Γραφείο","Ινστιτούτο αισθητικής","Κλινική","Εργοστάσιο","Αποθήκη","Αίθουσα διδασκαλίας","Κήπος","Βεράντα"],levels:["Οικονομικό","Μεσαίας κατηγορίας","Πολυτελές","Υπερπολυτελές"],levelTitle:"Τέσσερα επίπεδα επίπλωσης",levelNote:"Ενδεικτικά παραδείγματα, όχι εγγυημένα αποτελέσματα."},
 ro:{title:"Design de spații pe sectoare",note:"Imaginile ilustrează fiecare grupă. Explorează ghidurile pe sectoare.",groups:["Locuințe și imobiliare","Ospitalitate","Comerț","Birouri","Servicii","Industrie","Educație","Spații exterioare"],sectors:["Amenajare virtuală","Apartament","Vilă","Living","Dormitor","Bucătărie","Restaurant și cafenea","Hotel","Magazin","Magazin de îmbrăcăminte","Supermarket","Showroom","Birou","Salon de frumusețe","Clinică","Fabrică","Depozit","Sală de clasă","Grădină","Terasă"],levels:["Economic","Mediu","Lux","Ultra lux"],levelTitle:"Patru niveluri de amenajare",levelNote:"Exemple ilustrative, nu rezultate garantate."},
 az:{title:"Sahələr üzrə məkan dizaynı",note:"Şəkillər hər qrup üçün nümunədir. Sektor bələdçilərini araşdırın.",groups:["Yaşayış və əmlak","Qonaqpərvərlik və iaşə","Pərakəndə satış","Ofislər","Xidmətlər","Sənaye","Təhsil","Açıq məkanlar"],sectors:["Virtual mebelləşdirmə","Mənzil","Villa","Qonaq otağı","Yataq otağı","Mətbəx","Restoran və kafe","Otel","Mağaza","Geyim mağazası","Supermarket","Sərgi salonu","Ofis","Gözəllik salonu","Klinika","Fabrik","Anbar","Sinif otağı","Bağ","Teras"],levels:["Ekonom","Orta səviyyə","Lüks","Ultra lüks"],levelTitle:"Dörd mebelləşdirmə səviyyəsi",levelNote:"İllüstrativ nümunələrdir, zəmanətli nəticə deyil."}
};
export const slugs:string[]=groups.flatMap(([,items])=>Array.from<string>(items));

export const sectorLocales = ["en","tr","de","fr","es","zh","ar","nl","it","el","ro","az"] as const;
export const localeNames = {"en":"English","tr":"Türkçe","de":"Deutsch","fr":"Français","es":"Español","zh":"简体中文","ar":"العربية","nl":"Nederlands","it":"Italiano","el":"Ελληνικά","ro":"Română","az":"Azərbaycanca"} as const;
export const labels = {
  "en": [
    "AI space design",
    "Explore the studio preview",
    "How to get started",
    "Upload a photo of the space, choose a style and budget independently, then compare your visual references.",
    "Automatic AI generation and commercial downloads are not yet available. Visual concepts are not architectural or engineering plans.",
    "Related spaces",
    "Languages",
    "AI design"
  ],
  "tr": [
    "Yapay zekâ mekân tasarımı",
    "Stüdyo önizlemesini aç",
    "Nasıl başlanır?",
    "Mekân fotoğrafınızı yükleyin, tarz ve bütçeyi ayrı seçin, görsel referansları karşılaştırın.",
    "Otomatik AI üretimi ve ticari indirmeler henüz açık değil. Görsel konseptler mimari veya mühendislik planı değildir.",
    "İlgili mekânlar",
    "Diller",
    "Yapay zekâ tasarımı"
  ],
  "de": [
    "KI-Raumgestaltung",
    "Studio-Vorschau öffnen",
    "So starten Sie",
    "Laden Sie ein Raumfoto hoch, wählen Sie Stil und Budget getrennt und vergleichen Sie visuelle Referenzen.",
    "Automatische KI-Erstellung und kommerzielle Downloads sind noch nicht verfügbar. Visuelle Konzepte sind keine Bau- oder Ingenieurpläne.",
    "Ähnliche Räume",
    "Sprachen",
    "KI-Design"
  ],
  "fr": [
    "Aménagement IA",
    "Ouvrir l’aperçu du studio",
    "Comment commencer",
    "Importez une photo du lieu, choisissez séparément le style et le budget, puis comparez les références visuelles.",
    "La génération automatique et les téléchargements commerciaux ne sont pas encore disponibles. Les concepts visuels ne sont pas des plans techniques.",
    "Espaces associés",
    "Langues",
    "Aménagement IA"
  ],
  "es": [
    "Diseño de espacios con IA",
    "Abrir vista previa del estudio",
    "Cómo empezar",
    "Sube una foto del espacio, elige el estilo y presupuesto por separado y compara referencias visuales.",
    "La generación automática y las descargas comerciales aún no están disponibles. Los conceptos visuales no son planos técnicos.",
    "Espacios relacionados",
    "Idiomas",
    "Diseño con IA"
  ],
  "zh": [
    "AI 空间设计",
    "打开工作室预览",
    "如何开始",
    "上传空间照片，分别选择风格和预算档次，然后对比视觉参考图。",
    "自动 AI 生成和商业下载尚未开放。视觉概念并非建筑或工程图纸。",
    "相关空间",
    "语言",
    "AI 设计"
  ],
  "ar": [
    "تصميم المساحات بالذكاء الاصطناعي",
    "افتح معاينة الاستوديو",
    "كيفية البدء",
    "ارفع صورة للمكان واختر النمط والميزانية بشكل مستقل ثم قارن المراجع البصرية.",
    "التوليد التلقائي والتنزيلات التجارية غير متاحة بعد. التصورات البصرية ليست مخططات معمارية أو هندسية.",
    "مساحات ذات صلة",
    "اللغات",
    "تصميم بالذكاء الاصطناعي"
  ],
  "nl": [
    "AI-ruimteontwerp",
    "Open de studiovoorvertoning (Engels)",
    "Aan de slag",
    "Upload een foto, kies stijl en budget afzonderlijk en vergelijk visuele referenties.",
    "Automatische AI-generatie en commerciële downloads zijn nog niet beschikbaar. Visuele concepten zijn geen bouwtekeningen.",
    "Verwante ruimtes",
    "Talen",
    "AI-ontwerp"
  ],
  "it": [
    "Design degli spazi AI",
    "Apri l’anteprima dello studio (inglese)",
    "Come iniziare",
    "Carica una foto, seleziona separatamente stile e budget e confronta i riferimenti visivi.",
    "La generazione automatica e i download commerciali non sono ancora disponibili. I concept visivi non sono disegni tecnici.",
    "Spazi correlati",
    "Lingue",
    "Design AI"
  ],
  "el": [
    "Σχεδιασμός χώρων AI",
    "Ανοίξτε την προεπισκόπηση (αγγλικά)",
    "Πώς να ξεκινήσετε",
    "Ανεβάστε φωτογραφία, επιλέξτε ξεχωριστά στυλ και προϋπολογισμό και συγκρίνετε οπτικές αναφορές.",
    "Η αυτόματη παραγωγή AI και οι εμπορικές λήψεις δεν είναι ακόμη διαθέσιμες. Οι ιδέες δεν είναι τεχνικά σχέδια.",
    "Σχετικοί χώροι",
    "Γλώσσες",
    "Σχεδιασμός AI"
  ],
  "ro": [
    "Design de spații AI",
    "Deschide previzualizarea (engleză)",
    "Cum să începi",
    "Încarcă o fotografie, selectează separat stilul și bugetul și compară referințele vizuale.",
    "Generarea automată și descărcările comerciale nu sunt încă disponibile. Conceptele vizuale nu sunt planuri tehnice.",
    "Spații conexe",
    "Limbi",
    "Design AI"
  ],
  "az": [
    "Süni intellektlə məkan dizaynı",
    "Studio önizləməsini aç (ingilis dilində)",
    "Necə başlamaq olar",
    "Məkan şəklini yükləyin, üslub və büdcəni ayrı seçin, vizual referansları müqayisə edin.",
    "Avtomatik AI istehsalı və kommersiya yükləmələri hələ açıq deyil. Vizual konseptlər memarlıq və mühəndislik planları deyil.",
    "Əlaqəli məkanlar",
    "Dillər",
    "Süni intellektlə dizayn"
  ]
} as const;
const notes = {
  "tr": [
    "Boş ve döşenmiş konut fotoğraflarını karşılaştırın; ilan görsellerinde dijital döşemeyi belirtin.",
    "Küçük alanlarda depolama, oturma ve mobilya oranlarını değerlendirin; kiralama koşullarını kontrol edin.",
    "Geniş yaşam alanlarında malzeme ve mobilya uyumunu keşfedin, mevcut mimariyi koruyun.",
    "Kanepe yerleşimi, sohbet alanları, aydınlatma ve yüzeyleri karşılaştırın.",
    "Yatak ve gardırop yerleşimini, ışığı ve geçiş alanlarını değerlendirin.",
    "Dolap renkleri ve yemek alanını karşılaştırın; tesisat ve havalandırmayı uzmanla doğrulayın.",
    "Masa düzeni, servis bankosu ve atmosferi inceleyin; kapasite ve yangın güvenliği için uzman görüşü alın.",
    "Resepsiyon, dinlenme alanları ve yüzeyleri ortak bir misafir deneyimi için planlayın.",
    "Raf, vitrin ve kasa konseptlerini karşılaştırın; müşteri dolaşımını ölçülü planla doğrulayın.",
    "Askılık, deneme kabini ve ürün sergileme alanlarını marka renkleriyle karşılaştırın.",
    "Reyon, taze ürün sunumu ve kasa alanlarını inceleyin; koridor genişliği ve soğutmayı ayrı doğrulayın.",
    "Ürün sergileme adaları, görüşme alanları ve ışık konseptlerini karşılaştırın.",
    "Masa grupları ve toplantı alanlarını değerlendirin; erişilebilirlik ve elektrik gereksinimlerini kontrol edin.",
    "Ayna, stil koltuğu ve resepsiyon yüzeylerini karşılaştırın; tesisatı ayrı doğrulayın.",
    "Bekleme alanı, mahremiyet ve resepsiyon yüzeylerini planlayın; klinik hijyen kurallarını uzmanla kontrol edin.",
    "Endüstriyel alanlarda yüzey ve personel alanı fikirlerini inceleyin; makine ve süreç güvenliği mühendislik incelemesi gerektirir.",
    "Depolama bölgeleri ve çalışma alanlarının görünümünü karşılaştırın; raf yükleri ve araç hareketlerini uzmanla değerlendirin.",
    "Oturma, depolama ve öğretim alanlarını inceleyin; erişim, gözetim ve güvenliği ayrı doğrulayın.",
    "Dış mekân oturma alanları, saksılar ve malzemeleri karşılaştırın; iklim ve drenajı kontrol edin.",
    "Gölgelik, oturma ve dış mekân malzemelerini inceleyin; taşıma kapasitesi ve korkuluk güvenliğini doğrulayın."
  ],
  "de": [
    "Vergleichen Sie leere und möblierte Immobilienfotos; kennzeichnen Sie digital eingerichtete Inseratsbilder.",
    "Prüfen Sie Stauraum, Sitzmöbel und Proportionen in kleinen Wohnungen sowie Mietbedingungen.",
    "Vergleichen Sie Materialien und Möbel in großzügigen Räumen unter Erhalt der vorhandenen Architektur.",
    "Erkunden Sie Sofapositionen, Gesprächsbereiche, Beleuchtung und Oberflächen.",
    "Vergleichen Sie Bettposition, Schränke und Licht; prüfen Sie Durchgänge und Maße.",
    "Vergleichen Sie Schrankfarben und Essbereiche; lassen Sie Leitungen und Lüftung fachlich prüfen.",
    "Erkunden Sie Tischanordnung, Theke und Lichtstimmung; Kapazität und Brandschutz sind fachlich zu prüfen.",
    "Planen Sie Empfang, Lounge und Oberflächen für ein stimmiges Gästeerlebnis.",
    "Vergleichen Sie Regale, Präsentationszonen und Kassen; prüfen Sie Kundenwege anhand realer Maße.",
    "Erkunden Sie Kleiderständer, Umkleiden und Präsentation mit Ihren Markenfarben.",
    "Vergleichen Sie Gänge, Frischetheken und Kassen; prüfen Sie Gangbreiten und Kühlung separat.",
    "Erkunden Sie Präsentationsinseln, Beratungsbereiche und Lichtstimmungen.",
    "Vergleichen Sie Schreibtischgruppen und Besprechungsbereiche; prüfen Sie Barrierefreiheit und Elektrik.",
    "Vergleichen Sie Spiegel, Frisierplätze und Empfang; prüfen Sie Wasser- und Stromanschlüsse.",
    "Planen Sie Wartebereich, Privatsphäre und Empfang; Hygieneanforderungen erfordern Fachprüfung.",
    "Erkunden Sie Oberflächen und Personalbereiche; Maschinenaufstellung und Prozesssicherheit erfordern Ingenieurprüfung.",
    "Vergleichen Sie Lager- und Arbeitszonen; Regallasten und Fahrzeugwege sind fachlich zu prüfen.",
    "Erkunden Sie Sitzordnung, Stauraum und Lehrbereiche; prüfen Sie Zugang, Aufsicht und Sicherheit.",
    "Vergleichen Sie Sitzplätze, Pflanzgefäße und Außenmaterialien; prüfen Sie Klima und Entwässerung.",
    "Erkunden Sie Beschattung, Sitzmöbel und wetterfeste Materialien; prüfen Sie Traglast und Geländersicherheit."
  ],
  "fr": [
    "Comparez des photos de biens vides et meublés ; signalez les images d’annonces aménagées numériquement.",
    "Étudiez rangement, assises et proportions dans les petits logements, ainsi que les règles de location.",
    "Comparez matériaux et mobilier de grands espaces en préservant l’architecture existante.",
    "Explorez l’emplacement du canapé, les espaces de conversation, l’éclairage et les finitions.",
    "Comparez lit, armoires et lumière ; vérifiez les dimensions et passages.",
    "Comparez couleurs des placards et coin repas ; faites vérifier plomberie et ventilation.",
    "Explorez tables, comptoir et ambiance lumineuse ; faites vérifier capacité et sécurité incendie.",
    "Planifiez accueil, salon et finitions pour une expérience cohérente des clients.",
    "Comparez rayonnages, présentoirs et caisse ; vérifiez les circulations avec les dimensions réelles.",
    "Explorez portants, cabines d’essayage et zones d’exposition aux couleurs de votre marque.",
    "Comparez rayons, produits frais et caisses ; vérifiez largeur des allées et réfrigération.",
    "Explorez îlots de présentation, zones de conseil et ambiances lumineuses.",
    "Comparez bureaux et espaces de réunion ; vérifiez accessibilité et électricité.",
    "Comparez miroirs, postes de coiffage et accueil ; vérifiez les raccordements.",
    "Planifiez attente, confidentialité et accueil ; les règles d’hygiène exigent un avis spécialisé.",
    "Explorez finitions et espaces du personnel ; implantation des machines et sécurité exigent une étude technique.",
    "Comparez stockage et postes de travail ; charges des rayonnages et circulation nécessitent une étude.",
    "Explorez assises, rangement et zones d’enseignement ; vérifiez accès, surveillance et sécurité.",
    "Comparez assises, jardinières et matériaux ; vérifiez climat et drainage.",
    "Explorez ombrage, assises et matériaux extérieurs ; vérifiez charge et sécurité des garde-corps."
  ],
  "es": [
    "Compara fotos vacías y amuebladas; identifica las imágenes inmobiliarias decoradas digitalmente.",
    "Evalúa almacenaje, asientos y proporciones en viviendas pequeñas, y las restricciones de alquiler.",
    "Compara materiales y muebles de espacios amplios conservando la arquitectura existente.",
    "Explora la posición del sofá, zonas de conversación, luz y acabados.",
    "Compara cama, armarios e iluminación; verifica dimensiones y pasos.",
    "Compara colores de armarios y comedor; consulta a profesionales sobre instalaciones y ventilación.",
    "Explora mesas, mostrador y ambiente; verifica aforo y protección contra incendios.",
    "Planifica recepción, zonas de descanso y acabados para una experiencia coherente.",
    "Compara estanterías, expositores y caja; comprueba la circulación con medidas reales.",
    "Explora percheros, probadores y expositores con los colores de tu marca.",
    "Compara pasillos, productos frescos y cajas; verifica anchura y refrigeración.",
    "Explora islas de exposición, zonas de consulta y ambientes de luz.",
    "Compara escritorios y salas de reunión; verifica accesibilidad y electricidad.",
    "Compara espejos, puestos de estilismo y recepción; verifica las instalaciones.",
    "Planifica espera, privacidad y recepción; la higiene clínica requiere revisión especializada.",
    "Explora acabados y zonas de personal; la maquinaria y seguridad de procesos requieren ingeniería.",
    "Compara zonas de almacenamiento y trabajo; consulta a especialistas sobre cargas y circulación.",
    "Explora asientos, almacenaje y zonas de enseñanza; verifica acceso, supervisión y seguridad.",
    "Compara asientos, jardineras y materiales exteriores; verifica clima y drenaje.",
    "Explora sombra, asientos y materiales resistentes; verifica capacidad de carga y barandillas."
  ],
  "zh": [
    "对比空房与布置后的参考照片，并明确标注房源图片中的数字布置。",
    "比较小户型收纳、座椅及家具比例，核实实际尺寸与租赁限制。",
    "在保留原有建筑格局的前提下，对比大空间的家具与材质搭配。",
    "探索沙发摆放、会客区、照明及饰面方案。",
    "比较床、衣柜及灯光布局，核实通道与家具尺寸。",
    "对比橱柜配色和用餐区；请专业人员核查管线及通风。",
    "探索餐桌布局、服务台与灯光氛围；请专业人员核查容量和消防安全。",
    "规划接待台、休息区及饰面，营造一致的宾客体验。",
    "比较货架、展示区及收银台；以实际尺寸核查顾客动线。",
    "探索服装挂架、试衣间和陈列区与品牌配色的搭配。",
    "比较货道、生鲜陈列与收银区，另行核实通道宽度和冷藏要求。",
    "探索展示岛台、洽谈区与照明氛围。",
    "比较办公桌组合及会议区，核查无障碍和电气要求。",
    "比较镜子、美发工位与接待区，另行核查给排水及电气。",
    "规划候诊区、隐私与接待区；卫生合规须由专业人员核查。",
    "探索工业空间饰面和员工区域，设备布置及工艺安全须由工程师审核。",
    "比较储存区和作业区，货架承重与车辆动线须由专业人员评估。",
    "探索座位、收纳与教学区域，另行核实通行、监督与安全。",
    "比较户外座椅、花盆与材质，核实气候、排水及植物适应性。",
    "探索遮阳、座椅和耐候材质，另行核实承重与栏杆安全。"
  ],
  "ar": [
    "قارن صور العقارات الفارغة والمفروشة، ووضّح عند نشر صورة مؤثثة رقمياً.",
    "قارن التخزين والجلوس ونسب الأثاث في المساحات الصغيرة، وتحقق من شروط الإيجار.",
    "قارن الخامات والأثاث في المساحات الواسعة مع الحفاظ على العمارة الأصلية.",
    "استكشف مواضع الأرائك ومناطق الحوار والإضاءة والتشطيبات.",
    "قارن موضع السرير والخزائن والإضاءة وتحقق من الأبعاد والممرات.",
    "قارن ألوان الخزائن ومنطقة الطعام، واستعن بمختص لفحص التمديدات والتهوية.",
    "استكشف ترتيب الطاولات ومنضدة الخدمة والإضاءة؛ تحقق من السعة والسلامة من الحريق مع مختص.",
    "خطط للاستقبال والاستراحة والتشطيبات لتجربة ضيافة متناسقة.",
    "قارن الرفوف ومناطق العرض والدفع وتحقق من حركة الزوار بالأبعاد الفعلية.",
    "استكشف حوامل الملابس وغرف القياس والعرض بألوان علامتك.",
    "قارن الممرات وعرض الأغذية الطازجة والدفع؛ تحقق من عرض الممرات والتبريد.",
    "استكشف منصات العرض ومناطق الاستشارة والإضاءة.",
    "قارن مجموعات المكاتب والاجتماعات؛ تحقق من سهولة الوصول والكهرباء.",
    "قارن المرايا ومحطات التصفيف والاستقبال؛ تحقق من التمديدات.",
    "خطط للانتظار والخصوصية والاستقبال؛ تتطلب النظافة السريرية مراجعة مختصة.",
    "استكشف التشطيبات ومناطق الموظفين؛ يتطلب وضع الآلات وسلامة العمليات مراجعة هندسية.",
    "قارن مناطق التخزين والعمل؛ تتطلب أحمال الرفوف وحركة المركبات تقييماً متخصصاً.",
    "استكشف الجلوس والتخزين ومناطق التعليم، وتحقق من الوصول والإشراف والسلامة.",
    "قارن المقاعد وأحواض النباتات والخامات الخارجية وتحقق من المناخ والتصريف.",
    "استكشف الظلال والمقاعد والخامات المقاومة للطقس، وتحقق من الأحمال وسلامة الحواجز."
  ],
  "nl": [
    "Vergelijk lege en ingerichte vastgoedfoto’s; vermeld wanneer advertentiebeelden digitaal zijn ingericht.",
    "Vergelijk opbergruimte, zitplaatsen en meubelverhoudingen; controleer huurvoorwaarden.",
    "Vergelijk materialen en meubels in grote ruimtes met behoud van de bestaande architectuur.",
    "Verken bankopstelling, gesprekszones, verlichting en afwerkingen.",
    "Vergelijk bedpositie, kasten en licht; controleer maten en doorgangen.",
    "Vergelijk kastkleuren en eethoeken; laat leidingen en ventilatie controleren.",
    "Verken tafelschikking, balie en sfeer; laat capaciteit en brandveiligheid beoordelen.",
    "Plan receptie, lounge en afwerkingen voor een samenhangende gastenervaring.",
    "Vergelijk rekken, presentatiezones en kassa; controleer looproutes met echte maten.",
    "Verken kledingrekken, paskamers en displays in je merkkleuren.",
    "Vergelijk gangpaden, verspresentatie en kassa; controleer breedte en koeling.",
    "Verken presentatie-eilanden, advieszones en lichtsferen.",
    "Vergelijk bureaugroepen en vergaderzones; controleer toegankelijkheid en elektra.",
    "Vergelijk spiegels, stylingplaatsen en receptie; controleer aansluitingen.",
    "Plan wachtruimte, privacy en receptie; klinische hygiëne vereist specialistische beoordeling.",
    "Verken afwerkingen en personeelsruimtes; machines en procesveiligheid vereisen technisch onderzoek.",
    "Vergelijk opslag- en werkzones; laat stellingbelasting en voertuigcirculatie beoordelen.",
    "Verken zitopstelling, opslag en leszones; controleer toegang, toezicht en veiligheid.",
    "Vergelijk zitplaatsen, plantenbakken en buitenmaterialen; controleer klimaat en afwatering.",
    "Verken schaduw, zitmeubels en weerbestendige materialen; controleer draagkracht en balustrades."
  ],
  "it": [
    "Confronta foto di immobili vuoti e arredati; segnala le immagini degli annunci arredate digitalmente.",
    "Valuta contenitori, sedute e proporzioni negli spazi piccoli; verifica i vincoli di locazione.",
    "Confronta materiali e arredi di ambienti ampi preservando l’architettura esistente.",
    "Esplora disposizione del divano, zone conversazione, luce e finiture.",
    "Confronta letto, armadi e illuminazione; verifica dimensioni e passaggi.",
    "Confronta colori dei mobili e zona pranzo; fai verificare impianti e ventilazione.",
    "Esplora tavoli, bancone e atmosfera; fai verificare capienza e sicurezza antincendio.",
    "Pianifica reception, lounge e finiture per un’esperienza coerente degli ospiti.",
    "Confronta scaffali, espositori e cassa; verifica i percorsi con misure reali.",
    "Esplora espositori, camerini e aree espositive nei colori del marchio.",
    "Confronta corsie, esposizione del fresco e casse; verifica larghezza e refrigerazione.",
    "Esplora isole espositive, aree di consulenza e illuminazione.",
    "Confronta scrivanie e sale riunioni; verifica accessibilità e impianto elettrico.",
    "Confronta specchi, postazioni e reception; verifica gli allacciamenti.",
    "Pianifica attesa, privacy e reception; l’igiene clinica richiede una verifica specialistica.",
    "Esplora finiture e spazi del personale; macchinari e sicurezza richiedono verifica ingegneristica.",
    "Confronta zone di deposito e lavoro; fai verificare carichi delle scaffalature e circolazione.",
    "Esplora sedute, contenitori e aree didattiche; verifica accesso, supervisione e sicurezza.",
    "Confronta sedute, fioriere e materiali esterni; verifica clima e drenaggio.",
    "Esplora ombreggiatura, sedute e materiali resistenti; verifica carichi e parapetti."
  ],
  "el": [
    "Συγκρίνετε φωτογραφίες άδειων και επιπλωμένων ακινήτων και επισημάνετε την ψηφιακή επίπλωση στις αγγελίες.",
    "Εξετάστε αποθήκευση, καθίσματα και αναλογίες επίπλων σε μικρούς χώρους, καθώς και περιορισμούς μίσθωσης.",
    "Συγκρίνετε υλικά και έπιπλα σε μεγάλους χώρους διατηρώντας την υπάρχουσα αρχιτεκτονική.",
    "Εξερευνήστε θέση καναπέ, χώρους συζήτησης, φωτισμό και τελειώματα.",
    "Συγκρίνετε κρεβάτι, ντουλάπες και φωτισμό· ελέγξτε διαστάσεις και περάσματα.",
    "Συγκρίνετε χρώματα ντουλαπιών και τραπεζαρία· ζητήστε έλεγχο εγκαταστάσεων και εξαερισμού.",
    "Εξερευνήστε τραπέζια, πάγκο και ατμόσφαιρα· ζητήστε έλεγχο χωρητικότητας και πυρασφάλειας.",
    "Σχεδιάστε υποδοχή, καθιστικά και τελειώματα για συνεπή εμπειρία επισκεπτών.",
    "Συγκρίνετε ράφια, προβολή προϊόντων και ταμείο· ελέγξτε διαδρομές με πραγματικές διαστάσεις.",
    "Εξερευνήστε κρεμάστρες, δοκιμαστήρια και προβολή με τα χρώματα της μάρκας.",
    "Συγκρίνετε διαδρόμους, νωπά προϊόντα και ταμεία· ελέγξτε πλάτη και ψύξη.",
    "Εξερευνήστε νησίδες προβολής, χώρους συζήτησης και φωτισμό.",
    "Συγκρίνετε γραφεία και χώρους συναντήσεων· ελέγξτε προσβασιμότητα και ηλεκτρολογικά.",
    "Συγκρίνετε καθρέφτες, θέσεις περιποίησης και υποδοχή· ελέγξτε εγκαταστάσεις.",
    "Σχεδιάστε αναμονή, ιδιωτικότητα και υποδοχή· η κλινική υγιεινή απαιτεί ειδικό έλεγχο.",
    "Εξερευνήστε τελειώματα και χώρους προσωπικού· τα μηχανήματα και η ασφάλεια απαιτούν μηχανικό.",
    "Συγκρίνετε ζώνες αποθήκευσης και εργασίας· ζητήστε έλεγχο φορτίων και κίνησης οχημάτων.",
    "Εξερευνήστε καθίσματα, αποθήκευση και διδασκαλία· ελέγξτε πρόσβαση, επίβλεψη και ασφάλεια.",
    "Συγκρίνετε καθίσματα, γλάστρες και υλικά· ελέγξτε κλίμα και αποστράγγιση.",
    "Εξερευνήστε σκίαση, καθίσματα και ανθεκτικά υλικά· ελέγξτε φορτία και κιγκλιδώματα."
  ],
  "ro": [
    "Compară fotografii de imobile goale și mobilate; marchează imaginile din anunțuri amenajate digital.",
    "Evaluează depozitarea, locurile de ședere și proporțiile mobilierului; verifică restricțiile de închiriere.",
    "Compară materialele și mobilierul din spații ample, păstrând arhitectura existentă.",
    "Explorează poziția canapelei, zonele de conversație, lumina și finisajele.",
    "Compară patul, dulapurile și iluminatul; verifică dimensiunile și accesul.",
    "Compară culorile mobilierului și zona de luat masa; verifică instalațiile și ventilația cu un specialist.",
    "Explorează mesele, tejgheaua și atmosfera; verifică capacitatea și protecția la incendiu.",
    "Planifică recepția, zona de relaxare și finisajele pentru o experiență coerentă.",
    "Compară rafturile, expunerea și casa de marcat; verifică circulația cu dimensiuni reale.",
    "Explorează suporturi, cabine de probă și zone de expunere în culorile brandului.",
    "Compară raioanele, produsele proaspete și casele; verifică lățimea și refrigerarea.",
    "Explorează insule de expunere, zone de consultare și iluminat.",
    "Compară birourile și zonele de întâlnire; verifică accesibilitatea și instalațiile electrice.",
    "Compară oglinzi, posturi de lucru și recepția; verifică racordurile.",
    "Planifică așteptarea, intimitatea și recepția; igiena clinică necesită evaluare specializată.",
    "Explorează finisajele și zonele personalului; utilajele și siguranța necesită verificare inginerească.",
    "Compară zonele de stocare și lucru; verifică sarcina rafturilor și circulația vehiculelor.",
    "Explorează scaunele, depozitarea și zonele didactice; verifică accesul, supravegherea și siguranța.",
    "Compară scaune, jardiniere și materiale; verifică clima și drenajul.",
    "Explorează umbrirea, mobilierul și materialele rezistente; verifică sarcina și balustradele."
  ],
  "az": [
    "Boş və mebellə döşənmiş əmlak şəkillərini müqayisə edin; elanda rəqəmsal mebelləşdirməni qeyd edin.",
    "Kiçik sahələrdə saxlama, oturacaq və mebel nisbətlərini qiymətləndirin; kirayə şərtlərini yoxlayın.",
    "Mövcud memarlığı qoruyaraq geniş məkanlarda material və mebeli müqayisə edin.",
    "Divanın yeri, söhbət zonaları, işıqlandırma və örtükləri araşdırın.",
    "Çarpayı, qarderob və işığı müqayisə edin; ölçüləri və keçidləri yoxlayın.",
    "Dolab rənglərini və yemək sahəsini müqayisə edin; boru və havalandırmanı mütəxəssislə yoxlayın.",
    "Masa düzülüşü, xidmət piştaxtası və atmosferi araşdırın; tutumu və yanğın təhlükəsizliyini yoxlayın.",
    "Qonaqlar üçün uyğun təcrübə yaratmaq məqsədilə resepsiya, istirahət yerləri və örtükləri planlaşdırın.",
    "Rəfləri, nümayiş zonalarını və kassaları müqayisə edin; hərəkət yollarını real ölçülərlə yoxlayın.",
    "Asılqanlar, geyinmə kabinələri və nümayiş zonalarını brend rənglərinizlə araşdırın.",
    "Keçidlər, təzə məhsul nümayişi və kassaları müqayisə edin; eni və soyutmanı yoxlayın.",
    "Nümayiş adalarını, məsləhət sahələrini və işıqlandırmanı araşdırın.",
    "İş masaları və görüş sahələrini müqayisə edin; əlçatanlıq və elektrik tələblərini yoxlayın.",
    "Güzgülər, saç düzümü yerləri və resepsiyanı müqayisə edin; qoşulmaları yoxlayın.",
    "Gözləmə, məxfilik və resepsiyanı planlaşdırın; klinik gigiyenanı mütəxəssislə yoxlayın.",
    "Örtükləri və işçi sahələrini araşdırın; avadanlıq və proses təhlükəsizliyi mühəndis yoxlaması tələb edir.",
    "Saxlama və iş sahələrini müqayisə edin; rəf yükünü və nəqliyyat hərəkətini mütəxəssislə yoxlayın.",
    "Oturacaq, saxlama və tədris zonalarını araşdırın; giriş, nəzarət və təhlükəsizliyi yoxlayın.",
    "Oturacaqlar, bitki qabları və açıq hava materiallarını müqayisə edin; iqlimi və drenajı yoxlayın.",
    "Kölgəlik, oturacaq və hava şəraitinə davamlı materialları araşdırın; yük və məhəccər təhlükəsizliyini yoxlayın."
  ]
} as const;
const english = [
  [
    "restaurant-cafe",
    "AI Restaurant & Cafe Interior Design",
    "Restaurant",
    "Dining area",
    "Explore seating concepts, service counters and brand-led dining interiors before committing to a fit-out.",
    "Compare table arrangements, lighting moods and furniture finishes using a photo of your dining area. Keep circulation and service access in mind; confirm capacity, fire safety and kitchen requirements with qualified professionals."
  ],
  [
    "retail-store",
    "AI Retail Store Layout & Interior Design",
    "Commercial unit",
    "Sales floor",
    "Explore shop layouts, display furniture and brand colors for a retail sales floor.",
    "Compare shelving, display zones and checkout concepts for your store. Use visual concepts to discuss merchandising and customer circulation, not as measured floor plans."
  ],
  [
    "office",
    "AI Office Space Design Tool",
    "Office",
    "Open office",
    "Explore workspace furnishing concepts for offices, meeting rooms and reception areas.",
    "Compare desk groupings, collaboration areas and finishes at four budget levels. Check actual dimensions, accessibility, ventilation and electrical requirements before purchasing furniture."
  ],
  [
    "virtual-staging",
    "AI Virtual Staging for Residential & Commercial Spaces",
    "Apartment",
    "Living room",
    "Explore virtual staging concepts for real estate agents, property listings and commercial leasing, from empty rooms to furnished visual references.",
    "Upload a room photo and compare furniture styles or import a furnished reference. Clearly label digitally staged listing images and disclose material differences from the actual property."
  ],
  [
    "apartment",
    "AI Home & Apartment Interior Design",
    "Apartment",
    "Living room",
    "Explore furnishing concepts for apartments and compact homes.",
    "Compare storage, seating and furniture proportions. Check room dimensions and rental restrictions before making changes."
  ],
  [
    "villa",
    "AI Villa Interior Design",
    "Villa",
    "Living room",
    "Explore coordinated furnishing concepts for villas.",
    "Compare materials and furniture styles across large living spaces while retaining the original architectural context."
  ],
  [
    "living-room",
    "AI Living Room & Room Design",
    "Apartment",
    "Living room",
    "Explore living room seating, lighting and furniture concepts.",
    "Compare conversation areas, sofa placement and finishes using your existing room photo."
  ],
  [
    "bedroom",
    "AI Bedroom Interior Design",
    "Apartment",
    "Bedroom",
    "Explore bedroom furniture and color concepts.",
    "Compare bed placement, wardrobe styles and lighting while checking access and actual furniture dimensions."
  ],
  [
    "kitchen",
    "AI Kitchen Design Concepts",
    "Apartment",
    "Kitchen",
    "Explore kitchen finishes and furnishing concepts.",
    "Compare cabinetry colors and dining furniture. Plumbing, ventilation and appliance installation require professional verification."
  ],
  [
    "clothing-store",
    "AI Clothing Store Interior Design",
    "Clothing store",
    "Sales floor",
    "Explore clothing displays and boutique furnishing concepts.",
    "Compare garment racks, fitting room approaches and display zones with your brand palette."
  ],
  [
    "supermarket",
    "AI Supermarket Interior Layout Concepts",
    "Supermarket",
    "Sales floor",
    "Explore supermarket shelving and merchandising concepts.",
    "Compare aisle appearance, produce displays and checkout concepts. Verify aisle widths and refrigeration requirements separately."
  ],
  [
    "showroom",
    "AI Showroom Interior Design",
    "Showroom",
    "Showroom floor",
    "Explore product presentation and showroom furniture concepts.",
    "Compare display islands, consultation areas and lighting moods without treating visual concepts as measured layouts."
  ],
  [
    "beauty-salon",
    "AI Beauty Salon Interior Design",
    "Salon",
    "Styling stations",
    "Explore salon styling stations and customer seating.",
    "Compare mirrors, chairs, reception finishes and brand colors. Check plumbing and electrical requirements independently."
  ],
  [
    "hotel",
    "AI Hotel Interior Design",
    "Hotel",
    "Lobby",
    "Explore hotel lobby and hospitality furnishing concepts.",
    "Compare reception furniture, lounge seating and finishes to communicate a consistent guest experience."
  ],
  [
    "factory",
    "AI Factory Space Visualization",
    "Factory",
    "Production floor",
    "Explore visual concepts for industrial spaces.",
    "Use references to discuss finishes and staff areas. Machinery placement, process safety and emergency access require engineering review."
  ],
  [
    "warehouse",
    "AI Warehouse Space Visualization",
    "Warehouse",
    "Storage area",
    "Explore warehouse storage area visual concepts.",
    "Compare the appearance of storage zones and work areas. Rack loading, vehicle circulation and fire safety require specialist assessment."
  ],
  [
    "school",
    "AI Classroom Interior Design",
    "School",
    "Classroom",
    "Explore classroom furniture and learning space concepts.",
    "Compare seating arrangements, storage and teaching areas. Verify accessibility, supervision and safety requirements separately."
  ],
  [
    "clinic",
    "AI Clinic Interior Design",
    "Clinic",
    "Waiting area",
    "Explore clinic reception and waiting room concepts.",
    "Compare seating, privacy cues and finishes. Clinical hygiene and healthcare facility compliance require specialist review."
  ],
  [
    "garden",
    "AI Garden & Landscape Design Concepts",
    "Garden",
    "Garden",
    "Explore AI garden and landscape design concepts for outdoor seating, planters and garden styles using your space photo.",
    "Compare seating, planters and outdoor materials. Verify local climate, drainage and plant suitability before installation."
  ],
  [
    "terrace",
    "AI Terrace Design Concepts",
    "Pool terrace",
    "Terrace",
    "Explore terrace furniture and outdoor living concepts.",
    "Compare shade, seating and weather-resistant finishes. Check structural loading, wind exposure and railing safety separately."
  ]
] as const;
export const sectorTags:Record<SectorLocale,string>={en:"en-US",tr:"tr-TR",de:"de-DE",fr:"fr-FR",es:"es",zh:"zh-Hans",ar:"ar",nl:"nl",it:"it",el:"el",ro:"ro",az:"az"};
export function sectorBase(locale:SectorLocale){return locale==="en"?"/ai-space-design":locale==="tr"?"/tr/ai-mekan-tasarimi":"/"+locale+"/virtual-staging";}
export function sectorPath(locale:SectorLocale,slug:string){return sectorBase(locale)+"/"+slug;}
export function sectorLanguages(slug:string){return Object.fromEntries([...sectorLocales.map(locale=>[sectorTags[locale],"https://www.crelavo.com"+sectorPath(locale,slug)]),["x-default","https://www.crelavo.com"+sectorPath("en",slug)]]);}
export function getSector(locale:SectorLocale,slug:string){const e=english.find(row=>row[0]===slug);const i=slugs.indexOf(slug);if(!e||i<0)return undefined;const name=copy[locale].sectors[i];return {name,title:locale==="en"?e[1]:sectorIntentTitles[locale][i],property:e[2],area:e[3],description:locale==="en"?e[4]:notes[locale][i],guide:locale==="en"?e[5]:notes[locale][i]};}
