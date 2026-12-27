import {finalCategorySeeds,finalCategoryTarget} from "./final-category-locales";
import {workflowLocaleSeeds,workflowLocaleTarget} from "./creative-workflow-locales";
import {expandedCreativeSeeds,expandedCreativeTarget} from "./creative-category-expansion";
import {creativeLocaleSeeds,creativeLocaleTarget} from "./creative-locale-profiles";
import {categoryIntentSeeds,categoryIntentTarget} from "./category-search-intents";
import {etsyResearchSeeds,etsySellerPaths} from "./etsy-seller-campaign";
// Editorial seed candidates, not measured rankings or search volumes.
// No URL is created from a keyword. Null means mapping/editorial review required.
export const seoKeywordClusters=[
  {
    "id": "video",
    "label": "AI video",
    "enPath": "/ai-video-generator",
    "trPath": "/tr/yapay-zeka-video-uretici",
    "en": [
      "ai video generator",
      "ai video maker",
      "ai video creation",
      "ai video creator",
      "ai generated video",
      "video ai",
      "ai cinematic video generator",
      "ai short video generator",
      "ai video production tool",
      "ai video generator for creators"
    ],
    "tr": [
      "yapay zeka video oluşturma",
      "yapay zeka ile video oluşturma",
      "yapay zeka video yapma",
      "yapay zeka video üretici",
      "ai video oluşturma",
      "yapay zeka video hazırlama",
      "yapay zeka video programı",
      "yapay zeka ile kısa video yapma",
      "yapay zeka sinematik video",
      "yapay zeka video üretimi"
    ]
  },
  {
    "id": "text-video",
    "label": "Metinden video",
    "enPath": "/products/text-to-video",
    "trPath": "/tr/metinden-video-olusturma",
    "en": [
      "text to video ai",
      "text to video generator",
      "ai text to video",
      "script to video ai",
      "prompt to video ai",
      "generate video from text",
      "ai video from text",
      "text to video maker",
      "story to video ai",
      "ai script to video generator"
    ],
    "tr": [
      "metinden video oluşturma",
      "yazıyı videoya çevirme",
      "metni videoya dönüştürme",
      "yazıdan video yapma",
      "yapay zeka metinden video",
      "senaryodan video oluşturma",
      "metinden video yapay zeka",
      "yazı ile video oluşturma",
      "ai text to video",
      "komut ile video oluşturma"
    ]
  },
  {
    "id": "image-video",
    "label": "Görselden video",
    "enPath": "/products/image-to-video",
    "trPath": "/tr/fotograftan-video-olusturma",
    "en": [
      "image to video ai",
      "image to video generator",
      "photo to video ai",
      "animate image ai",
      "picture to video ai",
      "ai photo animation",
      "animate photo ai",
      "turn image into video",
      "ai image motion",
      "product image to video"
    ],
    "tr": [
      "fotoğrafı videoya çevirme",
      "görselden video oluşturma",
      "resimden video yapma",
      "fotoğrafı hareketlendirme",
      "yapay zeka fotoğraf canlandırma",
      "fotoğraftan video oluşturma",
      "görseli videoya dönüştürme",
      "ai fotoğraf hareketlendirme",
      "resim canlandırma yapay zeka",
      "ürün fotoğrafından video"
    ]
  },
  {
    "id": "image",
    "label": "Görsel üretimi",
    "enPath": "/products/image",
    "trPath": "/tr/yapay-zeka-gorsel-olusturucu",
    "en": [
      "ai image generator",
      "ai photo generator",
      "text to image ai",
      "ai art generator",
      "ai picture generator",
      "ai image creator",
      "ai image maker",
      "ai poster generator",
      "ai banner generator",
      "ai social media image generator"
    ],
    "tr": [
      "yapay zeka görsel oluşturma",
      "yapay zeka resim oluşturma",
      "yapay zeka fotoğraf oluşturma",
      "yapay zeka ile görsel üretme",
      "metinden görsel oluşturma",
      "yapay zeka çizim yapma",
      "ai görsel oluşturucu",
      "yapay zeka afiş tasarımı",
      "yapay zeka banner oluşturma",
      "yapay zeka sosyal medya görseli"
    ]
  },
  {
    "id": "product-photo",
    "label": "Ürün fotoğrafı",
    "enPath": "/products/ai-product-photography",
    "trPath": "/tr/yapay-zeka-urun-fotografi",
    "en": [
      "ai product photography",
      "ai product photo generator",
      "ai ecommerce photography",
      "ai product image generator",
      "product photo ai",
      "ai product photoshoot",
      "ai product background generator",
      "ai fashion model generator",
      "ai catalog photography",
      "ai product mockup generator"
    ],
    "tr": [
      "yapay zeka ürün fotoğrafı",
      "yapay zeka ile ürün fotoğrafı çekme",
      "ürün fotoğrafı oluşturma",
      "ai ürün görseli",
      "e ticaret ürün fotoğrafı",
      "ürün arka planı oluşturma",
      "yapay zeka ürün görseli",
      "yapay zeka moda modeli",
      "yapay zeka katalog görseli",
      "yapay zeka ürün çekimi"
    ]
  },
  {
    "id": "product-video",
    "label": "Ürün videosu",
    "enPath": "/ai-product-video-generator",
    "trPath": "/tr/yapay-zeka-urun-videosu",
    "en": [
      "ai product video generator",
      "product video maker",
      "ecommerce video generator",
      "ai product demo video",
      "product image to ad video",
      "ai product launch video",
      "product showcase video maker",
      "product promo video generator",
      "ai ecommerce video ads",
      "product link to video ai"
    ],
    "tr": [
      "ürün tanıtım videosu yapma",
      "yapay zeka ürün videosu",
      "ürün reklam videosu hazırlama",
      "e ticaret ürün videosu",
      "ürün videosu oluşturma",
      "ürün linkinden video",
      "ürün tanıtım filmi hazırlama",
      "ai ürün videosu",
      "ürün fotoğrafından reklam videosu",
      "yapay zeka ürün tanıtımı"
    ]
  },
  {
    "id": "ads",
    "label": "Reklam ve UGC",
    "enPath": "/ai-ecommerce-campaign-generator",
    "trPath": "/tr/yapay-zeka-reklam-kampanyasi",
    "en": [
      "ai ad video generator",
      "ai advertising video maker",
      "ai ugc video generator",
      "ai ad creator",
      "ai marketing video generator",
      "ai video ads",
      "ai social media ad generator",
      "ai commercial video maker",
      "ai instagram ad generator",
      "ai tiktok ad generator"
    ],
    "tr": [
      "yapay zeka reklam videosu",
      "yapay zeka ile reklam hazırlama",
      "yapay zeka reklam oluşturucu",
      "ai reklam videosu",
      "yapay zeka ugc video",
      "instagram reklam videosu hazırlama",
      "tiktok reklam videosu yapma",
      "yapay zeka pazarlama videosu",
      "yapay zeka reklam filmi",
      "yapay zeka kampanya oluşturma"
    ]
  },
  {
    "id": "avatar",
    "label": "Avatar ve influencer",
    "enPath": "/products/avatar",
    "trPath": "/tr/yapay-zeka-avatar-olusturucu",
    "en": [
      "ai avatar generator",
      "ai influencer generator",
      "ai talking avatar",
      "ai spokesperson video",
      "ai digital human",
      "talking photo ai",
      "ai virtual influencer",
      "ai presenter video",
      "ai character video generator",
      "ai talking head generator"
    ],
    "tr": [
      "yapay zeka avatar oluşturma",
      "yapay zeka fenomen oluşturma",
      "yapay zeka influencer",
      "fotoğraf konuşturma",
      "yapay zeka konuşan avatar",
      "dijital insan oluşturma",
      "yapay zeka sunucu oluşturma",
      "konuşan fotoğraf yapma",
      "ai avatar oluşturucu",
      "yapay zeka sanal karakter"
    ]
  },
  {
    "id": "voice",
    "label": "Seslendirme ve dublaj",
    "enPath": "/products/voice-over",
    "trPath": "/tr/yapay-zeka-seslendirme",
    "en": [
      "ai voice generator",
      "text to speech ai",
      "ai voice over generator",
      "ai dubbing",
      "ai lip sync",
      "ai voice cloning",
      "ai narration generator",
      "ai video translator",
      "ai voiceover for videos",
      "ai speech generator"
    ],
    "tr": [
      "yapay zeka seslendirme",
      "metni sese çevirme",
      "yapay zeka ses oluşturma",
      "yapay zeka dublaj",
      "dudak senkronizasyonu",
      "yapay zeka ses klonlama",
      "yapay zeka anlatıcı sesi",
      "video seslendirme yapay zeka",
      "ai seslendirme",
      "yapay zeka metin okuma"
    ]
  },
  {
    "id": "editing",
    "label": "Video düzenleme",
    "enPath": "/products/video-tools",
    "trPath": "/tr/online-video-duzenleme-araclari",
    "en": [
      "ai video editor",
      "online video editor",
      "ai video editing tool",
      "ai video clipper",
      "automatic video editor",
      "ai shorts generator",
      "long video to short clips",
      "ai video trimming",
      "ai reels maker",
      "ai video highlights generator"
    ],
    "tr": [
      "online video düzenleme",
      "yapay zeka video düzenleme",
      "yapay zeka video editörü",
      "video kırpma",
      "otomatik video düzenleme",
      "uzun videodan kısa video yapma",
      "yapay zeka shorts oluşturma",
      "yapay zeka reels hazırlama",
      "yapay zeka video kesme",
      "otomatik video klip oluşturma"
    ]
  },
  {
    "id": "enhance",
    "label": "Video iyileştirme",
    "enPath": "/products/video-tools",
    "trPath": "/tr/online-video-duzenleme-araclari",
    "en": [
      "ai video upscaler",
      "ai video enhancer",
      "video quality enhancer",
      "video background remover",
      "remove object from video ai",
      "ai subtitle generator",
      "automatic captions generator",
      "upscale video to 4k",
      "ai video restoration",
      "ai video noise reduction"
    ],
    "tr": [
      "video kalitesi artırma",
      "yapay zeka video iyileştirme",
      "video çözünürlüğü artırma",
      "video arka plan kaldırma",
      "videodan obje silme",
      "otomatik altyazı oluşturma",
      "yapay zeka altyazı",
      "videoyu 4k yapma",
      "video netleştirme yapay zeka",
      "video gürültü azaltma"
    ]
  },
  {
    "id": "animation",
    "label": "Animasyon ve kısa film",
    "enPath": "/products/animation",
    "trPath": "/tr/yapay-zeka-animasyon-olusturucu",
    "en": [
      "ai animation generator",
      "stickman animation maker",
      "ai cartoon video generator",
      "ai animated video maker",
      "ai 3d animation generator",
      "ai 2d animation generator",
      "ai character animation",
      "ai short film maker",
      "ai cinematic short film",
      "ai explainer video animation"
    ],
    "tr": [
      "yapay zeka animasyon oluşturma",
      "çöp adam animasyonu yapma",
      "yapay zeka çizgi film yapma",
      "yapay zeka animasyon video",
      "yapay zeka 3d animasyon",
      "yapay zeka 2d animasyon",
      "karakter animasyonu oluşturma",
      "yapay zeka kısa film yapma",
      "yapay zeka film oluşturma",
      "animasyonlu anlatım videosu"
    ]
  },
  {
    "id": "music",
    "label": "Müzik klibi",
    "enPath": "/products/ai-music-video",
    "trPath": "/tr/yapay-zeka-muzik-klibi",
    "en": [
      "ai music video generator",
      "ai music video maker",
      "ai lyric video generator",
      "music visualizer ai",
      "song to video ai",
      "ai animated music video",
      "audio to video ai",
      "ai music clip maker",
      "ai lyric animation",
      "ai music visualizer generator"
    ],
    "tr": [
      "yapay zeka müzik klibi",
      "yapay zeka klip oluşturma",
      "şarkıya klip yapma",
      "şarkı sözü videosu oluşturma",
      "müzik görselleştirici",
      "sesten video oluşturma",
      "yapay zeka animasyonlu klip",
      "ai müzik videosu",
      "otomatik lyric video",
      "müzikten video oluşturma"
    ]
  },
  {
    "id": "website",
    "label": "Web sitesi ve uygulama",
    "enPath": "/ai-website-builder",
    "trPath": "/tr/yapay-zeka-web-sitesi-olusturucu",
    "en": [
      "ai website builder",
      "ai website generator",
      "ai landing page builder",
      "ai ecommerce website builder",
      "ai web design tool",
      "website builder ai",
      "ai portfolio website builder",
      "ai app builder",
      "ai saas builder",
      "ai business website builder"
    ],
    "tr": [
      "yapay zeka ile web sitesi yapma",
      "yapay zeka web sitesi oluşturma",
      "yapay zeka site yapma",
      "yapay zeka web tasarım",
      "yapay zeka açılış sayfası",
      "yapay zeka e ticaret sitesi",
      "yapay zeka portfolyo sitesi",
      "yapay zeka uygulama oluşturma",
      "yapay zeka saas oluşturma",
      "yapay zeka işletme sitesi"
    ]
  },
  {
    "id": "ecommerce",
    "label": "Pazaryeri ve mağaza",
    "enPath": "/ai-product-video-generator",
    "trPath": null,
    "en": [
      "shopify product video generator",
      "amazon product video generator",
      "trendyol product video",
      "woocommerce product video",
      "shopify ai product video",
      "amazon ai ad generator",
      "shopify video ad maker",
      "ecommerce creative generator",
      "product listing video maker",
      "ai marketplace ads"
    ],
    "tr": [
      "trendyol ürün videosu hazırlama",
      "trendyol ürün fotoğrafı",
      "trendyol reklam videosu",
      "amazon ürün videosu",
      "shopify ürün videosu",
      "trendyol ürün görseli",
      "amazon reklam videosu",
      "shopify reklam videosu",
      "pazaryeri ürün tanıtımı",
      "e ticaret reklam görseli"
    ]
  }
] as const;
export const seoLocalizedSeeds={
  "ar": [
    "إنشاء فيديو بالذكاء الاصطناعي",
    "توليد الصور بالذكاء الاصطناعي",
    "تحويل النص إلى فيديو",
    "تحويل الصور إلى فيديو",
    "تصوير المنتجات بالذكاء الاصطناعي",
    "إنشاء فيديو إعلاني",
    "إنشاء أفاتار بالذكاء الاصطناعي",
    "التعليق الصوتي بالذكاء الاصطناعي",
    "إزالة خلفية الفيديو",
    "تصميم موقع بالذكاء الاصطناعي"
  ],
  "zh": [
    "AI视频生成",
    "AI图片生成",
    "文生视频",
    "图生视频",
    "AI商品图",
    "AI商品视频",
    "AI数字人",
    "AI配音",
    "AI视频剪辑",
    "AI网站生成"
  ],
  "de": [
    "KI Video Generator",
    "KI Bildgenerator",
    "Text zu Video KI",
    "Bild zu Video KI",
    "KI Produktfotos",
    "KI Werbevideo",
    "KI Avatar Generator",
    "KI Sprecherstimme",
    "KI Video bearbeiten",
    "KI Website erstellen"
  ],
  "fr": [
    "générateur vidéo IA",
    "générateur image IA",
    "texte en vidéo IA",
    "image en vidéo IA",
    "photo produit IA",
    "vidéo publicitaire IA",
    "avatar IA",
    "voix off IA",
    "montage vidéo IA",
    "créateur site web IA"
  ],
  "es": [
    "generador de videos con IA",
    "generador de imágenes IA",
    "texto a video IA",
    "imagen a video IA",
    "fotos de productos con IA",
    "videos publicitarios IA",
    "generador de avatares IA",
    "voz en off IA",
    "editor de video IA",
    "crear página web con IA"
  ],
  "pt": [
    "gerador de vídeo IA",
    "gerador de imagens IA",
    "texto para vídeo IA",
    "imagem para vídeo IA",
    "fotos de produtos com IA",
    "vídeo publicitário IA",
    "avatar IA",
    "voz IA",
    "editor de vídeo IA",
    "criar site com IA"
  ],
  "hi": [
    "एआई वीडियो जनरेटर",
    "एआई इमेज जनरेटर",
    "टेक्स्ट से वीडियो",
    "फोटो से वीडियो",
    "एआई वॉइस जनरेटर",
    "एआई वेबसाइट बिल्डर"
  ]
} as const;
export const seoMarkets=[
  {
    "id": "TR",
    "label": "Türkiye",
    "locationName": "Turkey",
    "languages": [
      "tr",
      "en"
    ],
    "gscCountry": "TUR",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "US",
    "label": "ABD",
    "locationName": "United States",
    "languages": [
      "en"
    ],
    "gscCountry": "USA",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "GB",
    "label": "Birleşik Krallık",
    "locationName": "United Kingdom",
    "languages": [
      "en"
    ],
    "gscCountry": "GBR",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "CA",
    "label": "Kanada",
    "locationName": "Canada",
    "languages": [
      "en",
      "fr"
    ],
    "gscCountry": "CAN",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "AU",
    "label": "Avustralya",
    "locationName": "Australia",
    "languages": [
      "en"
    ],
    "gscCountry": "AUS",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "DE",
    "label": "Almanya",
    "locationName": "Germany",
    "languages": [
      "de",
      "en"
    ],
    "gscCountry": "DEU",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "FR",
    "label": "Fransa",
    "locationName": "France",
    "languages": [
      "fr",
      "en"
    ],
    "gscCountry": "FRA",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "ES",
    "label": "İspanya",
    "locationName": "Spain",
    "languages": [
      "es"
    ],
    "gscCountry": "ESP",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "BR",
    "label": "Brezilya",
    "locationName": "Brazil",
    "languages": [
      "pt"
    ],
    "gscCountry": "BRA",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "IN",
    "label": "Hindistan",
    "locationName": "India",
    "languages": [
      "en",
      "hi"
    ],
    "gscCountry": "IND",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "SG",
    "label": "Singapur",
    "locationName": "Singapore",
    "languages": [
      "en",
      "zh"
    ],
    "gscCountry": "SGP",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "CN",
    "label": "Çin ana karası",
    "locationName": "China",
    "languages": [
      "zh"
    ],
    "gscCountry": "CHN",
    "scope": "country",
    "engine": "baidu_bing",
    "locationNeedsVerification": false
  },
  {
    "id": "AE",
    "label": "Birleşik Arap Emirlikleri",
    "locationName": "United Arab Emirates",
    "languages": [
      "ar",
      "en"
    ],
    "gscCountry": "ARE",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "QA",
    "label": "Katar",
    "locationName": "Qatar",
    "languages": [
      "ar",
      "en"
    ],
    "gscCountry": "QAT",
    "scope": "country",
    "engine": "google",
    "locationNeedsVerification": false
  },
  {
    "id": "AE-DXB",
    "label": "Dubai (BAE)",
    "locationName": "Dubai,Dubai,United Arab Emirates",
    "languages": [
      "ar",
      "en"
    ],
    "gscCountry": "ARE",
    "scope": "city",
    "engine": "google",
    "locationNeedsVerification": true
  }
] as const;
export type SeoMarket=typeof seoMarkets[number];
export function seoMarketById(id:string){return seoMarkets.find(x=>x.id===id);}
export function seoSeeds(language:string,cluster="all"):string[]{
 if(cluster==="final-studio")return finalCategorySeeds(language);
 if(cluster==="workflow-studio")return workflowLocaleSeeds(language);
 if(cluster==="expanded-studio")return [...expandedCreativeSeeds(language),...workflowLocaleSeeds(language),...finalCategorySeeds(language)];
 if(cluster==="creative-studio")return creativeLocaleSeeds(language);
 if(cluster==="space-design"||cluster==="business-creative")return categoryIntentSeeds(language,cluster);
 if(cluster==="etsy")return language==="en"||language==="tr"?Array.from(etsyResearchSeeds[language]):[];
 const rows=cluster==="all"?seoKeywordClusters:seoKeywordClusters.filter(x=>x.id===cluster);
 if(language==="en"||language==="tr")return rows.flatMap(x=>Array.from(x[language]));
 if(Object.prototype.hasOwnProperty.call(seoLocalizedSeeds,language))return Array.from(seoLocalizedSeeds[language as keyof typeof seoLocalizedSeeds]);
 return [];
}
export function seoTarget(keyword:string,language:string):string|null{
 const key=keyword.trim().toLowerCase();
 if((language==="en"||language==="tr")&&Array.from(etsyResearchSeeds[language]).some(k=>k===key))return etsySellerPaths[language];
 const specific:Record<string,string>={"tr:çöp adam animasyonu yapma":"/tr/cubuk-adam-animasyonu","en:stickman animation maker":"/products/stickman-animation","tr:dudak senkronizasyonu":"/tr/yapay-zeka-dudak-senkronizasyonu","en:ai lip sync":"/products/lip-sync","tr:yapay zeka ses klonlama":"/tr/yapay-zeka-ses-klonlama","en:ai voice cloning":"/products/voice-clone","en:trendyol product video":"/trendyol-product-video","en:shopify product video generator":"/shopify-product-link-to-ad-video","en:amazon product video generator":"/amazon-product-ad-video","tr:uzun videodan kısa video yapma":"/tr/yapay-zeka-video-kirpma","en:long video to short clips":"/products/video-clipping","en:ai video clipper":"/products/video-clipping","tr:yapay zeka uygulama oluşturma":"/tr/yapay-zeka-mobil-uygulama-olusturucu","en:ai app builder":"/ai-app-builder","tr:yapay zeka saas oluşturma":"/tr/yapay-zeka-saas-olusturucu","en:ai saas builder":"/products/saas","tr:yapay zeka sinematik video":"/tr/yapay-zeka-sinematik-video","en:ai cinematic video generator":"/products/cinematic-video","en:ai fashion model generator":"/ai-virtual-model-studio","tr:yapay zeka moda modeli":"/tr/yapay-zeka-sanal-moda-modeli","en:ai dubbing":"/ai-dubbing-voice","en:ai video translator":"/products/global-localization","en:ai shorts generator":"/products/video-clipping","en:ai video trimming":"/products/video-clipping","en:ai reels maker":"/products/video-clipping","en:ai video highlights generator":"/products/video-clipping","tr:video kırpma":"/tr/yapay-zeka-video-kirpma","tr:yapay zeka shorts oluşturma":"/tr/yapay-zeka-video-kirpma","tr:yapay zeka reels hazırlama":"/tr/yapay-zeka-video-kirpma","tr:otomatik video klip oluşturma":"/tr/yapay-zeka-video-kirpma","en:ai short film maker":"/products/drama","en:ai cinematic short film":"/products/cinematic-video","tr:yapay zeka kısa film yapma":"/tr/yapay-zeka-kisa-film-drama","tr:yapay zeka film oluşturma":"/tr/yapay-zeka-film-dizi-studyosu","en:ai talking head generator":"/products/advanced-talking-video","en:ai spokesperson video":"/products/advanced-talking-video","tr:yapay zeka sunucu oluşturma":"/tr/yapay-zeka-konusan-video","de:ki video generator":"/de/ki-video-generator","de:ki bildgenerator":"/de/ki-bildgenerator","de:ki werbevideo":"/de/ki-werbekampagne","de:ki avatar generator":"/de/ki-avatar-generator","de:ki video bearbeiten":"/de/online-video-bearbeitung","de:ki website erstellen":"/de/ki-website-builder","fr:générateur vidéo ia":"/fr/generateur-video-ia","fr:générateur image ia":"/fr/generateur-image-ia","fr:vidéo publicitaire ia":"/fr/campagne-publicitaire-ia","fr:avatar ia":"/fr/generateur-avatar-ia","fr:montage vidéo ia":"/fr/outils-montage-video","fr:créateur site web ia":"/fr/createur-site-web-ia","zh:ai视频生成":"/zh/ai-video-generator","zh:ai图片生成":"/zh/image","zh:ai商品视频":"/zh/ai-product-video","zh:ai数字人":"/zh/avatar","zh:ai视频剪辑":"/zh/video-tools","zh:ai网站生成":"/zh/ai-website-builder","tr:trendyol ürün videosu hazırlama":"/tr/trendyol-urun-videosu","tr:trendyol reklam videosu":"/tr/trendyol-urun-videosu","tr:trendyol ürün fotoğrafı":"/tr/yapay-zeka-urun-fotografi","tr:trendyol ürün görseli":"/tr/yapay-zeka-urun-fotografi","tr:e ticaret reklam görseli":"/tr/yapay-zeka-urun-fotografi","tr:pazaryeri ürün tanıtımı":"/tr/yapay-zeka-urun-videosu","tr:amazon ürün videosu":"/tr/yapay-zeka-urun-videosu","tr:shopify ürün videosu":"/tr/yapay-zeka-urun-videosu","tr:amazon reklam videosu":"/tr/yapay-zeka-urun-videosu","tr:shopify reklam videosu":"/tr/yapay-zeka-urun-videosu","ar:تحويل النص إلى فيديو":"/ar/text-to-video","ar:تحويل الصور إلى فيديو":"/ar/image-to-video","ar:تصوير المنتجات بالذكاء الاصطناعي":"/ar/ai-product-photography","ar:إنشاء فيديو إعلاني":"/ar/ai-product-video","ar:التعليق الصوتي بالذكاء الاصطناعي":"/ar/ai-voice-over","zh:文生视频":"/zh/text-to-video","zh:图生视频":"/zh/image-to-video","zh:ai商品图":"/zh/ai-product-photography","zh:ai配音":"/zh/ai-voice-over","es:texto a video ia":"/es/texto-a-video","es:imagen a video ia":"/es/imagen-a-video","es:fotos de productos con ia":"/es/fotos-de-productos-ia","es:videos publicitarios ia":"/es/video-publicitario-ia","es:voz en off ia":"/es/voz-en-off-ia","pt:texto para vídeo ia":"/pt/texto-para-video","pt:imagem para vídeo ia":"/pt/imagem-para-video","pt:fotos de produtos com ia":"/pt/fotos-de-produtos-ia","pt:vídeo publicitário ia":"/pt/video-publicitario-ia","pt:voz ia":"/pt/voz-ia","hi:टेक्स्ट से वीडियो":"/hi/text-to-video","hi:फोटो से वीडियो":"/hi/image-to-video","hi:एआई वॉइस जनरेटर":"/hi/ai-voice-over","de:text zu video ki":"/de/text-zu-video-ki","de:bild zu video ki":"/de/bild-zu-video-ki","de:ki produktfotos":"/de/ki-produktfotos","de:ki sprecherstimme":"/de/ki-sprecherstimme","fr:texte en vidéo ia":"/fr/texte-en-video-ia","fr:image en vidéo ia":"/fr/image-en-video-ia","fr:photo produit ia":"/fr/photo-produit-ia","fr:voix off ia":"/fr/voix-off-ia","ar:إنشاء فيديو بالذكاء الاصطناعي":"/ar/ai-video-generator","ar:توليد الصور بالذكاء الاصطناعي":"/ar/ai-image-generator","ar:إنشاء أفاتار بالذكاء الاصطناعي":"/ar/ai-avatar-generator","ar:إزالة خلفية الفيديو":"/ar/video-editor","ar:تصميم موقع بالذكاء الاصطناعي":"/ar/ai-website-builder","es:generador de videos con ia":"/es/generador-de-videos-ia","es:generador de imágenes ia":"/es/generador-de-imagenes-ia","es:generador de avatares ia":"/es/generador-de-avatares-ia","es:editor de video ia":"/es/editor-de-video-ia","es:crear página web con ia":"/es/crear-pagina-web-ia","pt:gerador de vídeo ia":"/pt/gerador-de-video-ia","pt:gerador de imagens ia":"/pt/gerador-de-imagens-ia","pt:avatar ia":"/pt/avatar-ia","pt:editor de vídeo ia":"/pt/editor-de-video-ia","pt:criar site com ia":"/pt/criar-site-ia","hi:एआई वीडियो जनरेटर":"/hi/ai-video-generator","hi:एआई इमेज जनरेटर":"/hi/ai-image-generator","hi:एआई वेबसाइट बिल्डर":"/hi/ai-website-builder"};
 if(specific[language+":"+key])return specific[language+":"+key];
 const row=seoKeywordClusters.find(x=>(language==="tr"?Array.from(x.tr):language==="en"?Array.from(x.en):[]).some(v=>v.toLowerCase()===key));
 return row?(language==="tr"?row.trPath:row.enPath):categoryIntentTarget(keyword,language)??creativeLocaleTarget(keyword,language)??expandedCreativeTarget(keyword,language)??workflowLocaleTarget(keyword,language)??finalCategoryTarget(keyword,language);
}
export const seoCompetitors=["higgsfield.ai","topview.ai","pollo.ai","openart.ai","heygen.com","runwayml.com","creatify.ai"];
export const seoGeoGuardrails=["Use actual sourceable product features and documented limitations; no fake local office or customer proof.","Do not publish a new URL for each keyword; group by distinct intent.","Localized pages must be genuinely translated and reciprocal, canonical and crawlable.","Track AI mentions and cited URLs per prompt, engine, date and locale; no invented universal GEO rank.","China requires Baidu/Bing research and reachability checks; Google volume is not Chinese market demand.","Dubai is a city within UAE; GSC country data cannot distinguish Dubai. Use city-targeted SERP/keyword data and GA4 city reports."];
