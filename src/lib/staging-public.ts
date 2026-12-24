export const stagingCopy={
  "en": [
    "Virtual staging for real estate",
    "Show buyers and tenants how furniture fits an empty apartment, villa or office. Compare your own photos and export a labeled JPG.",
    "Empty",
    "Furnished",
    "Open staging studio",
    "AI illustration • Drag to compare",
    "Choose a furnishing level independently of style. Add your own furniture cutouts or import a furnished photo. Automatic AI furnishing is in owner testing.",
    "Economy · Mid-range · Luxury · Ultra luxury"
  ],
  "tr": [
    "Emlak için sanal dekorasyon",
    "Boş daire, villa veya ofisin nasıl döşenebileceğini alıcı ve kiracılara gösterin. Kendi fotoğraflarınızı karşılaştırın ve etiketli JPG indirin.",
    "Boş",
    "Döşenmiş",
    "Dekorasyon stüdyosunu aç",
    "Yapay zekâ ile hazırlanmış örnek • Karşılaştırmak için sürükleyin",
    "Dekorasyon tarzından bağımsız bir döşeme seviyesi seçin. Kendi mobilya görsellerinizi ekleyin veya döşenmiş fotoğraf yükleyin. Otomatik döşeme şu anda yönetici testinde.",
    "Ekonomik · Orta sınıf · Lüks · Ultra lüks"
  ],
  "de": [
    "Virtuelles Home Staging",
    "Zeigen Sie Interessenten, wie sich eine Wohnung, Villa oder ein Büro einrichten lässt. Vergleichen Sie Fotos und exportieren Sie ein gekennzeichnetes JPG.",
    "Leer",
    "Möbliert",
    "Studio öffnen",
    "KI-Beispiel • Zum Vergleichen ziehen",
    "Wählen Sie Stil und Preisklasse getrennt. Platzieren Sie eigene Möbelbilder oder laden Sie ein möbliertes Foto hoch. Die automatische Einrichtung wird intern getestet.",
    "Einfach · Mittelklasse · Luxus · Ultra-Luxus"
  ],
  "fr": [
    "Home staging virtuel",
    "Présentez un appartement, une villa ou un bureau à vendre ou à louer. Comparez vos photos et exportez un JPG avec une mention de simulation.",
    "Vide",
    "Meublé",
    "Ouvrir le studio",
    "Illustration IA • Faites glisser pour comparer",
    "Choisissez le style et la gamme séparément. Ajoutez vos meubles détourés ou une photo meublée. L’ameublement automatique est en test interne.",
    "Économique · Milieu de gamme · Luxe · Très grand luxe"
  ],
  "es": [
    "Decoración virtual de inmuebles",
    "Muestra un piso, una villa o una oficina en venta o alquiler. Compara tus fotos y descarga un JPG con la indicación de decoración virtual.",
    "Vacío",
    "Amueblado",
    "Abrir el estudio",
    "Ejemplo con IA • Desliza para comparar",
    "Elige el estilo y la gama por separado. Añade recortes de muebles o una foto amueblada. La decoración automática está en pruebas internas.",
    "Económica · Media · Lujo · Ultra lujo"
  ],
  "zh": [
    "房产虚拟布置",
    "为买家或租客展示公寓、别墅或办公室的布置方案。对比照片并下载带虚拟布置标识的 JPG。",
    "空房",
    "布置后",
    "打开工作室",
    "AI 示例 • 拖动对比",
    "分别选择装修风格和家具档次，添加家具抠图或上传布置后的照片。自动布置功能正在内部测试。",
    "经济型 · 中档 · 豪华 · 超豪华"
  ],
  "ar": [
    "تأثيث افتراضي للعقارات",
    "اعرض شقة أو فيلا أو مكتباً للبيع أو الإيجار. قارن صورك ونزّل صورة JPG تحمل إشارة إلى التأثيث الافتراضي.",
    "فارغ",
    "مفروش",
    "افتح الاستوديو",
    "مثال بالذكاء الاصطناعي • اسحب للمقارنة",
    "اختر النمط ومستوى الأثاث بشكل مستقل. أضف صور أثاث مفرغة أو صورة للمكان بعد التأثيث. التأثيث التلقائي قيد الاختبار الداخلي.",
    "اقتصادي · متوسط · فاخر · فائق الفخامة"
  ]
} as const;
export type StagingLocale=keyof typeof stagingCopy;
export const stagingLocales=Object.keys(stagingCopy) as StagingLocale[];
export const stagingPath=(locale:StagingLocale)=>(locale==="en"?"":"/"+locale)+"/virtual-staging";
export const stagingTags={en:"en-US",tr:"tr-TR",de:"de-DE",fr:"fr-FR",es:"es",ar:"ar",zh:"zh-Hans"} as const;
export const stagingLanguages:Record<string,string>=Object.fromEntries([...stagingLocales.map(code=>[stagingTags[code],"https://www.crelavo.com"+stagingPath(code)]),["x-default","https://www.crelavo.com/virtual-staging"]]);