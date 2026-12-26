export const stagingCopy={
  "en": [
    "AI Space Design & Virtual Staging",
    "Crelavo AI Space Design is a visual planning studio for homes, offices, shops, restaurants, factories, gardens and schools. Upload a space photo, explore furnishing concepts across four budget levels, choose a target market and brand colors, and preview presentation options. Automatic AI production and commercial downloads are not yet available.",
    "Empty",
    "Furnished",
    "Open staging studio",
    "Choose a style and budget independently. AI generation is in internal testing; commercial image and video downloads are not yet available.",
    "Choose a furnishing level independently of style. Add your own furniture cutouts or import a furnished photo. Automatic AI furnishing is in owner testing.",
    "Economy · Mid-range · Luxury · Ultra luxury"
  ],
  "tr": [
    "Yapay Zekâ Mekân Tasarımı ve Sanal Dekorasyon",
    "Crelavo Yapay Zekâ Mekân Tasarımı; ev, ofis, mağaza, restoran, fabrika, bahçe ve okullar için görsel planlama stüdyosudur. Mekân fotoğrafınızı yükleyin, dört bütçe seviyesini karşılaştırın, hedef pazarı ve marka renklerini seçin, sunum seçeneklerini inceleyin. Otomatik AI üretimi ve ticari indirmeler henüz açık değildir.",
    "Boş",
    "Döşenmiş",
    "Dekorasyon stüdyosunu aç",
    "Tarz ve bütçeyi ayrı seçin. AI üretimi yönetici testinde; ticari görsel ve video indirme henüz açık değil.",
    "Dekorasyon tarzından bağımsız bir döşeme seviyesi seçin. Kendi mobilya görsellerinizi ekleyin veya döşenmiş fotoğraf yükleyin. Otomatik döşeme şu anda yönetici testinde.",
    "Ekonomik · Orta sınıf · Lüks · Ultra lüks"
  ],
  "de": [
    "KI-Raumgestaltung und virtuelles Staging",
    "Entdecken Sie Konzepte für Wohnungen, Büros, Geschäfte, Restaurants, Fabriken, Gärten, Dienstleistungsbetriebe und Schulen. Vergleichen Sie vier Budgetstufen.",
    "Leer",
    "Möbliert",
    "Studio öffnen",
    "Stil und Budget getrennt wählen. KI-Erstellung im internen Test; kommerzielle Downloads noch nicht verfügbar.",
    "Wählen Sie Stil und Preisklasse getrennt. Platzieren Sie eigene Möbelbilder oder laden Sie ein möbliertes Foto hoch. Die automatische Einrichtung wird intern getestet.",
    "Einfach · Mittelklasse · Luxus · Ultra-Luxus"
  ],
  "fr": [
    "Aménagement IA et home staging virtuel",
    "Explorez des concepts pour logements, bureaux, commerces, restaurants, usines, jardins, services et écoles. Comparez quatre budgets.",
    "Vide",
    "Meublé",
    "Ouvrir le studio",
    "Choisissez le style et le budget séparément. Génération IA en test interne ; téléchargements commerciaux non disponibles.",
    "Choisissez le style et la gamme séparément. Ajoutez vos meubles détourés ou une photo meublée. L’ameublement automatique est en test interne.",
    "Économique · Milieu de gamme · Luxe · Très grand luxe"
  ],
  "es": [
    "Diseño de espacios con IA y decoración virtual",
    "Explora conceptos para viviendas, oficinas, tiendas, restaurantes, fábricas, jardines, servicios y escuelas. Compara cuatro presupuestos.",
    "Vacío",
    "Amueblado",
    "Abrir el estudio",
    "Elige estilo y presupuesto por separado. Generación IA en pruebas internas; descargas comerciales aún no disponibles.",
    "Elige el estilo y la gama por separado. Añade recortes de muebles o una foto amueblada. La decoración automática está en pruebas internas.",
    "Económica · Media · Lujo · Ultra lujo"
  ],
  "zh": [
    "AI 空间设计与虚拟布置",
    "探索住宅、办公室、商店、餐厅、工厂、花园、服务场所和学校的设计方案，对比四种预算档次。",
    "空房",
    "布置后",
    "打开工作室",
    "分别选择风格与预算。AI 生成正在内部测试，商业图片及视频下载尚未开放。",
    "分别选择装修风格和家具档次，添加家具抠图或上传布置后的照片。自动布置功能正在内部测试。",
    "经济型 · 中档 · 豪华 · 超豪华"
  ],
  "ar": [
    "تصميم المساحات بالذكاء الاصطناعي والتأثيث الافتراضي",
    "استكشف تصاميم المنازل والمكاتب والمتاجر والمطاعم والمصانع والحدائق ومراكز الخدمات والمدارس وقارن أربع فئات للميزانية.",
    "فارغ",
    "مفروش",
    "افتح الاستوديو",
    "اختر النمط والميزانية بشكل مستقل. التوليد بالذكاء الاصطناعي قيد الاختبار الداخلي والتنزيل التجاري غير متاح بعد.",
    "اختر النمط ومستوى الأثاث بشكل مستقل. أضف صور أثاث مفرغة أو صورة للمكان بعد التأثيث. التأثيث التلقائي قيد الاختبار الداخلي.",
    "اقتصادي · متوسط · فاخر · فائق الفخامة"
  ]
} as const;
export type StagingLocale=keyof typeof stagingCopy;
export const stagingLocales=Object.keys(stagingCopy) as StagingLocale[];
export const stagingPath=(locale:StagingLocale)=>locale==="en"?"/ai-space-design":locale==="tr"?"/tr/ai-mekan-tasarimi":"/"+locale+"/virtual-staging";
export const stagingTags={en:"en-US",tr:"tr-TR",de:"de-DE",fr:"fr-FR",es:"es",ar:"ar",zh:"zh-Hans"} as const;
export const stagingLanguages:Record<string,string>=Object.fromEntries([...stagingLocales.map(code=>[stagingTags[code],"https://www.crelavo.com"+stagingPath(code)]),["x-default","https://www.crelavo.com/ai-space-design"]]);