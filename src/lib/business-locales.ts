import {expansionLocales,expansionPath} from "./category-expansion-copy";
export const businessLocales=["en","tr","de","fr","zh","es","ar"] as const;
export type BusinessLocale=typeof businessLocales[number];
export const businessPath=(locale:BusinessLocale)=> locale==="en"?"/business":"/"+locale+"/ecommerce-creative-packages";
export const businessLanguageLinks={"en-US":businessPath("en"),"tr-TR":businessPath("tr"),"de-DE":businessPath("de"),"fr-FR":businessPath("fr"),"zh-Hans":businessPath("zh"),es:businessPath("es"),ar:businessPath("ar"),...Object.fromEntries(expansionLocales.map(l=>[l,expansionPath(l,"business")])),"x-default":businessPath("en")};
export const businessCopy = {
  "tr": {
    "title": "Ürün Fotoğraf Çekimi ve Yapay Zekâ Reklam Videoları | Crelavo",
    "description": "Trendyol, Amazon, Shopify ve markalar için ürün fotoğrafı, reklam videosu, AI influencer ve aylık kreatif paket tekliflerini karşılaştırın.",
    "questions": [
      [
        "Yıllık paket nasıl hesaplanır?",
        "Starter / Growth — Yıllık ödemede 12 aylık toplam üzerinden %20 indirim uygulanır. Her ay paketinizdeki sayıda yeni içerik teslim edilir. Premium — USD 2,500."
      ],
      [
        "Ürün görselleri ticari amaçla kullanılabilir mi?",
        "Kaynak materyal izinleri ve sağlayıcı kullanım koşulları üretimden önce doğrulanır."
      ],
      [
        "Otomatik yayın yapılır mı?",
        "Hayır. Bu teklif akışı sosyal medya veya mağaza hesabını bağlamaz."
      ]
    ],
    "faq": "Sık sorulan sorular"
  },
  "de": {
    "title": "Produktfotografie und KI-Werbevideos für Unternehmen | Crelavo",
    "description": "Vergleichen Sie kreative Monats- und Jahresangebote für Produktbilder, Werbevideos und digitale Markenfiguren im E-Commerce.",
    "questions": [
      [
        "Wie wird der Jahrespreis berechnet?",
        "Starter / Growth — Bei jährlicher Zahlung erhalten Sie 20 % Rabatt auf zwölf Monatsbeträge. Die Liefermengen gelten weiterhin pro Monat. Premium — USD 2,500."
      ],
      [
        "Darf ich die Inhalte kommerziell nutzen?",
        "Die Rechte an Vorlagen und die Bedingungen des Anbieters werden vor der Produktion geprüft."
      ],
      [
        "Werden Anzeigen automatisch veröffentlicht?",
        "Nein. Eine Anfrage verbindet keine Social-Media- oder Shop-Konten."
      ]
    ],
    "faq": "Häufige Fragen"
  },
  "fr": {
    "title": "Photographie produit et vidéos publicitaires IA | Crelavo",
    "description": "Comparez les offres créatives mensuelles et annuelles pour les visuels produit, les vidéos publicitaires et les personnages de marque.",
    "questions": [
      [
        "Comment le prix annuel est-il calculé ?",
        "Starter / Growth — Le paiement annuel donne droit à une remise de 20 % sur douze mensualités. Les volumes de livraison restent mensuels. Premium — USD 2,500."
      ],
      [
        "Puis-je utiliser les contenus commercialement ?",
        "Les autorisations et les conditions des fournisseurs sont vérifiées avant production."
      ],
      [
        "Les publicités sont-elles publiées automatiquement ?",
        "Non. La demande ne connecte aucun compte social ou marchand."
      ]
    ],
    "faq": "Questions fréquentes"
  },
  "zh": {
    "title": "AI 电商产品图片与广告视频制作方案 | Crelavo",
    "description": "比较面向跨境电商品牌的月度与年度创意报价，规划产品图片、广告视频及品牌数字人。",
    "questions": [
      [
        "年度价格如何计算？",
        "Starter / Growth — 按年支付可享受十二个月总价八折优惠。每月交付数量不变。 Premium — USD 2,500."
      ],
      [
        "生成内容可以商用吗？",
        "制作前需要确认参考素材授权及供应商的使用条款。"
      ],
      [
        "是否自动发布广告？",
        "不会。此报价流程不会自动连接社交账号或店铺。"
      ]
    ],
    "faq": "常见问题"
  },
  "en": {
    "title": "Monthly Product Photography & Video Ads for E-Commerce Brands | Crelavo",
    "description": "Compare monthly and annual ecommerce creative packages for product photography, short video ads and brand assets. Review deliverables, pricing and availability before ordering.",
    "faq": "Frequently asked questions",
    "questions": [
      [
        "How does annual billing work?",
        "Starter / Growth — Pay for twelve months at a 20% discount. Your content allowance renews each month. Premium — USD 2,500."
      ],
      [
        "Can I use the work commercially?",
        "We review reference permissions and provider terms with you before production."
      ],
      [
        "Do you publish the ads?",
        "We deliver approved files. Publishing and ad placement are separate."
      ]
    ]
  },
  "es": {
    "title": "Fotografía de producto, publicidad con IA y contenido mensual | Crelavo",
    "description": "Compara paquetes creativos mensuales y anuales de fotografía de producto y vídeos publicitarios para ecommerce. Consulta las entregas, los precios y la disponibilidad.",
    "faq": "Preguntas frecuentes",
    "questions": [
      [
        "¿Cómo funciona el pago anual?",
        "Starter / Growth — Se aplica un 20 % de descuento sobre doce mensualidades. Las cantidades se renuevan cada mes. Premium — USD 2,500."
      ],
      [
        "¿Puedo usar el material con fines comerciales?",
        "Revisamos los permisos y las condiciones de uso antes de producir el contenido."
      ],
      [
        "¿Publicáis los anuncios?",
        "Entregamos los archivos aprobados. La publicación se acuerda por separado."
      ]
    ]
  },
  "ar": {
    "title": "تصوير المنتجات وإعلانات الفيديو وباقات المحتوى الشهرية",
    "description": "قارن باقات تصوير المنتجات وإعلانات الفيديو الشهرية والسنوية للتجارة الإلكترونية، وتحقق من الأسعار والمحتوى المتاح قبل الطلب.",
    "faq": "الأسئلة الشائعة",
    "questions": [
      [
        "كيف يُحسب السعر السنوي؟",
        "Starter / Growth — يُخصم 20٪ من مجموع رسوم اثني عشر شهراً وتتجدد كميات المحتوى شهرياً. Premium — USD 2,500."
      ],
      [
        "هل يمكن استخدام المحتوى تجارياً؟",
        "نراجع أذونات المواد المرجعية وشروط الاستخدام قبل الإنتاج."
      ],
      [
        "هل تنشرون الإعلانات؟",
        "نسلم الملفات المعتمدة ونتفق على النشر بشكل منفصل."
      ]
    ]
  }
} as const;
