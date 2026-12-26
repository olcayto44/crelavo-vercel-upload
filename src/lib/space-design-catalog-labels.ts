// Catalog labels use stable English IDs, with complete display translations for all seven locales.
export const catalogLocales=["en","tr","de","fr","es","ar","zh"] as const;
export type CatalogLocale=typeof catalogLocales[number];
const labels:Record<string,readonly string[]>={
  "Sitting room": ["Oturma odası", "Wohnzimmer / Sitzzimmer", "Petit salon", "Sala de estar", "غرفة جلوس", "起居室"],
  "Primary bedroom": ["Ebeveyn yatak odası", "Hauptschlafzimmer", "Chambre parentale", "Dormitorio principal", "غرفة النوم الرئيسية", "主卧室"],
  "En-suite bathroom": ["Ebeveyn banyosu", "En-suite-Badezimmer", "Salle de bain attenante", "Baño en suite", "حمام داخلي ملحق بغرفة النوم", "主卧套间浴室"],
  "Children's bedroom": ["Çocuk odası", "Kinderzimmer", "Chambre d’enfant", "Dormitorio infantil", "غرفة نوم الأطفال", "儿童卧室"],
  "Nursery": ["Bebek odası", "Babyzimmer", "Chambre de bébé", "Habitación de bebé", "غرفة الرضيع", "婴儿房"],
  "Guest bedroom": ["Misafir yatak odası", "Gästezimmer", "Chambre d’amis", "Dormitorio de invitados", "غرفة نوم الضيوف", "客卧"],
  "Guest bathroom": ["Misafir banyosu", "Gästebad", "Salle de bain des invités", "Baño de invitados", "حمام الضيوف", "客用浴室"],
  "Dressing room": ["Giyinme odası", "Ankleidezimmer", "Dressing", "Vestidor", "غرفة تبديل الملابس", "衣帽间"],
  "Study room": ["Çalışma odası", "Arbeitszimmer", "Salle d’étude", "Sala de estudio", "غرفة الدراسة", "书房"],
  "Home library": ["Ev kitaplığı / kütüphane", "Hausbibliothek", "Bibliothèque privée", "Biblioteca doméstica", "مكتبة منزلية", "家庭图书室"],
  "Laundry room": ["Çamaşır odası", "Waschküche", "Buanderie", "Lavadero", "غرفة الغسيل", "洗衣房"],
  "Pantry": ["Kiler", "Speisekammer", "Cellier", "Despensa", "مخزن المؤن", "食品储藏室"],
  "Hallway": ["Koridor", "Flur", "Couloir", "Pasillo", "ممر", "走廊"],
  "Storage room": ["Depo odası", "Abstellraum", "Débarras", "Trastero", "غرفة التخزين", "储藏室"],
  "Multipurpose room": ["Çok amaçlı oda", "Mehrzweckraum", "Pièce polyvalente", "Sala multiusos", "غرفة متعددة الاستخدامات", "多功能室"],
  "Veranda": ["Veranda", "Veranda", "Véranda", "Porche cubierto", "شرفة مغطاة", "有顶廊台"],
  "Sunroom": ["Kış bahçesi", "Wintergarten", "Jardin d’hiver", "Jardín de invierno", "غرفة شمسية", "阳光房"],
  "Garage": ["Garaj", "Garage", "Garage", "Garaje", "مرآب", "车库"],
  "Attic": ["Çatı katı", "Dachboden", "Grenier", "Ático", "علية", "阁楼"],
  "Basement": ["Bodrum katı", "Keller", "Sous-sol", "Sótano", "قبو", "地下室"],
  "Utility room": ["Teknik / hizmet odası", "Hauswirtschaftsraum", "Local technique", "Cuarto de servicio", "غرفة خدمات", "设备间"],
  "Private office": ["Özel çalışma ofisi", "Einzelbüro", "Bureau individuel", "Despacho privado", "مكتب خاص", "独立办公室"],
  "Boardroom": ["Yönetim toplantı odası", "Vorstandssaal", "Salle du conseil", "Sala de juntas", "قاعة اجتماعات الإدارة", "董事会议室"],
  "Training room": ["Eğitim odası", "Schulungsraum", "Salle de formation", "Sala de formación", "غرفة تدريب", "培训室"],
  "Staff kitchenette": ["Personel mutfağı", "Teeküche", "Kitchenette du personnel", "Cocina del personal", "مطبخ صغير للموظفين", "员工茶水间"],
  "Staff restroom": ["Personel tuvaleti", "Personaltoilette", "Toilettes du personnel", "Baño del personal", "دورة مياه الموظفين", "员工洗手间"],
  "Back office": ["Arka ofis", "Backoffice", "Arrière-bureau", "Oficina administrativa", "مكتب خلفي", "后台办公室"],
  "Staff room": ["Personel odası", "Personalraum", "Salle du personnel", "Sala de personal", "غرفة الموظفين", "员工休息室"],
  "Customer waiting area": ["Müşteri bekleme alanı", "Kundenwartebereich", "Zone d’attente clients", "Zona de espera de clientes", "منطقة انتظار العملاء", "客户等候区"],
  "Restroom": ["Tuvalet / lavabo", "Toilette", "Sanitaires", "Aseo", "دورة مياه", "洗手间"],

  "Residential": [
    "Konut",
    "Wohnen",
    "Résidentiel",
    "Residencial",
    "سكني",
    "住宅"
  ],
  "Office spaces": [
    "Ofis alanları",
    "Büroflächen",
    "Espaces de bureau",
    "Espacios de oficina",
    "مساحات مكتبية",
    "办公空间"
  ],
  "Retail": [
    "Mağaza",
    "Einzelhandel",
    "Commerce",
    "Comercio",
    "تجارة التجزئة",
    "零售"
  ],
  "Hospitality": [
    "Yeme içme ve konaklama",
    "Gastronomie und Hotellerie",
    "Hôtellerie et restauration",
    "Hostelería",
    "الضيافة والمطاعم",
    "酒店餐饮"
  ],
  "Industrial": [
    "Endüstriyel",
    "Industrie",
    "Industriel",
    "Industrial",
    "صناعي",
    "工业"
  ],
  "Outdoor": [
    "Dış mekân",
    "Außenbereich",
    "Extérieur",
    "Exterior",
    "خارجي",
    "户外"
  ],
  "Services": [
    "Hizmet işletmeleri",
    "Dienstleistungen",
    "Services",
    "Servicios",
    "الخدمات",
    "服务场所"
  ],
  "Education": [
    "Eğitim",
    "Bildung",
    "Éducation",
    "Educación",
    "التعليم",
    "教育"
  ],
  "Apartment": [
    "Daire",
    "Wohnung",
    "Appartement",
    "Apartamento",
    "شقة",
    "公寓"
  ],
  "Villa": [
    "Villa",
    "Villa",
    "Villa",
    "Villa",
    "فيلا",
    "别墅"
  ],
  "House": [
    "Müstakil ev",
    "Haus",
    "Maison",
    "Casa",
    "منزل",
    "独立住宅"
  ],
  "Office": [
    "Ofis",
    "Büro",
    "Bureau",
    "Oficina",
    "مكتب",
    "办公室"
  ],
  "Co-working space": [
    "Ortak çalışma alanı",
    "Coworking-Space",
    "Espace de coworking",
    "Espacio de coworking",
    "مساحة عمل مشتركة",
    "联合办公空间"
  ],
  "Business center": [
    "İş merkezi",
    "Geschäftszentrum",
    "Centre d’affaires",
    "Centro de negocios",
    "مركز أعمال",
    "商务中心"
  ],
  "Commercial unit": [
    "İş yeri",
    "Gewerbefläche",
    "Local commercial",
    "Local comercial",
    "وحدة تجارية",
    "商业空间"
  ],
  "Clothing store": [
    "Giyim mağazası",
    "Bekleidungsgeschäft",
    "Magasin de vêtements",
    "Tienda de ropa",
    "متجر ملابس",
    "服装店"
  ],
  "Supermarket": [
    "Market",
    "Supermarkt",
    "Supermarché",
    "Supermercado",
    "سوبر ماركت",
    "超市"
  ],
  "Boutique": [
    "Butik",
    "Boutique",
    "Boutique",
    "Boutique",
    "بوتيك",
    "精品店"
  ],
  "Electronics store": [
    "Elektronik mağazası",
    "Elektronikgeschäft",
    "Magasin d’électronique",
    "Tienda de electrónica",
    "متجر إلكترونيات",
    "电子产品店"
  ],
  "Pharmacy": [
    "Eczane",
    "Apotheke",
    "Pharmacie",
    "Farmacia",
    "صيدلية",
    "药店"
  ],
  "Cosmetics store": [
    "Kozmetik mağazası",
    "Kosmetikgeschäft",
    "Magasin de cosmétiques",
    "Tienda de cosméticos",
    "متجر مستحضرات تجميل",
    "化妆品店"
  ],
  "Furniture store": [
    "Mobilya mağazası",
    "Möbelgeschäft",
    "Magasin de meubles",
    "Tienda de muebles",
    "متجر أثاث",
    "家具店"
  ],
  "Bookstore": [
    "Kitapçı",
    "Buchhandlung",
    "Librairie",
    "Librería",
    "مكتبة لبيع الكتب",
    "书店"
  ],
  "Jewelry store": [
    "Kuyumcu",
    "Schmuckgeschäft",
    "Bijouterie",
    "Joyería",
    "متجر مجوهرات",
    "珠宝店"
  ],
  "Hardware store": [
    "Hırdavat mağazası",
    "Baumarkt",
    "Quincaillerie",
    "Ferretería",
    "متجر أدوات",
    "五金店"
  ],
  "Shopping mall": [
    "Alışveriş merkezi",
    "Einkaufszentrum",
    "Centre commercial",
    "Centro comercial",
    "مركز تسوق",
    "购物中心"
  ],
  "Restaurant": [
    "Restoran",
    "Restaurant",
    "Restaurant",
    "Restaurante",
    "مطعم",
    "餐厅"
  ],
  "Cafe": [
    "Kafe",
    "Café",
    "Café",
    "Cafetería",
    "مقهى",
    "咖啡馆"
  ],
  "Hotel": [
    "Otel",
    "Hotel",
    "Hôtel",
    "Hotel",
    "فندق",
    "酒店"
  ],
  "Bakery": [
    "Fırın",
    "Bäckerei",
    "Boulangerie",
    "Panadería",
    "مخبز",
    "面包店"
  ],
  "Guesthouse": [
    "Pansiyon",
    "Pension",
    "Maison d’hôtes",
    "Pensión",
    "دار ضيافة",
    "民宿"
  ],
  "Factory": [
    "Fabrika",
    "Fabrik",
    "Usine",
    "Fábrica",
    "مصنع",
    "工厂"
  ],
  "Warehouse": [
    "Depo",
    "Lagerhalle",
    "Entrepôt",
    "Almacén",
    "مستودع",
    "仓库"
  ],
  "Workshop": [
    "Atölye",
    "Werkstatt",
    "Atelier",
    "Taller",
    "ورشة",
    "车间"
  ],
  "Distribution center": [
    "Dağıtım merkezi",
    "Verteilzentrum",
    "Centre de distribution",
    "Centro de distribución",
    "مركز توزيع",
    "配送中心"
  ],
  "Auto service workshop": [
    "Oto servis atölyesi",
    "Autowerkstatt",
    "Garage automobile",
    "Taller mecánico",
    "ورشة سيارات",
    "汽车维修车间"
  ],
  "Garden": [
    "Bahçe",
    "Garten",
    "Jardin",
    "Jardín",
    "حديقة",
    "花园"
  ],
  "Courtyard": [
    "Avlu",
    "Innenhof",
    "Cour",
    "Patio",
    "فناء",
    "庭院"
  ],
  "Outdoor venue": [
    "Açık etkinlik alanı",
    "Freiluftveranstaltungsort",
    "Lieu événementiel extérieur",
    "Recinto exterior",
    "مكان فعاليات خارجي",
    "户外活动场地"
  ],
  "Park": [
    "Park",
    "Park",
    "Parc",
    "Parque",
    "منتزه",
    "公园"
  ],
  "Pool terrace": [
    "Havuz terası",
    "Poolterrasse",
    "Terrasse de piscine",
    "Terraza de piscina",
    "تراس المسبح",
    "泳池露台"
  ],
  "Salon": [
    "Kuaför",
    "Friseursalon",
    "Salon de coiffure",
    "Peluquería",
    "صالون حلاقة وتجميل",
    "美发店"
  ],
  "Gym": [
    "Spor salonu",
    "Fitnessstudio",
    "Salle de sport",
    "Gimnasio",
    "صالة رياضية",
    "健身房"
  ],
  "Clinic": [
    "Klinik",
    "Klinik",
    "Clinique",
    "Clínica",
    "عيادة",
    "诊所"
  ],
  "Showroom": [
    "Showroom",
    "Ausstellungsraum",
    "Showroom",
    "Sala de exposición",
    "صالة عرض",
    "展厅"
  ],
  "Barbershop": [
    "Berber",
    "Barbershop",
    "Barbier",
    "Barbería",
    "محل حلاقة رجالي",
    "理发店"
  ],
  "Spa": [
    "Spa merkezi",
    "Spa",
    "Spa",
    "Spa",
    "منتجع صحي",
    "水疗中心"
  ],
  "Dental clinic": [
    "Diş kliniği",
    "Zahnarztpraxis",
    "Cabinet dentaire",
    "Clínica dental",
    "عيادة أسنان",
    "牙科诊所"
  ],
  "Auto showroom": [
    "Otomobil galerisi",
    "Autohaus",
    "Showroom automobile",
    "Concesionario",
    "معرض سيارات",
    "汽车展厅"
  ],
  "School": [
    "Okul",
    "Schule",
    "École",
    "Escuela",
    "مدرسة",
    "学校"
  ],
  "Kindergarten": [
    "Anaokulu",
    "Kindergarten",
    "Maternelle",
    "Preescolar",
    "روضة أطفال",
    "幼儿园"
  ],
  "University": [
    "Üniversite",
    "Universität",
    "Université",
    "Universidad",
    "جامعة",
    "大学"
  ],
  "Training center": [
    "Eğitim merkezi",
    "Schulungszentrum",
    "Centre de formation",
    "Centro de formación",
    "مركز تدريب",
    "培训中心"
  ],
  "Library": [
    "Kütüphane",
    "Bibliothek",
    "Bibliothèque",
    "Biblioteca",
    "مكتبة",
    "图书馆"
  ],
  "Living room": [
    "Salon",
    "Wohnzimmer",
    "Salon",
    "Sala de estar",
    "غرفة معيشة",
    "客厅"
  ],
  "Bedroom": [
    "Yatak odası",
    "Schlafzimmer",
    "Chambre",
    "Dormitorio",
    "غرفة نوم",
    "卧室"
  ],
  "Dining room": [
    "Yemek odası",
    "Esszimmer",
    "Salle à manger",
    "Comedor",
    "غرفة طعام",
    "餐厅"
  ],
  "Kitchen": [
    "Mutfak",
    "Küche",
    "Cuisine",
    "Cocina",
    "مطبخ",
    "厨房"
  ],
  "Bathroom": [
    "Banyo",
    "Badezimmer",
    "Salle de bain",
    "Baño",
    "حمام",
    "浴室"
  ],
  "Home office": [
    "Ev ofisi",
    "Homeoffice",
    "Bureau à domicile",
    "Despacho en casa",
    "مكتب منزلي",
    "家庭办公室"
  ],
  "Studio apartment": [
    "Stüdyo daire",
    "Studio-Apartment",
    "Studio",
    "Estudio",
    "شقة استوديو",
    "单间公寓"
  ],
  "Balcony": [
    "Balkon",
    "Balkon",
    "Balcon",
    "Balcón",
    "شرفة",
    "阳台"
  ],
  "Entrance": [
    "Giriş",
    "Eingang",
    "Entrée",
    "Entrada",
    "مدخل",
    "入口"
  ],
  "Terrace": [
    "Teras",
    "Terrasse",
    "Terrasse",
    "Terraza",
    "تراس",
    "露台"
  ],
  "Open office": [
    "Açık ofis",
    "Großraumbüro",
    "Bureau ouvert",
    "Oficina abierta",
    "مكتب مفتوح",
    "开放式办公室"
  ],
  "Meeting room": [
    "Toplantı odası",
    "Besprechungsraum",
    "Salle de réunion",
    "Sala de reuniones",
    "غرفة اجتماعات",
    "会议室"
  ],
  "Reception": [
    "Resepsiyon",
    "Empfang",
    "Réception",
    "Recepción",
    "استقبال",
    "接待区"
  ],
  "Executive office": [
    "Yönetici ofisi",
    "Leitungsbüro",
    "Bureau de direction",
    "Despacho ejecutivo",
    "مكتب المدير",
    "管理办公室"
  ],
  "Break room": [
    "Dinlenme odası",
    "Pausenraum",
    "Salle de pause",
    "Sala de descanso",
    "غرفة استراحة",
    "休息室"
  ],
  "Quiet work area": [
    "Sessiz çalışma alanı",
    "Ruhearbeitsbereich",
    "Espace de travail calme",
    "Zona de trabajo silenciosa",
    "منطقة عمل هادئة",
    "安静工作区"
  ],
  "Sales floor": [
    "Satış alanı",
    "Verkaufsfläche",
    "Surface de vente",
    "Área de ventas",
    "منطقة البيع",
    "销售区"
  ],
  "Checkout area": [
    "Kasa alanı",
    "Kassenbereich",
    "Zone de caisse",
    "Área de caja",
    "منطقة الدفع",
    "收银区"
  ],
  "Display window": [
    "Vitrin",
    "Schaufenster",
    "Vitrine",
    "Escaparate",
    "واجهة عرض",
    "橱窗"
  ],
  "Stockroom": [
    "Stok odası",
    "Lagerraum",
    "Réserve",
    "Almacén auxiliar",
    "غرفة مخزون",
    "库房"
  ],
  "Fitting room": [
    "Deneme kabini",
    "Umkleidekabine",
    "Cabine d’essayage",
    "Probador",
    "غرفة قياس",
    "试衣间"
  ],
  "Fresh produce area": [
    "Meyve ve sebze reyonu",
    "Obst- und Gemüseabteilung",
    "Rayon fruits et légumes",
    "Sección de frutas y verduras",
    "قسم الخضروات والفواكه",
    "果蔬区"
  ],
  "Product demo area": [
    "Ürün deneme alanı",
    "Produktvorführbereich",
    "Espace de démonstration",
    "Zona de demostración",
    "منطقة تجربة المنتجات",
    "产品体验区"
  ],
  "Consultation area": [
    "Danışma alanı",
    "Beratungsbereich",
    "Espace de consultation",
    "Zona de consulta",
    "منطقة استشارة",
    "咨询区"
  ],
  "Showroom floor": [
    "Sergi alanı",
    "Ausstellungsfläche",
    "Surface d’exposition",
    "Área de exposición",
    "مساحة عرض",
    "展示区"
  ],
  "Reading area": [
    "Okuma alanı",
    "Lesebereich",
    "Espace de lecture",
    "Zona de lectura",
    "منطقة قراءة",
    "阅读区"
  ],
  "Loading area": [
    "Yükleme alanı",
    "Ladebereich",
    "Zone de chargement",
    "Zona de carga",
    "منطقة تحميل",
    "装卸区"
  ],
  "Retail corridor": [
    "Mağaza koridoru",
    "Einkaufspassage",
    "Galerie commerciale",
    "Pasillo comercial",
    "ممر تجاري",
    "商业走廊"
  ],
  "Food court": [
    "Yemek katı",
    "Gastronomiebereich",
    "Aire de restauration",
    "Zona de restauración",
    "ساحة مطاعم",
    "美食广场"
  ],
  "Common seating area": [
    "Ortak oturma alanı",
    "Gemeinsamer Sitzbereich",
    "Espace d’assise commun",
    "Zona común de asientos",
    "منطقة جلوس مشتركة",
    "公共休息区"
  ],
  "Dining area": [
    "Yemek alanı",
    "Essbereich",
    "Espace repas",
    "Zona de comedor",
    "منطقة طعام",
    "用餐区"
  ],
  "Service counter": [
    "Servis tezgâhı",
    "Servicetheke",
    "Comptoir de service",
    "Mostrador de servicio",
    "منضدة خدمة",
    "服务台"
  ],
  "Commercial kitchen": [
    "Ticari mutfak",
    "Gewerbeküche",
    "Cuisine professionnelle",
    "Cocina comercial",
    "مطبخ تجاري",
    "商用厨房"
  ],
  "Outdoor seating": [
    "Açık oturma alanı",
    "Außensitzbereich",
    "Terrasse extérieure",
    "Asientos al aire libre",
    "جلسات خارجية",
    "室外座位区"
  ],
  "Lobby": [
    "Lobi",
    "Lobby",
    "Hall d’accueil",
    "Vestíbulo",
    "ردهة",
    "大堂"
  ],
  "Guest room": [
    "Misafir odası",
    "Gästezimmer",
    "Chambre d’hôtes",
    "Habitación de huéspedes",
    "غرفة ضيوف",
    "客房"
  ],
  "Production floor": [
    "Üretim alanı",
    "Produktionsfläche",
    "Zone de production",
    "Área de producción",
    "منطقة الإنتاج",
    "生产区"
  ],
  "Assembly area": [
    "Montaj alanı",
    "Montagebereich",
    "Zone d’assemblage",
    "Área de montaje",
    "منطقة تجميع",
    "装配区"
  ],
  "Storage area": [
    "Depolama alanı",
    "Lagerbereich",
    "Zone de stockage",
    "Área de almacenamiento",
    "منطقة تخزين",
    "存储区"
  ],
  "Staff area": [
    "Personel alanı",
    "Personalbereich",
    "Espace du personnel",
    "Zona de personal",
    "منطقة الموظفين",
    "员工区"
  ],
  "Packing area": [
    "Paketleme alanı",
    "Verpackungsbereich",
    "Zone d’emballage",
    "Área de embalaje",
    "منطقة تعبئة",
    "包装区"
  ],
  "Workstation area": [
    "Çalışma istasyonları",
    "Arbeitsplatzbereich",
    "Zone de postes de travail",
    "Zona de puestos de trabajo",
    "منطقة محطات العمل",
    "工作站区"
  ],
  "Patio": [
    "Veranda",
    "Innenhofterrasse",
    "Patio",
    "Patio",
    "فناء خارجي",
    "庭院露台"
  ],
  "Play area": [
    "Oyun alanı",
    "Spielbereich",
    "Aire de jeux",
    "Zona de juegos",
    "منطقة لعب",
    "游乐区"
  ],
  "Event area": [
    "Etkinlik alanı",
    "Veranstaltungsbereich",
    "Espace événementiel",
    "Zona de eventos",
    "منطقة فعاليات",
    "活动区"
  ],
  "Service area": [
    "Hizmet alanı",
    "Servicebereich",
    "Zone de service",
    "Zona de servicio",
    "منطقة خدمة",
    "服务区"
  ],
  "Waiting area": [
    "Bekleme alanı",
    "Wartebereich",
    "Salle d’attente",
    "Zona de espera",
    "منطقة انتظار",
    "等候区"
  ],
  "Styling stations": [
    "Saç tasarım istasyonları",
    "Frisierplätze",
    "Postes de coiffure",
    "Puestos de peluquería",
    "محطات تصفيف الشعر",
    "美发工位"
  ],
  "Training area": [
    "Antrenman alanı",
    "Trainingsbereich",
    "Zone d’entraînement",
    "Área de entrenamiento",
    "منطقة تدريب",
    "训练区"
  ],
  "Locker room": [
    "Soyunma odası",
    "Umkleideraum",
    "Vestiaire",
    "Vestuarios",
    "غرفة تبديل الملابس",
    "更衣室"
  ],
  "Treatment room": [
    "Tedavi odası",
    "Behandlungsraum",
    "Salle de soins",
    "Sala de tratamiento",
    "غرفة علاج",
    "诊疗室"
  ],
  "Display area": [
    "Ürün sergileme alanı",
    "Ausstellungsbereich",
    "Zone d’exposition",
    "Zona de exhibición",
    "منطقة عرض",
    "展览区"
  ],
  "Relaxation area": [
    "Dinlenme alanı",
    "Entspannungsbereich",
    "Espace de détente",
    "Zona de relajación",
    "منطقة استرخاء",
    "放松区"
  ],
  "Classroom": [
    "Sınıf",
    "Klassenzimmer",
    "Salle de classe",
    "Aula",
    "فصل دراسي",
    "教室"
  ],
  "Library room": [
    "Kütüphane alanı",
    "Bibliotheksraum",
    "Salle de bibliothèque",
    "Sala de biblioteca",
    "قاعة مكتبة",
    "图书馆室"
  ],
  "Science lab": [
    "Fen laboratuvarı",
    "Naturwissenschaftliches Labor",
    "Laboratoire scientifique",
    "Laboratorio de ciencias",
    "مختبر علوم",
    "科学实验室"
  ],
  "Computer lab": [
    "Bilgisayar laboratuvarı",
    "Computerraum",
    "Salle informatique",
    "Aula de informática",
    "مختبر حاسوب",
    "计算机教室"
  ],
  "Art room": [
    "Sanat atölyesi",
    "Kunstraum",
    "Salle d’arts plastiques",
    "Aula de arte",
    "غرفة فنون",
    "美术教室"
  ],
  "School cafeteria": [
    "Okul yemekhanesi",
    "Schulmensa",
    "Cantine scolaire",
    "Comedor escolar",
    "مقصف المدرسة",
    "学校食堂"
  ],
  "Play room": [
    "Oyun odası",
    "Spielzimmer",
    "Salle de jeux",
    "Sala de juegos",
    "غرفة لعب",
    "游戏室"
  ],
  "Rest area": [
    "Uyku ve dinlenme alanı",
    "Ruhebereich",
    "Espace de repos",
    "Zona de descanso",
    "منطقة استراحة",
    "休息区"
  ],
  "Lecture hall": [
    "Amfi",
    "Hörsaal",
    "Amphithéâtre",
    "Aula magna",
    "قاعة محاضرات",
    "阶梯教室"
  ],
  "Seminar room": [
    "Seminer odası",
    "Seminarraum",
    "Salle de séminaire",
    "Sala de seminarios",
    "قاعة ندوات",
    "研讨室"
  ],
  "Workshop classroom": [
    "Uygulamalı eğitim sınıfı",
    "Werkunterrichtsraum",
    "Salle d’atelier pédagogique",
    "Aula taller",
    "قاعة تدريب عملي",
    "实践教室"
  ],
  "Bookshelf area": [
    "Kitap rafları alanı",
    "Bücherregalbereich",
    "Espace de rayonnages",
    "Zona de estanterías",
    "منطقة رفوف الكتب",
    "书架区"
  ],
  "Quiet study area": [
    "Sessiz ders çalışma alanı",
    "Ruhiger Lernbereich",
    "Espace d’étude silencieux",
    "Zona de estudio silenciosa",
    "منطقة دراسة هادئة",
    "安静自习区"
  ],
  "Children's reading area": [
    "Çocuk okuma alanı",
    "Kinderlesebereich",
    "Espace lecture enfants",
    "Zona de lectura infantil",
    "منطقة قراءة للأطفال",
    "儿童阅读区"
  ],
  "Modern": [
    "Modern",
    "Modern",
    "Moderne",
    "Moderno",
    "حديث",
    "现代"
  ],
  "Scandinavian": [
    "İskandinav",
    "Skandinavisch",
    "Scandinave",
    "Escandinavo",
    "إسكندنافي",
    "北欧"
  ],
  "Warm minimalist": [
    "Sıcak minimalist",
    "Warmer Minimalismus",
    "Minimalisme chaleureux",
    "Minimalismo cálido",
    "بساطة دافئة",
    "暖调极简"
  ],
  "Contemporary luxury": [
    "Modern lüks",
    "Zeitgenössischer Luxus",
    "Luxe contemporain",
    "Lujo contemporáneo",
    "فخامة معاصرة",
    "当代轻奢"
  ],
  "Classic": [
    "Klasik",
    "Klassisch",
    "Classique",
    "Clásico",
    "كلاسيكي",
    "经典"
  ],
  "Mediterranean": [
    "Akdeniz",
    "Mediterran",
    "Méditerranéen",
    "Mediterráneo",
    "متوسطي",
    "地中海"
  ],
  "Natural": [
    "Doğal",
    "Natürlich",
    "Naturel",
    "Natural",
    "طبيعي",
    "自然"
  ],
  "Brand-led": [
    "Marka odaklı",
    "Markenorientiert",
    "Axé sur la marque",
    "Orientado a la marca",
    "مرتبط بالعلامة",
    "品牌导向"
  ],
  "Space category": [
    "Mekân kategorisi",
    "Raumkategorie",
    "Catégorie d’espace",
    "Categoría de espacio",
    "فئة المساحة",
    "空间类别"
  ],
  "Space type": [
    "Mekân türü",
    "Raumtyp",
    "Type d’espace",
    "Tipo de espacio",
    "نوع المساحة",
    "空间类型"
  ],
  "Area": [
    "Alan",
    "Bereich",
    "Zone",
    "Zona",
    "المنطقة",
    "区域"
  ],
  "Project purpose": [
    "Proje amacı",
    "Projektzweck",
    "Objectif du projet",
    "Objetivo del proyecto",
    "هدف المشروع",
    "项目用途"
  ],
  "Personal or business design": [
    "Kişisel veya işletme tasarımı",
    "Private oder geschäftliche Gestaltung",
    "Aménagement personnel ou professionnel",
    "Diseño personal o empresarial",
    "تصميم شخصي أو تجاري",
    "个人或商业设计"
  ],
  "For sale": [
    "Satılık",
    "Zum Verkauf",
    "À vendre",
    "En venta",
    "للبيع",
    "出售"
  ],
  "For rent": [
    "Kiralık",
    "Zur Vermietung",
    "À louer",
    "En alquiler",
    "للإيجار",
    "出租"
  ],
  "DESIGN CONCEPT": [
    "TASARIM KONSEPTİ",
    "GESTALTUNGSKONZEPT",
    "CONCEPT D’AMÉNAGEMENT",
    "CONCEPTO DE DISEÑO",
    "تصور تصميمي",
    "设计概念"
  ],
  "VIRTUALLY STAGED": [
    "SANAL DEKORASYON",
    "VIRTUELL EINGERICHTET",
    "AMÉNAGEMENT VIRTUEL",
    "DECORADO VIRTUALMENTE",
    "تأثيث افتراضي",
    "虚拟布置"
  ],
  "Choose your space": [
    "Mekânınızı seçin",
    "Wählen Sie Ihren Raum",
    "Choisissez votre espace",
    "Elige tu espacio",
    "اختر مساحتك",
    "选择空间"
  ],
  "Open studio with selection": [
    "Seçimle stüdyoyu aç",
    "Studio mit Auswahl öffnen",
    "Ouvrir le studio avec la sélection",
    "Abrir el estudio con la selección",
    "افتح الاستوديو مع الاختيار",
    "按当前选择打开工作室"
  ],
  "Concept preview": [
    "Konsept önizlemesi",
    "Konzeptvorschau",
    "Aperçu du concept",
    "Vista previa del concepto",
    "معاينة المفهوم",
    "概念预览"
  ],
  "Design scope": [
    "Tasarım kapsamı",
    "Gestaltungsumfang",
    "Périmètre de conception",
    "Alcance de diseño",
    "نطاق التصميم",
    "设计范围"
  ],
  "Selected space": [
    "Seçili mekân",
    "Gewählter Raum",
    "Espace sélectionné",
    "Espacio seleccionado",
    "المساحة المحددة",
    "已选空间"
  ],
  "No account needed to explore options.": [
    "Seçenekleri keşfetmek için hesap gerekmez.",
    "Zum Erkunden ist kein Konto erforderlich.",
    "Aucun compte requis pour explorer les options.",
    "No necesitas una cuenta para explorar las opciones.",
    "لا يلزم حساب لاستكشاف الخيارات.",
    "浏览选项无需账户。"
  ],
  "Concepts are visual suggestions, not measured plans.": [
    "Konseptler görsel öneridir; ölçülü plan değildir.",
    "Konzepte sind visuelle Vorschläge, keine maßstäblichen Pläne.",
    "Les concepts sont des suggestions visuelles, pas des plans cotés.",
    "Los conceptos son sugerencias visuales, no planos acotados.",
    "التصورات اقتراحات بصرية وليست مخططات هندسية مقاسة.",
    "概念仅为视觉建议，并非测量图纸。"
  ]
};
export function hasSpaceCatalogLabel(key:string){return Object.prototype.hasOwnProperty.call(labels,key);}
export function spaceCatalogLabel(lang:CatalogLocale,key:string){return lang==="en"?key:hasSpaceCatalogLabel(key)?labels[key][catalogLocales.indexOf(lang)-1]||key:key;}

