import {guideSlugs} from "./decision-guides";
import {commerceComparisonSlugs,commerceComparisonCopy} from "./commerce-comparison-copy";
import {otherComparisonSlugs,otherComparisonCopy} from "./other-competitor-comparison-copy";
import {editorComparisonSlugs,editorComparisonCopy} from "./editor-comparison-copy";
import {legacyVideoSlugs,legacyVideoCopy} from "./legacy-video-comparison-copy";
import {additionalComparisonSlugs,additionalComparisonCopy} from "./additional-category-comparisons";
import {extraPrioritySlugs,priorityComparison,priorityLocalizedFocus} from "./priority-comparisons";
import {esZhArComparisonCopy} from "./category-comparisons-es-zh-ar-full";
import {nlItElComparisonCopy} from "./category-comparisons-nl-it-el";
import {roAzComparisonCopy} from "./category-comparisons-ro-az";
import {expansionComparisonUi} from "./category-comparison-ui-expansion";
import {deFrComparisonCopy} from "./category-comparisons-de-fr";
import {getLocalizedAlternative} from "./alternative-locales";
import {getAlternativePage,categoryComparisonSources} from "./all-alternative-pages";
export const comparisonLocales=["tr","de","fr","es","zh","ar","nl","it","el","ro","az"] as const;
export type ComparisonLocale=typeof comparisonLocales[number];
export const targetComparisonSlugs=[...commerceComparisonSlugs,...otherComparisonSlugs,...editorComparisonSlugs,...legacyVideoSlugs,...extraPrioritySlugs,...additionalComparisonSlugs,"superside-alternative","design-pickle-alternative","soona-alternative","penji-alternative","kimp-alternative","manypixels-alternative","billo-alternative","insense-alternative","cohley-alternative","influee-alternative","flocksy-alternative","nolimit-creatives-alternative","video-husky-alternative","creatify-alternative","arcads-alternative","topview-alternative","adcreative-ai-alternative","pippit-alternative","flair-ai-alternative","photoroom-alternative","reimaginehome-alternative","roomgpt-alternative","interior-ai-alternative","virtual-staging-ai-alternative","collov-ai-alternative","planner-5d-alternative","homestyler-alternative","foyr-neo-alternative","coohom-alternative","decormatters-alternative","homedesigns-ai-alternative","ai-room-planner-alternative","sofabrain-alternative","spacely-ai-alternative","mnml-ai-alternative","promeai-alternative","apply-design-alternative","styldod-alternative","boxbrownie-alternative","roomstage-alternative","homebyme-alternative","archivinci-alternative","ai-homedesign-alternative","decor8-ai-alternative","paintit-ai-alternative"] as const;
const targetSet=new Set<string>(targetComparisonSlugs);
const turkeyNew={
  "superside-alternative": {
    "name": "Superside",
    "focus": "Yapay zekâ destekli kreatif ajans hizmetleri",
    "body": "Birden fazla markası olan pazarlama ekibi için kampanya tasarım kapasitesi önemlidir. İşlerin ekipler arasında nasıl paylaştırıldığını, aynı anda kaç iş üzerinde çalışıldığını ve marka onay sürecini inceleyin.",
    "check": "Her marka için aynı reklam briefini kullanıp teslim kapsamını, uzmanlık alanlarını ve onay sürecini karşılaştırın."
  },
  "design-pickle-alternative": {
    "name": "Design Pickle",
    "focus": "Abonelikle kreatif tasarım ve ayrılmış tasarım süreleri",
    "body": "Her hafta düzenli tasarım talebi olan ekipler, günlük çalışma süresi ile iş sırası arasındaki ilişkiyi değerlendirmelidir. Sabit içerik adetleriyle ayrılan çalışma saatleri aynı ölçü değildir.",
    "check": "Bir haftalık sosyal medya ve ürün görseli taleplerini listeleyin; öncelik sırası, iş karmaşıklığı ve revizyonları karşılaştırın."
  },
  "soona-alternative": {
    "name": "soona",
    "focus": "Stüdyo ürün fotoğrafçılığı, video ve içerik üreticileri",
    "body": "Fiziksel ürünü doğrudan fotoğraflamak ile referans görselden yapay zekâ konsepti hazırlamak farklı süreçlerdir. Gerçek ambalaj, doku ve renk doğruluğu öncelikliyse ürün gönderimi ve çekim kapsamını inceleyin.",
    "check": "Bir ürün için beyaz fon, kullanım sahnesi ve detay çekimi isteyip teslim biçimi ve marka doğruluğunu değerlendirin."
  },
  "penji-alternative": {
    "name": "Penji",
    "focus": "Pazarlama ekipleri için talep üzerine kreatif tasarım",
    "body": "İç ekipte eksik olan tasarım uzmanlığını belirleyin. Grafik tasarım, web görseli ve ürün videosunu aynı teslimat türü olarak değerlendirmeyin.",
    "check": "Tasarım talebini hangi uzmanın üstlendiğini, marka dokümanlarının nasıl aktarıldığını ve onay kapsamını inceleyin."
  },
  "kimp-alternative": {
    "name": "Kimp",
    "focus": "Abonelik temelli grafik ve kreatif tasarım hizmetleri",
    "body": "Basılı materyal, sosyal medya tasarımı ve animasyon gereksinimleri farklı üretim yetkinlikleri ister. Seçtiğiniz paketin hangi formatları kapsadığını doğrulayın.",
    "check": "Örnek bir aylık iş listesinde basılı grafik, web görseli ve hareketli içerik ihtiyaçlarını ayrı ayrı belirleyin."
  },
  "manypixels-alternative": {
    "name": "ManyPixels",
    "focus": "Tasarımcı iş sırası üzerinden sürekli grafik tasarım",
    "body": "Düzenli banner, sosyal medya görseli veya web grafiği ihtiyacı olan ekipler için işlerin hangi hız ve öncelikle ele alındığı önemlidir.",
    "check": "Bir haftalık tasarım kuyruğunu karşılaştırın; devamlılık, marka kimliği ve dosya biçimi ölçütlerini ayrı tutun."
  },
  "billo-alternative": {
    "name": "Billo",
    "focus": "Gerçek içerik üreticileriyle UGC videoları ve reklam içerikleri",
    "body": "Bir ürünü gerçek bir kişinin deneyimleyip göstermesi gereken reklam ile sentetik sunuculu reklam farklıdır. Gerçek müşteri beyanı izlenimi veren yapay içeriklerden kaçının.",
    "check": "Ürün gönderimi, içerik üreticisinin seçimi, kullanım izni ve reklamın nasıl yayınlanacağını ayrı ayrı doğrulayın."
  },
  "insense-alternative": {
    "name": "Insense",
    "focus": "UGC, içerik üreticisi reklamları ve organik paylaşım pazaryeri",
    "body": "Sosyal medya kampanyasında yalnızca video dosyasına mı, gerçek üreticinin hesabında paylaşıma mı ihtiyaç duyduğunuzu belirleyin.",
    "check": "İçerik briefi, organik paylaşım zorunluluğu ve ücretli reklam kullanım izinlerini karşılaştırın."
  },
  "cohley-alternative": {
    "name": "Cohley",
    "focus": "Markalar için içerik üreticisi ağı ve ürün gönderim süreçleri",
    "body": "Ürün numunesi göndererek gerçek içerik üreticilerinden görüntü toplamak, yapay zekâ destekli katalog görselinden farklıdır.",
    "check": "Katalogdaki her ürün için gönderim, üretici seçimi, onay ve varlık kullanım haklarını değerlendirin."
  },
  "influee-alternative": {
    "name": "Influee",
    "focus": "UGC fotoğrafı, video ve influencer pazarlaması",
    "body": "Birden fazla ülkede reklam hazırlarken gerçek içerik üreticisinin dili ve hedef kitleyle uyumu önemli olabilir. Marka arama hacmi o ülkede hizmetin mevcut olduğunu kanıtlamaz.",
    "check": "Hedef ülkede üretici bulunabilirliğini, dil seçeneklerini ve reklam kullanım iznini doğrulayın."
  },
  "flocksy-alternative": {
    "name": "Flocksy",
    "focus": "Birden fazla tasarım disiplinini kapsayan kreatif abonelik",
    "body": "İllüstrasyon, web grafiği ve diğer kreatif talepler benzer görünse de farklı kaynak ve teslim biçimleri gerektirir.",
    "check": "İhtiyaç duyduğunuz hizmetleri ayrı bir listeye alın; kaynak dosya formatlarını ve onay sürecini karşılaştırın."
  },
  "nolimit-creatives-alternative": {
    "name": "NoLimit Creatives",
    "focus": "Tasarım kapsamı ve iş kapasitesi üzerinden grafik ve video aboneliği",
    "body": "Statik reklamların ve kısa video düzenlemelerinin iş yükü aynı değildir. Aylık içerik ihtiyacınızı sabit bir toplam yerine formatlara göre ayırın.",
    "check": "Kaç eş zamanlı tasarım işi, statik reklam ve video gerektiğini belirleyin; seçilen planın koşullarını kontrol edin."
  },
  "video-husky-alternative": {
    "name": "Video Husky",
    "focus": "Yüklenen çekimlerin video düzenleme hizmeti",
    "body": "Elinizde mevcut çekim görüntüsü varsa kurgu hizmeti anlamlı olabilir. Yeni ürün görselleri üretmek ile mevcut görüntüleri düzenlemek farklı işlerdir.",
    "check": "Ham video, altyazı, kurgu kapsamı ve çıktı formatını netleştirerek revizyon koşullarını karşılaştırın."
  },
  "flair-ai-alternative": {
    "name": "Flair.ai",
    "focus": "Yapay zekâyla ürün görseli ve reklam tasarımı",
    "body": "E-ticaret kataloğu için referans ürüne bağlılık kritik olduğunda ambalaj yazısı, renk ve ürün oranları kontrol edilmelidir.",
    "check": "Aynı ürün referansıyla örnek hazırlayın; etiket okunaklılığını, arka planı ve marka uyumunu inceleyin."
  },
  "sofabrain-alternative": {
    "name": "SofaBrain",
    "focus": "Fotoğraftan iç mekân, dış mekân ve ticari alan tasarımı",
    "body": "Mevcut oda fotoğrafında farklı dekorasyon tarzları görmek isteyen kullanıcı, sabit mimari unsurların ne ölçüde korunduğunu incelemelidir.",
    "check": "Aynı fotoğrafta kapı, pencere ve oda geometrisini karşılaştırın; mobilya boyutlarını gerçek ölçülerden doğrulayın."
  },
  "spacely-ai-alternative": {
    "name": "Spacely AI",
    "focus": "Fotoğraf, eskiz ve 3D referanslardan mekân görselleştirme",
    "body": "Müşterisine ilk tasarım alternatiflerini göstermek isteyen bir tasarımcı için kullanılan referans türü ve düzeltme kontrolü önemlidir.",
    "check": "Fotoğraf ve eskiz girişlerini ayrı değerlendirin; yalnızca belirli bir malzemeyi değiştirmek istiyorsanız alan kontrolünü sınayın."
  },
  "mnml-ai-alternative": {
    "name": "mnml.ai",
    "focus": "Mimari görselleştirme ve yapay zekâ tasarım asistanı",
    "body": "Mimari projede konsept görsel, sunum videosu ve teknik doküman ayrı ihtiyaçlardır. Görsel sonuç uygulama projesi yerine geçmez.",
    "check": "Hangi tasarım girdisini ve hangi sunum çıktısını istediğinizi kesinleştirin, teknik kontrolü ayrı yürütün."
  },
  "promeai-alternative": {
    "name": "PromeAI",
    "focus": "Mimari eskiz ve model görüntüsünden render",
    "body": "Eskizin malzeme ve ışık varyasyonları görselleştirilebilir; fakat oluşturulan görsel ölçülü model olarak kabul edilmemelidir.",
    "check": "Aynı eskizden üretilen sonuçlarda açıklıkların, oranların ve ana mimari çizgilerin korunmasını inceleyin."
  },
  "apply-design-alternative": {
    "name": "Apply Design",
    "focus": "Özelleştirilebilen mobilya yerleşimiyle sanal döşeme",
    "body": "Emlak fotoğrafında aynı odanın birden fazla açıdan sunulması gerektiğinde mobilya ve dekor tutarlılığı önemlidir.",
    "check": "İki oda açısında eşya konumunu, eşya kaldırma seçeneklerini ve çıktı haklarını karşılaştırın."
  },
  "styldod-alternative": {
    "name": "Styldod",
    "focus": "Emlak fotoğraflarının sanal döşenmesi",
    "body": "Boş gayrimenkulü mobilyalı göstermek, fiziksel olarak değişmiş bir mülk izlenimi yaratmamalıdır. Görselin sanal döşendiğini belirtin.",
    "check": "İlan görselinin teslim biçimini, düzeltme sürecini ve gerçekte mevcut olmayan nesnelerin açıklanmasını inceleyin."
  },
  "boxbrownie-alternative": {
    "name": "BoxBrownie",
    "focus": "Emlak fotoğraf düzenleme ve sanal mobilya yerleştirme",
    "body": "Profesyonel ilan fotoğrafı teslimi ile henüz konsept aşamasındaki önizleme farklı amaçlara hizmet eder.",
    "check": "İlan için gereken dosya ölçülerini, fotoğraf düzenleme kapsamını ve sanal döşeme açıklamasını doğrulayın."
  },
  "roomstage-alternative": {
    "name": "RoomStage",
    "focus": "Yüklenen boş oda fotoğraflarını yapay zekâyla döşeme",
    "body": "Boş mülkü görsel olarak sunarken sabit yapı unsurlarının korunması ve mobilya ölçeği önemlidir.",
    "check": "Gerçek boş oda fotoğrafını kullanıp dekor tarzını, çözünürlüğü ve pencere gibi sabit unsurları kontrol edin."
  },
  "homebyme-alternative": {
    "name": "HomeByMe",
    "focus": "2D kat planı ve 3D ev döşeme yazılımı",
    "body": "Mobilyaları ölçülü bir plan üzerinde düzenleme ihtiyacı ile görsel konsept hazırlamak farklıdır.",
    "check": "Düzenlenebilir kat planı, gerçek mobilya ölçüleri ve 3D görünüm gereksinimlerini ayrı ayrı değerlendirin."
  },
  "archivinci-alternative": {
    "name": "ArchiVinci",
    "focus": "Eskiz, fotoğraf ve model görüntüsünden mimari render",
    "body": "Mimari sunumda aynı tasarımın farklı malzeme ve ışık varyasyonlarının ana yapıyı koruması gerekir.",
    "check": "Aynı cephe veya fotoğrafı kullanarak açıklıkların, oranların ve malzeme sürekliliğinin korunmasını inceleyin."
  },
  "ai-homedesign-alternative": {
    "name": "AI HomeDesign",
    "focus": "Emlak ilanı için sanal döşeme ve görsel varyasyonlar",
    "body": "Boş bir odayı farklı tarzlarda sunmak, mülkün gerçek ölçülerini ya da özelliklerini değiştirmek anlamına gelmemelidir.",
    "check": "Mobilya ölçeğini, sabit mimari unsurları, görsel düzeltme seçeneklerini ve ilan açıklamasını kontrol edin."
  },
  "decor8-ai-alternative": {
    "name": "Decor8.ai",
    "focus": "Fotoğraftan oda yenileme, tarz ve renk görselleştirme",
    "body": "Duvar boyası ve mobilya stilini karşılaştırmak isteyen kişinin ekran görüntüsünü fiziksel renk örneğiyle karıştırmaması gerekir.",
    "check": "Temsilî ışık koşullarında çekilmiş oda fotoğrafı kullanın; renk ve yüzey önerilerini gerçek malzeme örnekleriyle doğrulayın."
  },
  "paintit-ai-alternative": {
    "name": "Paintit.ai",
    "focus": "Fotoğraf, eskiz ve doğal dille mekân konsepti geliştirme",
    "body": "Müşteriyle malzeme, mobilya ve görsel tarzı tartışırken konseptte görünen her eşyanın satın alınabilir olduğunu varsaymayın.",
    "check": "Revizyon olanaklarını, mobilya tedariki ihtiyacını ve ticari kullanım koşullarını ayrı ayrı karşılaştırın."
  }
} as Record<string,{name:string;focus:string;body:string;check:string}>;
const turkeyExtra={
  "creatify-alternative": "Ürün bağlantısından hazırlanan reklam videosunda fiyat, ürün adı ve özellikler yanlış aktarılabilir. Bir örnek ürün seçip metin doğruluğunu, senaryo düzenlemesini ve istenen video oranını kontrol edin.",
  "arcads-alternative": "Yapay zekâ oyunculu reklamda gerçek kullanıcı deneyimi iddiasından kaçının. Aynı reklam metnini farklı sunucu seçenekleriyle değerlendirip izin ve açıklama koşullarını inceleyin.",
  "topview-alternative": "Ürün odaklı kısa reklam hazırlarken referans ürünün renklerini ve ambalajını korumak önemlidir. Aynı ürün için açılış, ürün gösterimi ve çağrı metnini ayrı kontrol edin.",
  "adcreative-ai-alternative": "Statik reklam varyasyonlarında marka renklerini, metin okunaklılığını ve platform boyutlarını karşılaştırın. Görsel performansı ancak gerçek kampanya verisiyle ölçülebilir.",
  "pippit-alternative": "Mağaza ürün sayfasından hazırlanan videoda katalog verileri ve gösterilen ürünün eşleşmesini kontrol edin. Otomatik mağaza bağlantısı veya yayın özelliği gerektiğinde güncel koşulları ayrıca doğrulayın.",
  "photoroom-alternative": "Aynı ürün fotoğrafında fon, gölge ve kenar doğruluğunu inceleyin. Ürün etiketi ve fiziksel özelliklerin gerçeğe aykırı değişmediğini doğrulayın.",
  "reimaginehome-alternative": "Boş bir konutu farklı mobilyalarla görselleştirirken duvar, kapı ve pencere gibi sabit öğeleri koruyun. Emlak ilanında görselin sanal döşendiğini belirtin.",
  "roomgpt-alternative": "Aynı oda fotoğrafında iki farklı dekorasyon tarzı karşılaştırın. Renk ve mobilya önerilerini ölçülü yerleşim planı olarak kullanmayın.",
  "interior-ai-alternative": "Mekânın görsel tarzını yenilemek ile duvar veya açıklık gibi yapısal unsurları değiştirmek farklıdır. Fotoğraf referansını sabit tutup değişen öğeleri inceleyin.",
  "virtual-staging-ai-alternative": "Boş oda fotoğrafına eklenecek mobilyaların gerçek ölçülerini ve dolaşım alanlarını ayrı doğrulayın. İlanda dijital döşeme açıkça belirtilmelidir.",
  "collov-ai-alternative": "Mevcut mobilyayı kaldırma veya yüzey malzemelerini değiştirme ihtiyacını belirleyin. Sonuçta sabit mimari ve oda ölçeğinin korunmasını kontrol edin.",
  "planner-5d-alternative": "Yeni mobilya satın almadan önce ölçülü kat planı gerekip gerekmediğine karar verin. Görsel konsept ile santimetre cinsinden doğrulanmış gerçek yerleşim farklı çıktılardır.",
  "homestyler-alternative": "2D plan, 3D düzenleme ve panoramik sunumu proje ihtiyacına göre ayrı değerlendirin. Gerçek alan ve mobilya ölçülerini bağımsız kontrol edin.",
  "foyr-neo-alternative": "Müşteri sunumu için mevcut kat planının doğru içe aktarılması, malzeme görünümü ve çıktı biçimi önemlidir. Ölçü doğruluğunu görsel render ile karıştırmayın.",
  "coohom-alternative": "3D modelleme ve render gereksinimini görsel önizlemeden ayırın. Özelleştirilebilir mobilya ve çıktı biçimlerini projenin ihtiyacına göre kontrol edin.",
  "decormatters-alternative": "Salon için renk, mobilya ve aydınlatma görseli oluştururken referans fotoğrafın ışık koşullarını dikkate alın. Fiziksel malzeme örnekleriyle son kararı doğrulayın.",
  "homedesigns-ai-alternative": "Aynı fotoğrafta duvar, zemin ve mobilya değişikliklerinin ayrı kontrol edilip edilmediğini inceleyin. Yapısal değişiklikleri uygulama öncesi uzmanla doğrulayın.",
  "ai-room-planner-alternative": "Oda yenileme fikrini değerlendirmek için bir referans fotoğraf kullanın. Oluşturulan mobilya düzeninin gerçek ölçülerle uyumunu ayrıca kontrol edin."
} as Record<string,string>;
export const comparisonUi={
 ...expansionComparisonUi,
  "tr": {
    "vs": "alternatifi: Crelavo ile karşılaştırma",
    "desc": "karşılaştırması: kullanım alanı, çalışma akışı ve karar vermeden önce kontrol edilmesi gerekenler.",
    "scope": "Odak alanı",
    "crelavo": "Crelavo ne sunuyor?",
    "comparison": "Karar vermeden önce",
    "test": "Örnek bir projeyle değerlendirin",
    "faq": "Sık sorulan sorular",
    "question": "Hangisi benim projem için uygun?",
    "question2": "Ticari kullanım veya satın alma mümkün mü?",
    "official": "Resmî ürün bilgisi",
    "english": "İngilizce karşılaştırma ve kaynaklar",
    "related": "Diğer karşılaştırmalar",
    "spaceCta": "Mekân tasarımı önizlemesini incele",
    "bizCta": "Business paketlerini incele",
    "spaceFit": "Crelavo; ev, mağaza, ofis, restoran ve diğer alanlarda dört bütçe seviyesiyle döşeme konseptlerini önizlemeye yarar. Otomatik yapay zekâ üretimi ve ticari indirmeler şu anda açık değildir.",
    "bizFit": "Crelavo Business, e-ticaret için aylık ve yıllık ürün görseli, video ve reklam içeriği paketlerini sunar. Siparişten önce mevcut teslimat durumunu, kapsamı ve kullanım haklarını paket sayfasında doğrulayın.",
    "spaceLimit": "Bu görseller ölçülü kat planı veya uygulama projesi değildir. Ölçüleri, güvenliği ve uygulanabilirliği bağımsız olarak doğrulayın; otomatik üretim ve ticari indirme henüz açık değildir.",
    "bizLimit": "Paket seçmeden önce teslim edilecek içerik adetleri, revizyonlar, formatlar, kullanım hakları ve satın alma durumunu doğrulayın. Gerçek içerik üreticisinin deneyimi ile sentetik içerik aynı değildir.",
    "draft": ""
  },
  "de": {
    "vs": "Alternative: Vergleich mit Crelavo",
    "desc": "im Vergleich: Einsatzbereiche, Arbeitsabläufe und Entscheidungskriterien.",
    "scope": "Schwerpunkt",
    "crelavo": "Was bietet Crelavo?",
    "comparison": "Vor der Entscheidung",
    "test": "Ein Beispielprojekt prüfen",
    "faq": "Häufige Fragen",
    "question": "Welche Lösung passt zum Projekt?",
    "question2": "Sind kommerzielle Nutzung und Bestellung möglich?",
    "official": "Offizielle Produktinformationen",
    "english": "Englischer Vergleich und Quellen",
    "related": "Weitere Vergleiche",
    "spaceCta": "Raumgestaltung ansehen",
    "bizCta": "Business-Pakete ansehen",
    "spaceFit": "Crelavo bietet Vorschauen für Einrichtungskonzepte in Wohn- und Gewerberäumen mit vier Budgetstufen. Automatische KI-Produktion und kommerzielle Downloads sind noch nicht verfügbar.",
    "bizFit": "Crelavo Business zeigt monatliche und jährliche Kreativpakete für Produktbilder und Videos. Verfügbarkeit, Nutzungsrechte und Lieferumfang vor der Bestellung prüfen.",
    "spaceLimit": "Die Vorschau ersetzt keine maßgenaue Planung oder bautechnische Prüfung. Automatische Produktion und kommerzielle Downloads sind noch nicht verfügbar.",
    "bizLimit": "Prüfen Sie Lieferumfang, Formate, Korrekturen, Nutzungsrechte und aktuelle Bestellmöglichkeiten. Synthetische Inhalte sind keine echten Erfahrungsberichte.",
    "draft": "Redaktioneller Entwurf; noch nicht freigegeben."
  },
  "fr": {
    "vs": "alternative : comparaison avec Crelavo",
    "desc": "comparatif des usages, méthodes de travail et points à vérifier.",
    "scope": "Spécialité",
    "crelavo": "Que propose Crelavo ?",
    "comparison": "Avant de choisir",
    "test": "Évaluer un projet type",
    "faq": "Questions fréquentes",
    "question": "Quelle solution convient à mon projet ?",
    "question2": "Les usages commerciaux et la commande sont-ils possibles ?",
    "official": "Informations officielles",
    "english": "Comparatif anglais et sources",
    "related": "Autres comparatifs",
    "spaceCta": "Explorer l’aperçu d’aménagement",
    "bizCta": "Consulter les offres Business",
    "spaceFit": "Crelavo permet de prévisualiser des concepts d’aménagement résidentiel et commercial selon quatre budgets. La production IA automatique et les téléchargements commerciaux ne sont pas encore disponibles.",
    "bizFit": "Crelavo Business présente des offres mensuelles et annuelles de visuels produit et vidéos e-commerce. Vérifiez les disponibilités, les droits et le périmètre avant de commander.",
    "spaceLimit": "Les concepts ne remplacent pas les plans cotés ni la vérification technique. La production automatique et les téléchargements commerciaux ne sont pas encore disponibles.",
    "bizLimit": "Vérifiez les livrables, les révisions, les droits d’usage et la possibilité de commander. Un contenu synthétique ne constitue pas un témoignage réel.",
    "draft": "Brouillon éditorial non encore approuvé."
  },
  "es": {
    "vs": "alternativa: comparación con Crelavo",
    "desc": "comparación de usos, flujos de trabajo y criterios de elección.",
    "scope": "Especialidad",
    "crelavo": "¿Qué ofrece Crelavo?",
    "comparison": "Antes de elegir",
    "test": "Evaluar un proyecto de ejemplo",
    "faq": "Preguntas frecuentes",
    "question": "¿Qué solución encaja en mi proyecto?",
    "question2": "¿Es posible comprar o utilizar el contenido comercialmente?",
    "official": "Información oficial del producto",
    "english": "Comparación en inglés y fuentes",
    "related": "Otras comparaciones",
    "spaceCta": "Explorar la vista previa de espacios",
    "bizCta": "Consultar paquetes Business",
    "spaceFit": "Crelavo ofrece vistas previas de conceptos de mobiliario residenciales y comerciales en cuatro presupuestos. La producción automática y las descargas comerciales aún no están disponibles.",
    "bizFit": "Crelavo Business muestra paquetes mensuales y anuales de imágenes y vídeos de producto. Confirma disponibilidad, alcance y derechos de uso antes de contratar.",
    "spaceLimit": "La vista previa no sustituye planos medidos ni comprobaciones técnicas. La generación automática y las descargas comerciales aún no están disponibles.",
    "bizLimit": "Consulta entregables, revisiones, formatos, derechos y disponibilidad. Un contenido sintético no es un testimonio real.",
    "draft": "Borrador editorial pendiente de aprobación."
  },
  "zh": {
    "vs": "替代方案：与 Crelavo 对比",
    "desc": "对比使用场景、工作流程和选型要点。",
    "scope": "产品侧重点",
    "crelavo": "Crelavo 提供什么？",
    "comparison": "选择之前",
    "test": "使用样例项目进行评估",
    "faq": "常见问题",
    "question": "哪种方案适合我的项目？",
    "question2": "可以购买或用于商业用途吗？",
    "official": "官方产品信息",
    "english": "英文对比与来源",
    "related": "其他对比",
    "spaceCta": "查看空间设计预览",
    "bizCta": "查看 Business 套餐",
    "spaceFit": "Crelavo 提供住宅与商业空间的布置概念预览，并可比较四种预算档次。自动 AI 生产和商业下载尚未开放。",
    "bizFit": "Crelavo Business 展示电商产品图片与视频月度和年度方案。订购前请确认可用性、交付范围和使用权。",
    "spaceLimit": "预览不等于精确尺寸的施工图。请独立核实尺寸、安全及可行性；自动生产与商业下载尚未开放。",
    "bizLimit": "核实交付内容、修改次数、格式、使用权及订购状态。合成内容并非真实用户体验。",
    "draft": "编辑草稿，尚未审核发布。"
  },
  "ar": {
    "vs": "بديل: مقارنة مع Crelavo",
    "desc": "مقارنة الاستخدامات وسير العمل ومعايير الاختيار.",
    "scope": "مجال التركيز",
    "crelavo": "ماذا يقدم Crelavo؟",
    "comparison": "قبل الاختيار",
    "test": "تقييم مشروع نموذجي",
    "faq": "أسئلة شائعة",
    "question": "أي حل يناسب مشروعي؟",
    "question2": "هل الشراء والاستخدام التجاري متاحان؟",
    "official": "معلومات المنتج الرسمية",
    "english": "المقارنة الإنجليزية والمصادر",
    "related": "مقارنات أخرى",
    "spaceCta": "استكشف معاينة تصميم المساحات",
    "bizCta": "راجع باقات Business",
    "spaceFit": "يقدم Crelavo معاينة لمفاهيم تأثيث المساحات السكنية والتجارية وفق أربع فئات للميزانية. الإنتاج التلقائي والتنزيلات التجارية غير متاحة بعد.",
    "bizFit": "يعرض Crelavo Business باقات شهرية وسنوية لصور المنتجات وفيديوهات التجارة الإلكترونية. تحقق من التوفر ونطاق التسليم وحقوق الاستخدام قبل الطلب.",
    "spaceLimit": "المعاينة ليست مخططاً هندسياً دقيقاً؛ تحقق من القياسات والسلامة بصورة مستقلة. الإنتاج التلقائي والتنزيلات التجارية غير متاحة بعد.",
    "bizLimit": "تحقق من التسليمات والمراجعات والصيغ والحقوق وإمكانية الطلب. المحتوى الاصطناعي ليس شهادة تجربة حقيقية.",
    "draft": "مسودة تحريرية غير معتمدة بعد."
  }
} as const;
export function comparisonPath(locale:string,slug:string){return (locale==="en"?"":"/"+locale)+"/alternatives/"+slug;}
export function getLocalComparison(locale:ComparisonLocale,slug:string){
 if(!targetSet.has(slug))return undefined;
 const english=getAlternativePage(slug);if(!english)return undefined;
 const old=getLocalizedAlternative(locale,slug), fresh=locale==="tr"?turkeyNew[slug]:undefined;
 const regional=commerceComparisonCopy(locale,slug)??otherComparisonCopy(locale,slug)??editorComparisonCopy(locale,slug)??legacyVideoCopy(locale,slug)??additionalComparisonCopy(locale,slug)??(locale==="de"||locale==="fr"?deFrComparisonCopy[slug]?.[locale]:locale==="es"||locale==="zh"||locale==="ar"?esZhArComparisonCopy[slug]?.[locale]:locale==="nl"||locale==="it"||locale==="el"?nlItElComparisonCopy[slug]?.[locale]:locale==="ro"||locale==="az"?roAzComparisonCopy[slug]?.[locale]:undefined);
 const priorityFocus=priorityLocalizedFocus(locale,slug);
 if(!old&&!fresh&&!regional&&!priorityFocus)return undefined;
 const focus=priorityFocus||fresh?.focus||regional?.focus||old?.focus;
 if(!focus)return undefined;
 const space=english.category==="AI space design";
 const body=priorityFocus??fresh?.body??regional?.body??(locale==="tr"?turkeyExtra[slug]??old?.guide:old?.guide)??"";
 return {name:fresh?.name??old?.name??english.competitor,focus,body,check:fresh?.check??old?.guide??"",space,source:priorityComparison(slug)?.source??categoryComparisonSources[slug],approved:Boolean(priorityFocus)||locale==="tr"||Boolean(regional?.body)};
}
export function publishedComparisonSlugs(){return targetComparisonSlugs.filter(slug=>comparisonLocales.some(locale=>getLocalComparison(locale,slug)?.approved));}
export function publishedComparisonRoutes(){return publishedComparisonSlugs().flatMap(slug=>comparisonLocales.filter(locale=>getLocalComparison(locale,slug)?.approved).map(locale=>({locale,slug,path:comparisonPath(locale,slug)})));}
export function comparisonAlternates(slug:string):Record<string,string>|undefined{
 const locales=comparisonLocales.filter(locale=>getLocalComparison(locale,slug)?.approved);
 if(!locales.length)return undefined;
 return {en:comparisonPath("en",slug),...Object.fromEntries(locales.map(locale=>[locale,comparisonPath(locale,slug)])),"x-default":comparisonPath("en",slug)};
}

// Guides remain separate from named-product registry and metrics.
export function localizedAlternativeRouteSlugs(locale:ComparisonLocale){return [...targetComparisonSlugs.filter(slug=>Boolean(getLocalComparison(locale,slug))),...guideSlugs];}
