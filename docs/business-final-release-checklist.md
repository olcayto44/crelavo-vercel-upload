# Crelavo Business — tek son kabul ve canlı yayın listesi (2 Aralık 2026)

Bu liste önceki ayrıntılı business-computer-checklist.md kayıtlarını birleştirir. READY derleme veya fixture testi gerçek ücretli üretim, ödeme ya da müşteri kabulü değildir. Her kapı gerçek kanıtla kapanır. Canlı veritabanı, ödeme, üretim ve indeksleme kabulden önce değiştirilmez.

| No | İş paketi | Son kanıt / durum | Kapanış koşulu |
|---|---|---|---|
| 1 | Profesyonel ürün fotoğrafı portföyü | Yönetici onaylı ortak portföy bileşeni EN/TR/DE/FR/ZH bağlı; yeni görsel üretilmedi | Moda, kozmetik, elektronik, mobilya ve gıda için özgün/izinli gerçek ürün görselleri; doğrulanmış önce/sonra örnekleri; ürün doğruluğu, başlık ve yayın hakkı; yönetici kaydı ve 5 dil görsel kabulü |
| 2 | Gerçek AI üretim ve dosya teslimatı | Rezervasyon, bütçe, tek claim, teknik FFmpeg/PNG, manifest, referans ve held queue testleri geçti; ücretli dispatch kapalı; iki özel final bucket eksik | Test Storage API ile iki bucket; doğrulanmış sağlayıcı tarife/izin; test abonelik ve bütçe; kontrollü tek gerçek video ve tek görsel, referans/karakter izinleri; gerçek fatura/receipt ve hash; private upload/readback; yalnızca sahibine teslimat/indirme; hata ve iade; otomatik worker bağlantısı |
| 3 | Whop ödeme ve abonelik | Beş plan eşlemesi ve sentetik aktivasyon/RPC testleri hazır; gerçek checkout/abonelik aktivasyonu doğrulanmadı; Premium Annual eksik | Mevcut üç ürünün affiliate ayarı; işlem limiti; Premium Annual plan; API ve webhook izinleri; güvenli test checkout, gerçek payment/membership bağlama, ücretli dönem, yenileme/iptal/iade/dispute, idempotency; fiyat ve hak uyumu; ayrı Business aktivasyon |
| 4 | Mobil ve masaüstü tasarım | 292a7e1 READY, beş dil HTTP 200, doğru html lang/canonical, noindex, galeri ve karşılaştırma | Gerçek tarayıcıda 360/390/768/1280/1440 px; menü, player, filtre, fotoğraf, form, tablo, klavye, çeviri; müşteri ve admin ekranları; hataları gider ve yeniden test et |
| 5 | Oturumlu müşteri ve yönetici | 8 Business GET endpointi oturumsuz 401; test DB 19 Business tablosu RLS açık, doğrudan client erişimi 0; 28 business RPC client execute 0 | Güvenli test hesaplarıyla kayıt/e-posta doğrulama/giriş/çıkış, yanlış hesap izolasyonu, admin ayar kaydı, ücretsiz analiz, marka/ürün/karakter, kampanya, teklif, queue onayı ve iptali, üretim geçmişi ve indirme; izinli sosyal/store bağlantıları |
| 6 | Canlı yayın | Kapalı | İlk 5 paketin kanıtı; güvenlik, maliyet, hukuki metinler, geri alma planı, production migration/ayarları ve kontrollü yayın onayı; ödeme/üretim aktivasyonu ve sitemap/noindex kaldırma ancak kabul sonrası |

## Test depoları
Test projesi mevcut model-original-quarantine deposu private. Business video ve PNG final depoları eksik. scripts/business-private-storage-preflight.mjs iki final depoyu kontrol eder; yalnızca test URL ve güvenli yerel ortam değişkenleriyle --create-test-buckets bayrağı kullanılarak oluşturulabilir. Var olan depoları değiştirmez. Bu scriptin gerçek çalıştırılması bekliyor.

## Bilgisayar başında kullanıcıya ait zorunlu adımlar
Whop affiliate/limit/Premium Annual ve yetkiler; test hesaplarıyla oturumlu kabul; test Storage kurulumu ve kontrollü üretim/ödeme kabulü. Gizli anahtarları sohbet veya depoya yazma. Ayrıntılar business-computer-checklist.md dosyasında.

## Yayın kuralı
Hiçbir iş yalnızca kodlandı diye tamamlanmış sayılmaz. Gerçek ödeme, ücretli sağlayıcı çağrısı, üretim veritabanı migration veya canlı yayın bu kabul belgesinin tamamlanması ve açık yayın kararı olmadan başlatılmaz.

## Ek son kabul düzeltmeleri (2 Aralık)
- Beş dil ortak fotoğraf portföyü b8f3f5a READY. Yeni özgün fotoğraf varlığı ve yayın onayı henüz yok.
- Whop plan/variant alanları: Business event classification yeni variant/variant_id alanlarını da tanır; ödeme kanıtı eşleşmeyen plan/variant ID'lerini reddeder. Business ödeme lookup 2026-11-25 sürümüne sabitlendi. Kaynak: https://skmtc.dev/whop/apis/whop-api/docs/variants/get ve https://whopmcp.com/changelog/ ; gerçek API cevabı/üyelik ve webhook kabulü hâlâ gerekli. Eski kredi ürünleri ve ödeme aktivasyonu değiştirilmedi.
- Tek komutla salt okunur preview preflight: BUSINESS_PREVIEW_URL ortam değişkeni son test deployment origin, gerekirse VERCEL_AUTOMATION_BYPASS_SECRET güvenli ortam değişkeni olarak; node scripts/business-preview-release-preflight.mjs. Beş locale HTTP/SEO ve sekiz oturumsuz JSON 401 kontrolü. Canlı siteye veya ücretli çağrıya gitmez. Scriptin yeni derlemesi ve çalıştırılması doğrulanmalı.

## 2 Aralık — son uygulamalar ve bilgisayar kabulü
- 7c5e315 READY; önceki Whop plan/variant fixture testleri derlemede başarılı. Gerçek sağlayıcı yanıtı ve vergi/üyelik alanları doğrulanmadı. Whop resmi plan belgesi https://docs.whop.com/api-reference/plans/retrieve-plan eski /plans/{id} biçimini gösteriyor; kullanılan sürümün /variants yolu ve API-Version-Date gerçek hesapla ayrıca doğrulanmalı. Ödeme/plan yaratma yapılmadı.
- 7c5e315 preview: beş yıllık fiyat sayfası HTTP 200, Premium yıllık 3350.40 ve noindex mevcut; Starter teklif sayfası 200. Sekiz satış sayfası bağlantısı (Amazon, Shopify, e-commerce video, media library, avatar, brand kit, campaign ve pricing) 200. Oturumsuz admin sayfasında özel ödeme kanıtı bölümü görünmüyor; dashboard kabuğu giriş içeriğiyle 200. Bu testler görsel veya oturumlu kabul değildir.
- Yönetim panelinde gerçek JPG/PNG/WebP ürün ve önce/sonra dosya yükleme mevcut public-showcase-media altyapısına bağlandı. 4 MiB limit ve herkese açık vitrin onayı; yükleme bitmeden form kaydı engeli; taslak videolar Business seçicisinden çıkarıldı. Yeni derleme ve oturumlu yükleme testi gerekli; yeni portföy dosyası yüklenmedi.
- scripts/business-storage-roundtrip.mjs: iki test final bucket oluşturulduktan sonra güvenli test ortamında --confirm-test-roundtrip ile gerçek sentetik PNG/MP4 upload, SHA-256 readback, anon download/sign engeli ve fixture silme. BUSINESS_TEST_SUPABASE_ANON_KEY de gerekir. Bu script henüz gerçek Storage'a karşı çalıştırılmadı; ücretli üretim, müşteri teslimatı veya ödeme testi değildir.

### Bilgisayara geçince tek kullanıcı kontrol sırası
1. Whop: üç Creative ürününün affiliate ayarı, 5000 USD limit talebi sonucunu kontrol, Premium Annual 3350.40/365 günlük gizli planı oluştur (limit onaylıysa), plan ID'si ve izinleri doğrula; anahtar paylaşma, test kabulünden önce ödeme yapma.
2. Test Supabase: iki özel final bucket kurulumunu ve Storage round-trip sonucunu kontrol et. Test projesi dışında değişiklik yok.
3. Yönetici: izinli ürün fotoğrafları/önce-sonra örneklerini yükle ve kaydet; galeri sırası, hero ve beş dil yansımasını kontrol et. Kamuya açık vitrine özel müşteri dosyası yükleme.
4. Tarayıcı: güvenli test kullanıcılarıyla mobil/masaüstü beş dil, kayıt/giriş/e-posta, admin, marka/ürün, teklif, kuyruk, iptal, farklı hesap izolasyonu. Son preview READY olmalı.
5. Kontrollü gerçek ödeme ve gerçek üretim: sağlayıcı ticari koşulları/bütçe, test checkout ve üyelik kanıtı, ayrı onaylı tek video ve görsel, maliyet ve dosya teslimatı kabulü. Otomatik dispatch, hak aktivasyonu ve müşteri download henüz tamamlanmadı.
6. İlk beş kapı kanıtla kapandıktan sonra açık canlı yayın kararı; rollback, güvenlik, yasal metinler ve indeksleme. Canlı sistem şu anda kapalı.

## Üyelik kanıtı ve müşteri geçmişi düzeltmesi — 2 Aralık
- 3f8aad3 ve c8e5dc6 READY: fotoğraf yükleme sırasında kayıt kilidi ve yayınlanmamış video filtreleme derlemeleri başarılı.
- Whop resmi üyelik/ödeme API belgeleri: https://docs.whop.com/api-reference/memberships/retrieve-membership ve https://docs.whop.com/api-reference/payments/retrieve-payment . Ödeme kanıtı ardından GET membership kontrolü eklendi: plan/ürün/şirket ve Whop kullanıcı ID + e-posta, active durum, iptal/pause/promo, geçerli 30/365 günlük dönem ve ödemenin bu dönemde alınması; tersine ödeme bildirimi tekrar kontrol edilir. Otomatik hak aktivasyonu yapılmaz. İlk pilotta iptal bekleyen üyelik ve tam süreye uymayan dönem incelemeye bırakılır. Gerçek API alanları ve sürüm header uyumluluğu, checkout/account binding ve son kullanıcı testi bekliyor.
- Müşteri medya geçmişinde iptal edilen held queue işi ayrı cancelled etiketiyle gösterilir; gerçek provider başarısızlığı ile karıştırılmaz. Yeni derlemeler ve oturumlu test bekliyor.
- Bilgisayar kabulüne ek: Whop payment proof ekranında gerçek ödeme/üyelik döneminin eşleştiğini, eski dönem ödemesi ve farklı hesap/üyelik reddini doğrula. Ücretli işlem başlatma veya üyelik hakkı yükleme bu salt okunur kontrolün parçası değildir.

## Özel indirme pilotu — 2 Aralık
- Test DB business_download_candidate migration uygulandı: video/görsel için mutabakat öncesi ve artifact kaydı var ama hak tüketilmemişken reddetme, geçerli aday, başka hesap/yanlış tür reddi, suspended abonelik reddi geçti. Fixture kayıtları geri alındı; anon/authenticated RPC çalıştıramaz. Kuyrukta held/cancelled olan iş hiçbir şekilde aday değildir.
- Private-download API ve müşteri geçmişi butonu yalnızca crelavo-test + doğrulanmış tek canary hesabı ve açıkça onaylı tek job/kind için hazırlanmıştır. CRELAVO_BUSINESS_DOWNLOAD_TEST_ENABLED, CRELAVO_BUSINESS_DOWNLOAD_CANARY_ID, CRELAVO_BUSINESS_DOWNLOAD_APPROVED_JOB_ID, CRELAVO_BUSINESS_DOWNLOAD_APPROVED_KIND ile ayrı kabul; mevcut private storage/entitlements test bayrakları da zorunludur. Şimdilik açılmadı.
- İndirme öncesi private bucket, MIME, boyut, SHA-256, tüketilen hak, sahiplik, aktif ücretli dönem ve reversal notice tekrar kontrol edilir. 60 saniyelik signed URL verilir; URL eline geçen kişi süre dolana kadar erişebilir, bu nedenle paylaşılmamalıdır. Aktif dönem şartı pilot için muhafazakâr geçici politikadır; abonelik bitince geçmiş teslimat erişimi ticari koşullarla ayrıca belirlenmeli.
- BLOKER: crelavo-test üzerinde payment_provider_events tablosu bulunmadığı tekrar doğrulandı; reversal sorgusu başarısız olunca indirme kapalı kalır. Gerçek Whop kabulü ve ayrı, doğrulanmış test reversal altyapısı olmadan bayrakları açma. İki final bucket, gerçek dosya, gerçek ödeme ve indirme kabulü hâlâ eksik. Test account/job onayı yalnızca sentetik veritabanı kaydıyla verilmemeli.
- [ ] Bilgisayar kabulü: gerçek depolar ve güvenli test reversal journal; dosya/ödeme kanıtı, başka kullanıcı, askıya alma/iade, süre sonu, geçersiz hash ve izinli indirme testi. Son derleme ve tarayıcı kabulü doğrulanmalı. Canlı üretim veya indirme etkinleştirilmedi.

## Ödeme/iade kayıt altyapısı — 2 Aralık
- Önceki test ortamı payment_provider_events eksikliği giderildi: canlı projeden yalnızca sütun/constraint şeması okunarak test-only-payment-provider-events.sql test projesine uygulandı; müşteri veya ödeme verisi kopyalanmadı. RLS açık; anon/authenticated erişimi kapalı. Canlı projeye yazılmadı.
- Test DB business_payment_journal_clear: Business payment.succeeded + doğru membership kaydı zorunlu. Boş kayıt, yanlış üyelik, ilgili iade, üyelik kapatma, kimliği belirsiz reversal blokları ve ilişkisiz iadenin engellememesi fixture testlerinde başarılı. Fixture kayıtları geri alındı; tablo boş. Gerçek imzalı webhook kabulü yapılmadı.
- Admin payment proof ve private-download gate bu yeni doğrulamaya bağlandı. Eski kredi akışı değiştirilmedi. Bilinmeyen reversal kaydı veya eski membership.deactivated kaydı pilotta manuel inceleme gerektirebilir; gerçek olay sıralaması/yenileme politikası ayrıca kabul edilmeli. Bu tablo ve RPC tek başına gerçek ödeme veya müşteri checkout binding kanıtı değildir.
- [ ] Bilgisayarda gerçek test webhook yapılandırması, imza, eşleşen ödeme/üyelik, duplicate/refund/dispute/deactivation, yanlış kimlik ve kayıt yokken fail-closed doğrula. Test tablosu artık hazır; iki final storage bucket, gerçek ödeme ve dosya kabulü hâlâ eksik. Bayraklar kapalı kalmalı.

## Üretim kuyruğu ön kontrolü — 2 Aralık
- Önceki ödeme kayıt bağlantıları d496346, d31d550 READY. Test DB business_preflight_held_media: video ve görsel held iş, ödeme kaydı eksikliği, başka hesap, ortak bütçe düşüşü, tarife iptali, iptal edilmiş iş senaryoları PASS. Fixture kayıtları geri alındı; queue ve payment event 0, authenticated execute yok.
- Ortak plan hash yardımcıları teklif ve preflight arasında aynı formülü kullanır. Worker hazırlık kontrolü mevcut rezervasyonu ikinci kez saymaz; plan kimliği, model maliyeti ve sağlayıcı ayarını yeniden kontrol eder. Yönetici panelinde canary-only Üretim kuyruğu ön kontrolü eklendi.
- [ ] Bilgisayarda test hesabıyla bir metin tabanlı video ve görsel teklifi onayla, admin ön kontrolünü çalıştır. Ödeme kaydı, bütçe, tarife ve plan hash eşleşmeleri, iptal ve değişiklikleri doğrula. Gerçek imzalı Whop olayı gereklidir; sentetik kayıtla ücretli üretim açılmamalı.
- Ön kontrol sadece anlık okuma/hesaplama, claim veya release yetkisi değildir. Yeni UI ve TypeScript build henüz doğrulanmadı; provider dispatch kilidi kaldırılmadı. Gerçek üretim, referans transferi, aktivasyon, Storage/indirme ve tarayıcı kabulü bekliyor.
