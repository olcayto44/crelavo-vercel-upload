// Practical, editorial search-intent guides. No volume claims or paid availability promises.
type Guide={title:string;intro:string;steps:readonly (readonly [string,string])[];links:readonly (readonly [string,string])[];};
export const seoIntentGuides:Record<string,Guide>={
 "/products/image":{
 title:"How to create an AI image from a prompt or reference",
 intro:"Begin with the intended placement and subject, not just a style name. A product listing, social poster and editorial illustration require different composition and accuracy checks.",
 steps:[["Write a visual brief","Describe the subject, background, light, viewpoint and intended aspect ratio. Keep essential requirements separate from optional styling."],["Choose a reference","Use an image you own or have permission to use. Specify which details must remain unchanged and which can vary."],["Review and prepare the output","Inspect text, edges, colors and product details. Check available generation, editing, dimensions and credit options in Studio before approval."]],
 links:[["AI product photography","/products/ai-product-photography"],["Image to video","/products/image-to-video"],["Virtual model studio","/ai-virtual-model-studio"]]},
 "/tr/yapay-zeka-gorsel-olusturucu":{
 title:"Yapay zekâ ile görsel ve fotoğraf nasıl oluşturulur?",
 intro:"Ürün görseli, sosyal medya afişi ve yaratıcı illüstrasyon için önce kullanım amacını belirleyin. Aynı komut her görsel türü için uygun olmayabilir.",
 steps:[["Görsel komutunu hazırlayın","Özne, arka plan, ışık, kamera açısı ve en-boy oranını tarif edin. Marka renklerini ve zorunlu ayrıntıları belirtin."],["İzinli referans kullanın","Korunacak ürün biçimi, logo ve renkleri ayrı yazın; değişmesini istediğiniz unsurları tanımlayın."],["Sonucu inceleyin","Yazıları, kenarları ve renkleri kontrol edin. Üretim, düzenleme, boyut ve kredi seçeneklerini onaydan önce Studio’da inceleyin."]],
 links:[["Yapay zekâ ürün fotoğrafı","/tr/yapay-zeka-urun-fotografi"],["Fotoğraftan video oluşturma","/tr/fotograftan-video-olusturma"],["Sanal moda modeli","/tr/yapay-zeka-sanal-moda-modeli"]]},
 "/products/ai-product-photography":{
 title:"Product photography checklist for ecommerce",
 intro:"A useful product image set separates catalog accuracy from creative lifestyle compositions. Use consistent references and review the final images against the physical product.",
 steps:[["Catalog image","Start with a sharp authorized reference. Keep shape, packaging, label and color accurate; check the marketplace's current main-image rules."],["Lifestyle scene","Choose a credible setting and lighting that communicates the product's real use. Avoid invented accessories or performance claims."],["Campaign variations","Plan crops for listing pages, vertical ads and banners. Confirm available reference handling, output size and costs before authorizing generation."]],
 links:[["AI image generator","/products/image"],["AI product video generator","/ai-product-video-generator"],["AI ad campaign planning","/ai-ecommerce-campaign-generator"]]},
 "/tr/yapay-zeka-urun-fotografi":{
 title:"E-ticaret ürün fotoğrafı hazırlama kontrol listesi",
 intro:"Katalog fotoğrafı ve yaşam tarzı reklam görseli farklı amaçlara hizmet eder. İzinli referansları ve doğru ürün bilgilerini kullanın.",
 steps:[["Katalog çekimi","Net ürün referansı kullanın; ambalaj, logo, renk ve boyutu kontrol edin. Pazaryerinin güncel ana görsel kurallarına bakın."],["Yaşam tarzı görseli","Ürünün gerçek kullanımına uygun ortam ve ışık tarif edin. Dahil olmayan aksesuar veya gerçek dışı ürün özelliği göstermeyin."],["Reklam varyasyonları","Mağaza, dikey reklam ve banner için farklı kırpma planları hazırlayın. Üretim kapsamını ve kredileri onaydan önce kontrol edin."]],
 links:[["Yapay zekâ görsel oluşturma","/tr/yapay-zeka-gorsel-olusturucu"],["Ürün tanıtım videosu","/tr/yapay-zeka-urun-videosu"],["Trendyol ürün videosu","/tr/trendyol-urun-videosu"]]},
 "/ai-ecommerce-campaign-generator":{
 title:"Plan an AI ad video and ecommerce campaign",
 intro:"Start from a verified offer and one audience rather than a generic viral-video prompt. An ad plan can guide production without promising a completed video or sales results.",
 steps:[["Define the hook","Identify one substantiated product benefit, the audience's problem and a concise opening line."],["Plan the visuals","Choose a product demonstration, authorized lifestyle scene or UGC-style concept. Do not present fictional endorsements as genuine customer testimonials."],["Review the variants","Prepare distinct angles for cold and returning audiences. Check claims, platform requirements, model availability and estimated credits before production."]],
 links:[["Product video generator","/ai-product-video-generator"],["Product photography","/products/ai-product-photography"],["AI video generator","/ai-video-generator"]]},
 "/tr/yapay-zeka-reklam-kampanyasi":{
 title:"Yapay zekâ ile reklam videosu ve kampanya hazırlama",
 intro:"Reklam briefini gerçek ürün faydası, hedef kitle ve doğrulanmış teklif üzerine kurun. Kampanya planı, satış veya tamamlanmış video garantisi değildir.",
 steps:[["Açılış mesajı","Tek bir doğrulanabilir ürün faydası ve hedef müşterinin ihtiyacını seçin; kısa bir giriş yazın."],["Sahne planı","Ürün gösterimi, izinli yaşam tarzı görseli veya UGC tarzı konsept belirleyin. Kurgusal kişileri gerçek müşteri gibi göstermeyin."],["Varyasyon ve kontrol","Yeni müşteriler ve yeniden hedefleme için farklı açılar hazırlayın. Platform kurallarını, model erişimini ve kredi kapsamını kontrol edin."]],
 links:[["Yapay zekâ ürün videosu","/tr/yapay-zeka-urun-videosu"],["Ürün fotoğrafı hazırlama","/tr/yapay-zeka-urun-fotografi"],["Yapay zekâ video oluşturma","/tr/yapay-zeka-video-uretici"]]},
 "/ai-product-video-generator":{
 title:"How to plan a product demo or short video ad",
 intro:"Translate verified product information into a scene plan. A listing link is a starting point; if its details cannot be retrieved, supply the product facts and authorized images yourself.",
 steps:[["Opening shot","Show the real product and communicate one relevant benefit."],["Demonstration","Describe a plausible use case and camera movement, preserving packaging and product shape."],["Closing and review","Choose a clear call to action and target aspect ratio. Review accuracy, available production scope and delivery options before approving credits."]],
 links:[["Image to video","/products/image-to-video"],["AI ad campaign generator","/ai-ecommerce-campaign-generator"],["AI product photography","/products/ai-product-photography"]]},
 "/tr/yapay-zeka-urun-videosu":{
 title:"Ürün tanıtım videosu için üç sahneli brief örneği",
 intro:"Ürünü tanıtın, gerçek kullanımını gösterin ve uygun bir çağrıyla bitirin. Ürün bağlantısı okunamazsa doğru bilgileri ve izinli fotoğrafları kendiniz ekleyin.",
 steps:[["Açılış","Ürünü net kadrajda gösterin ve doğrulanmış bir faydayı seçin."],["Kullanım sahnesi","Gerçekçi hareketi ve kamera yönünü tarif edin. Ambalajı, etiketi ve ürün biçimini kontrol edin."],["Kapanış ve kontrol","Hedef platforma uygun çağrı ve kadraj belirleyin. Üretim, teslim ve kredi koşullarını onaydan önce inceleyin."]],
 links:[["Fotoğraftan video oluşturma","/tr/fotograftan-video-olusturma"],["Yapay zekâ reklam kampanyası","/tr/yapay-zeka-reklam-kampanyasi"],["Yapay zekâ ürün fotoğrafı","/tr/yapay-zeka-urun-fotografi"]]},
 "/products/video-tools":{
 title:"Video editing, enhancement and upscale: choose the right operation",
 intro:"Editing changes the sequence or presentation; enhancement addresses image quality; upscale increases output dimensions. Upscaling cannot reliably restore detail that never existed in the source.",
 steps:[["Trim and arrange","Keep the original, select the useful clips and review audio, captions and framing before export."],["Enhance or upscale","Inspect noise, blur and source resolution. Compare a short preview where available; check supported target resolutions and cost before approval."],["Background, objects and subtitles","Choose the needed operation, inspect masks or transcript accuracy and review the result. Local editing and AI cloud operations have different availability; no paid operation is promised by this guide."]],
 links:[["AI video clipping","/products/video-clipping"],["AI video generator","/ai-video-generator"],["Image to video","/products/image-to-video"]]},
 "/tr/online-video-duzenleme-araclari":{
 title:"Video düzenleme, kalite artırma ve Upscale nasıl seçilir?",
 intro:"Düzenleme sahne akışını değiştirir; iyileştirme görüntü kalitesine odaklanır; Upscale çözünürlüğü artırır. Kaynakta bulunmayan detayların kusursuz geri getirilmesi garanti değildir.",
 steps:[["Kesme ve sıralama","Kaynak dosyayı koruyun. Klipleri, ses seviyesini, altyazıyı ve kadrajı dışa aktarmadan önce kontrol edin."],["Enhance ve çözünürlük artırma","Bulanıklık, gürültü ve kaynak çözünürlüğünü inceleyin. Varsa kısa önizlemeyi karşılaştırın; desteklenen hedef boyut ve kredi şartını kontrol edin."],["Arka plan, obje ve altyazı","Gerekli işlemi seçin; maske kenarlarını ve altyazı doğruluğunu inceleyin. Yerel editör ve bulut üretiminin erişimi farklı olabilir; ücretli işlemlerin kullanılabilirliğini Studio’da doğrulayın."]],
 links:[["Yapay zekâ video kırpma","/tr/yapay-zeka-video-kirpma"],["Yapay zekâ video oluşturma","/tr/yapay-zeka-video-uretici"],["Fotoğraftan video oluşturma","/tr/fotograftan-video-olusturma"]]}
};
