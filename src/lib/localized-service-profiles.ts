import {additionalServiceAlternates} from "./additional-service-profiles";
import {chineseServiceByEnSlug} from "./chinese-service-profiles";
import {arabicServiceByEnSlug} from "./arabic-service-profiles";
// Localized service pairs are separate from the 32 five-language category groups.
export const localizedServiceProfiles=[
  {
    "slug": "metinden-video-olusturma",
    "enSlug": "text-to-video",
    "title": "Yapay Zekâ ile Metinden Video Oluşturma",
    "description": "Yazılı komut, senaryo veya ürün açıklamasından video hazırlayın. Sahne, kamera, süre ve formatı belirleyin; model ve kredi koşullarını Studio’da inceleyin.",
    "intro": "Metinden videoya (text to video), yazılı bir sahne tarifini hareketli görüntüye dönüştürmeyi amaçlayan bir üretim yöntemidir. Crelavo’da önce sahneyi ve beklenen çıktıyı tanımlayın; kullanılabilir model ve teslim seçeneklerini üretim öncesinde kontrol edin.",
    "category": "video",
    "sections": [
      [
        "Etkili video komutu nasıl yazılır?",
        "Özne, ortam, hareket, kamera açısı ve ışığı ayrı ayrı belirtin. Örneğin: ahşap masa üzerinde beyaz bir ürün kutusu, yavaş kamera yaklaşması, doğal gün ışığı. Ürün bilgilerinin ve referansların doğruluğunu kontrol edin."
      ],
      [
        "Sosyal medya ve reklam için sahne planı",
        "Kısa bir reklamda bir ürün faydasına ve tek bir harekete odaklanın. Reels veya Shorts için dikey, web ve YouTube için yatay kadrajı değerlendirin. Modelin sunduğu süre ve çözünürlük seçeneklerine göre briefi ayarlayın."
      ],
      [
        "Üretim sonucunu nasıl kontrol edersiniz?",
        "Ürün biçimi, yazılar, yüzler, hareket sürekliliği ve görüntü kalitesini inceleyin. Gerekirse sahneyi daha sade tarif edin. Otomatik üretim, revizyon ve dışa aktarım seçenekleri seçilen modele ve doğrulanmış kredi koşullarına bağlıdır."
      ]
    ],
    "faq": [
      [
        "Metinden video oluşturmak için fotoğraf gerekli mi?",
        "Metin tabanlı modellerde görsel referans zorunlu olmayabilir. Kullanılabilir giriş seçeneklerini seçilen model belirler."
      ],
      [
        "Türkçe komut yazabilir miyim?",
        "Briefinizi Türkçe hazırlayabilirsiniz. Modelin dil desteği farklı olabilir; gerektiğinde komutu uyarlayın."
      ],
      [
        "Video oluşturma maliyeti ne kadar?",
        "Süre, model, çözünürlük ve üretim kapsamı maliyeti etkiler. Studio’da gösterilen koşulları onaylamadan üretime geçmeyin."
      ]
    ],
    "related": [
      [
        "Fotoğraftan video oluşturma",
        "/tr/fotograftan-video-olusturma"
      ],
      [
        "Yapay zekâ video üreticisi",
        "/tr/yapay-zeka-video-uretici"
      ]
    ]
  },
  {
    "slug": "fotograftan-video-olusturma",
    "enSlug": "image-to-video",
    "title": "Yapay Zekâ ile Fotoğraftan Video Oluşturma",
    "description": "İzinli fotoğraf, ürün görseli veya sahne referansından video planlayın. Kamera hareketi, kadraj ve model seçeneklerini üretim öncesinde inceleyin.",
    "intro": "Görselden videoya (image to video), sabit bir görseli hareketli sahnenin başlangıç referansı olarak kullanır. Crelavo ile ürün fotoğrafı, karakter çizimi veya sahne görseli için hareket ve kamera yönünü belirleyebilirsiniz. Sonucun referansa uygunluğu seçilen model ve üretim koşullarına bağlıdır.",
    "category": "video",
    "sections": [
      [
        "Fotoğrafı videoya dönüştürmek için görsel seçimi",
        "Net, izinli ve yeterli çözünürlükte bir görsel seçin. Ürün tanıtımında ambalajı ve renkleri doğru gösteren bir kaynak kullanın. Önemli detayların kadraj dışında kalmamasına dikkat edin."
      ],
      [
        "Hareket ve kamera yönü nasıl tarif edilir?",
        "Yavaş yaklaşma, hafif kamera kayması veya arka plan hareketi gibi tek bir belirgin hareketle başlayın. Görselde korunması gereken nesneleri tanımlayın. Birbiriyle çelişen hareket komutlarından kaçının."
      ],
      [
        "Ürün görseli ve sosyal medya kullanımı",
        "Ürün fotoğrafından kısa bir tanıtım sahnesi planlarken etiketlerin ve şeklin bozulmadığını kontrol edin. Dikey reklam veya yatay tanıtım için uygun formatı seçin. Modelin mevcut referans, süre ve kredi şartlarını inceleyin."
      ]
    ],
    "faq": [
      [
        "Her fotoğraf hareketlendirilebilir mi?",
        "Dosya biçimi, görüntü kalitesi, içerik kuralları ve model desteği belirleyicidir. Yalnızca kullanım hakkınız olan görselleri yükleyin."
      ],
      [
        "Fotoğraftaki ürün aynen korunur mu?",
        "Referans görsel tutarlılığı artırabilir ancak ayrıntıların eksiksiz korunması garanti edilmez. Çıktıyı yayınlamadan önce inceleyin."
      ],
      [
        "MP4 teslimi mümkün mü?",
        "Desteklenen modeller ve dışa aktarma seçenekleri Studio’da belirtilir; her üretim yolu otomatik MP4 teslimi sunmayabilir."
      ]
    ],
    "related": [
      [
        "Metinden video oluşturma",
        "/tr/metinden-video-olusturma"
      ],
      [
        "Yapay zekâ görsel oluşturucu",
        "/tr/yapay-zeka-gorsel-olusturucu"
      ],
      [
        "Yapay zekâ video üreticisi",
        "/tr/yapay-zeka-video-uretici"
      ]
    ]
  },
  {
    "slug": "yapay-zeka-seslendirme",
    "enSlug": "voice-over",
    "title": "Yapay Zekâ Seslendirme ve Metni Sese Çevirme",
    "description": "Reklam, eğitim, ürün videosu ve anlatım için metin, dil, ton ve seslendirme briefi hazırlayın. Kullanılabilir üretim ve teslim seçeneklerini inceleyin.",
    "intro": "Yapay zekâ seslendirme, yazılı bir metnin seçilen ses ve konuşma biçimiyle okunmasını hedefler. Crelavo’da anlatımın amacını, dili ve telaffuz gereksinimlerini belirleyerek seslendirme projesi hazırlayabilirsiniz. Gerçek ses üretimi ve format seçenekleri desteklenen araçlara bağlıdır.",
    "category": null,
    "sections": [
      [
        "Seslendirme metni nasıl hazırlanır?",
        "Kısa, doğal cümleler yazın; marka isimleri, yabancı kelimeler ve sayıların telaffuzunu belirtin. Vurgu yapılacak ifadelerle duraklama yerlerini işaretleyin."
      ],
      [
        "Reklam ve belgesel için ses tonu",
        "Reklamda ürünün doğrulanmış faydasına ve net çağrıya odaklanın. Belgesel anlatımında bilgi akışını ve sakin tempoyu, eğitimde ise açık telaffuzu önceliklendirin. Dil ve ses seçeneğini model desteğine göre kontrol edin."
      ],
      [
        "Seslendirme ile dublaj arasındaki fark",
        "Seslendirme yeni bir anlatım ekler; dublaj mevcut konuşmayı başka bir dil veya sesle eşleştirmeyi hedefler. Dudak senkronizasyonu ayrı zamanlama gerektirir. Başka bir kişinin sesini kullanmak için gerekli izinleri alın."
      ]
    ],
    "faq": [
      [
        "Türkçe seslendirme yapabilir miyim?",
        "Türkçe brief oluşturabilirsiniz. Kullanılabilir Türkçe sesleri ve telaffuz desteğini ilgili üretim aracında kontrol edin."
      ],
      [
        "Metni sese çevirmek ücretsiz mi?",
        "İnceleme ile üretim aynı şey değildir. Kullanılabilir model, kredi ve ücret bilgileri onaydan önce gösterilen koşullara bağlıdır."
      ],
      [
        "Bir kişinin sesini klonlayabilir miyim?",
        "Ses klonlama ayrı bir iş akışıdır. Yalnızca açıkça yetkilendirilmiş ses kayıtları kullanılmalı ve ilgili kurallara uyulmalıdır."
      ]
    ],
    "related": [
      [
        "Dudak senkronizasyonu",
        "/tr/yapay-zeka-dudak-senkronizasyonu"
      ],
      [
        "Ses klonlama",
        "/tr/yapay-zeka-ses-klonlama"
      ],
      [
        "İçerik yerelleştirme",
        "/tr/yapay-zeka-icerik-yerellestirme"
      ]
    ]
  }
,{
  "slug": "yapay-zeka-urun-fotografi",
  "enSlug": "ai-product-photography",
  "title": "Yapay Zekâ Ürün Fotoğrafı ve Ürün Görseli Oluşturma",
  "description": "E-ticaret için izinli ürün fotoğrafı, arka plan, ışık ve kompozisyonu planlayın. Görsel üretim seçeneklerini ve kredi koşullarını Studio’da inceleyin.",
  "intro": "Yapay zekâ ürün fotoğrafı çalışması, mevcut ürün referansını katalog, mağaza veya reklam görseline uygun bir kompozisyona taşımayı amaçlar. Crelavo’da önce doğru ürün bilgilerini, korunacak detayları ve kullanım amacını tanımlayın; desteklenen model ve referans seçeneklerini inceleyin.",
  "category": "image",
  "sections": [
    [
      "Ürün fotoğrafı için doğru referans",
      "Ambalajın, rengin ve biçimin açıkça göründüğü izinli bir görsel kullanın. Marka logosu ve etiketin değişmemesi gereken alanlarını tarif edin. Ürünü gerçekte bulunmayan bir özellikte göstermeyin."
    ],
    [
      "Katalog ve reklam görselleri farklı amaçlara hizmet eder",
      "Katalog görselinde ürünün net görünmesi ve doğru renkler önemlidir. Yaşam tarzı görsellerinde ortam, ışık ve kullanım bağlamı öne çıkar. Pazaryerlerinin ana ürün görseli kuralları ayrı olabilir; yayın öncesi kontrol edin."
    ],
    [
      "Ürün arka planı ve ışık planı",
      "Beyaz stüdyo fonu, doğal masa sahnesi veya mevsimsel dekor gibi seçenekleri briefte tanımlayın. Gölge, oran ve perspektifi kontrol edin. Modelin referans desteği ve çıktı kalitesi değişebilir."
    ]
  ],
  "faq": [
    [
      "Yapay zekâ ürün fotoğrafı ürünü birebir korur mu?",
      "Referans, ürün tutarlılığını artırabilir ancak biçim, renk ve yazıların kusursuz korunması garanti edilmez. Görseli gerçek ürünle karşılaştırın."
    ],
    [
      "Trendyol veya Amazon için ürün görseli kullanılabilir mi?",
      "Kullanım hakkı, ürün doğruluğu ve ilgili pazaryerinin güncel görsel kuralları değerlendirilmelidir. Platform onayı garanti edilmez."
    ],
    [
      "Ürün görseli üretmek ücretli mi?",
      "Üretim modeli, çıktı ve kapsam kredi maliyetini belirler. Studio’da doğrulanan koşulları onaylamadan üretime geçmeyin."
    ]
  ],
  "related": [
    [
      "Yapay zekâ görsel oluşturucu",
      "/tr/yapay-zeka-gorsel-olusturucu"
    ],
    [
      "Sanal moda modeli",
      "/tr/yapay-zeka-sanal-moda-modeli"
    ],
    [
      "Fotoğraftan video oluşturma",
      "/tr/fotograftan-video-olusturma"
    ]
  ]
}
,{
  "slug": "trendyol-urun-videosu",
  "enSlug": "trendyol-product-video",
  "enPath": "/trendyol-product-video",
  "title": "Trendyol Ürün Videosu ve Reklam Videosu Hazırlama",
  "description": "Trendyol satıcıları için ürün bağlantısı, doğrulanmış ürün bilgileri ve hedef kitleyle kısa tanıtım videosu planlayın. Üretim kapsamı ve kredi koşullarını inceleyin.",
  "intro": "Trendyol ürün videosu hazırlarken amaç, ürünün gerçek özelliklerini kısa ve anlaşılır bir sahnede göstermektir. Crelavo’da ürün bağlantısı, izinli görseller ve satış hedefi üzerinden video briefi hazırlayabilirsiniz. Trendyol’a doğrudan video yükleme veya otomatik mağaza bağlantısı garanti edilmez.",
  "category": "campaign",
  "sections": [
    [
      "Ürün bağlantısından doğru tanıtım briefi",
      "Ürün bağlantısını, gerçek ölçüleri, materyali, renkleri ve kullanım amacını belirtin. Kampanya fiyatı veya stok bilgisi kullanacaksanız güncel olduğundan emin olun. Görsel ve müşteri değerlendirmelerinin kullanım haklarını kontrol edin."
    ],
    [
      "Trendyol için video ile sosyal reklam arasındaki fark",
      "Ürün sayfasında ayrıntıları ve kullanım biçimini açıklamak, sosyal reklamda ise tek bir fayda ve kısa bir çağrı öncelikli olabilir. Hedef platforma göre kadraj ve süreyi belirleyin; güncel pazaryeri koşullarını ayrıca kontrol edin."
    ],
    [
      "Yayın öncesi ürün doğruluğu kontrolü",
      "Ürün rengi, ambalaj, ölçü ve metinlerin gerçek ürünle uyumunu kontrol edin. Modelin oluşturduğu hatalı aksesuarları veya gerçek dışı performans iddialarını kaldırın. Teslim formatı, üretim ve revizyon seçeneğini onay öncesinde inceleyin."
    ]
  ],
  "faq": [
    [
      "Trendyol ürün linkinden video hazırlayabilir miyim?",
      "Bağlantı ve doğrulanmış ürün bilgileri bir video briefine başlangıç olabilir. Kullanılabilir bağlantı okuma ve üretim desteğini Studio’da kontrol edin."
    ],
    [
      "Video Trendyol mağazama otomatik yüklenir mi?",
      "Bu sayfa bir üretim ve reklam planlama iş akışını açıklar. Otomatik mağaza yüklemesi veya pazaryeri onayı vaat edilmez."
    ],
    [
      "Reels ve TikTok reklamı da hazırlayabilir miyim?",
      "Dikey video, reklam mesajı ve hedef kitleyi briefte belirtin. Desteklenen üretim ve teslim kapsamını seçilen araç belirler."
    ]
  ],
  "related": [
    [
      "Yapay zekâ reklam kampanyası",
      "/tr/yapay-zeka-reklam-kampanyasi"
    ],
    [
      "Yapay zekâ ürün fotoğrafı",
      "/tr/yapay-zeka-urun-fotografi"
    ],
    [
      "Fotoğraftan video oluşturma",
      "/tr/fotograftan-video-olusturma"
    ]
  ]
},
{
  "slug": "yapay-zeka-urun-videosu",
  "enSlug": "ai-product-video-generator",
  "enPath": "/ai-product-video-generator",
  "title": "Yapay Zekâ Ürün Tanıtım Videosu Oluşturma",
  "description": "E-ticaret ürünleri için tanıtım, kullanım gösterimi ve kısa reklam videosu planlayın. Ürün referansı, hedef platform, sahne ve kredi gereksinimlerini belirleyin.",
  "intro": "Yapay zekâ ürün videosu, izinli ürün görselleri ve doğrulanmış ürün bilgileriyle tanıtım sahnesi oluşturmayı hedefler. Crelavo’da ürünün nasıl gösterileceğini, hedef kitleyi ve teslim beklentisini tarif ederek üretim planı hazırlayabilirsiniz. Model ve otomatik üretim durumu seçilen iş akışına göre değişir.",
  "category": "campaign",
  "sections": [
    [
      "Ürün videosu için hangi bilgiler gerekir?",
      "Ürünün gerçek fotoğraflarını, başlıca faydalarını, kullanım biçimini ve hedef müşteriyi tanımlayın. Varsa mağaza bağlantısını ve doğrulanmış kampanya koşullarını ekleyin. Ürünü olduğundan farklı gösterecek ifadelerden kaçının."
    ],
    [
      "Ürün tanıtım filmi için kısa sahne planı",
      "İlk sahnede ürünü tanıtın, ikinci sahnede bir kullanım biçimi veya doğrulanmış faydayı gösterin, son sahnede uygun çağrıyı ekleyin. Her sahne için hareket, kamera ve kadrajı ayrı belirtin."
    ],
    [
      "Mağaza, reklam ve sosyal medya için çıktılar",
      "Web sitesi veya ürün sayfasında ayrıntılı anlatım, dikey sosyal medyada daha kısa bir hikâye tercih edilebilir. Çözünürlük, süre, altyazı ve ses ihtiyaçlarını belirleyin. Üretim, kredi ve MP4 teslimi için Studio’da mevcut koşulları inceleyin."
    ]
  ],
  "faq": [
    [
      "Ürün fotoğrafından tanıtım videosu yapılabilir mi?",
      "İzinli ürün görseli hareketli bir sahnenin referansı olabilir. Ürün detaylarının korunması modelden modele değişir."
    ],
    [
      "Shopify ve Amazon ürünleri için kullanabilir miyim?",
      "Ürün bilgileri ve görselleri yetkiniz dahilinde kullanarak brief hazırlayabilirsiniz. Mağaza entegrasyonu veya doğrudan yayınlama her akışta desteklenmeyebilir."
    ],
    [
      "Video reklam satış garantisi verir mi?",
      "Hayır. Reklam performansı teklif, hedefleme, yaratıcı içerik ve pazar koşullarına bağlıdır. Yayın öncesi içerik ve ürün doğruluğu kontrol edilmelidir."
    ]
  ],
  "related": [
    [
      "Yapay zekâ ürün fotoğrafı",
      "/tr/yapay-zeka-urun-fotografi"
    ],
    [
      "Yapay zekâ reklam kampanyası",
      "/tr/yapay-zeka-reklam-kampanyasi"
    ],
    [
      "Yapay zekâ video üreticisi",
      "/tr/yapay-zeka-video-uretici"
    ]
  ]
}
] as const;
export type LocalizedServiceProfile=typeof localizedServiceProfiles[number];
export function localizedServiceByTrSlug(slug:string){return localizedServiceProfiles.find(p=>p.slug===slug)}
export function localizedServiceByEnSlug(slug:string){return localizedServiceProfiles.find(p=>p.enSlug===slug)}
export function localizedServiceAlternates(p:LocalizedServiceProfile){const ar=arabicServiceByEnSlug(p.enSlug),zh=chineseServiceByEnSlug(p.enSlug);return {"en-US":"enPath" in p?p.enPath:"/products/"+p.enSlug,"tr-TR":"/tr/"+p.slug,...(ar?{"ar":"/ar/"+ar.slug}:{}),...(zh?{"zh-Hans":"/zh/"+zh.slug}:{}),...additionalServiceAlternates(p.enSlug)};}
