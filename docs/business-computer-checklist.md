# Crelavo Business — bilgisayara geçince yapılacaklar (1 Aralık 2026)

Bu liste kullanıcı tarafından bilgisayara dönüldüğünde uygulanmak üzere ayrılmıştır. Tamamlanmamış işlemler; canlı satışa geçiş onayı değildir.

## Whop — kullanıcı işlemleri
- [ ] Dashboard > Products > Crelavo Creative Starter > Affiliates: global %30 komisyonu kapat.
- [ ] Aynı işlemi Creative Growth ve Creative Premium için yap. Eski ürünlerin affiliate ayarlarını değiştirme.
- [ ] Whop destek ekibine şirket `biz_NzUNLBa0iKX4KW` için yinelenen abonelik işlem limitinin en az 5.000 USD'ye yükseltilmesi talebini ilet. Gerekçe: Premium Annual 3.350,40 USD / 365 gün, ürün `prod_YYfWWkuq4Yb2W`.
- [ ] Limit onayından sonra Premium Annual planını aynı fiyatta, USD, recurring, 365 gün, ek başlangıç ücreti 0, deneme ve taksit kapalı, vergi exclusive, görünürlük hidden olarak oluştur; gerçek plan ID ve checkout URL'yi ilet.
- [ ] Developer bölümünde mevcut şirket API anahtarının plan/ödeme/üyelik okuma izinlerini ve webhook aboneliklerini kontrol et. Anahtarı sohbet mesajında paylaşma. İmzalı webhook için payment.succeeded, payment.failed, membership.activated, membership.deactivated, refund.created, dispute.created olaylarının doğrulanması gerekiyor.
- [ ] Business yönetim panelindeki Whop plan kontrolü ile mevcut planları doğrula. Hata varsa ekranı paylaş; ödeme yapma.
- [ ] Ürün ve planları gizli tut; gerçek ödeme ve canlı satış için ayrıca kabul testi ve onay gerekir.

## Bilgisayar başında ortak kabul testleri
- [ ] Admin Business: video sıralama, hero, fotoğraf yükleme/URL ve önce-sonra örnekleri, kaydetme.
- [ ] Marka analizi: yöneticiye özel AI ve kaynaklı web araştırması, maliyet kontrolü.
- [ ] Beş dil, mobil/masaüstü, menü ve teklif akışı.
- [ ] Sandbox ödeme, tekrar webhook, aylık/yıllık haklar, yenileme, iptal/iade, kullanıcı izolasyonu.
- [ ] Gerçek üretim ve teslimat, maliyet/kârlılık, satış açma ve canlı yayın onayı.

Not: Bu belge yapılacakları saklar; bilgisayar kullanımını otomatik algılayan bir hatırlatıcı değildir. 

## Yeni teknik kabul kontrolü
- [ ] Yönetim paneli > Creative ödeme kanıtı doğrulama: gerçek sandbox payment ID, membership ID ve doğrulanmış test müşteri UUID eşleşmesini kontrol et; yanlış müşteri veya fiyatı reddetmesi gerekir.
- [ ] Hak panelinin yalnızca test ortamında açılması, yetkisiz oturum ve farklı müşteri kontrolü. Üretim aktivasyonu kapalı kalacak.
- [ ] Üyeliğin geçerli ücretli dönem başlangıç/bitiş verileri, iptal/iade durumu ve ödeme eşleşmesi doğrulanmadan hak tanımlama yapılmamalı.
- [ ] Whop planlarının fiyat ve kapsamı ile yönetim panelindeki fiyat/kapsam aynı olmalı; değişiklikler yeni plan sürümü olarak ele alınmalı.

## Maliyet ve kârlılık kabulü
- [ ] Business yönetimi > Paket maliyeti ve kârlılık: gerçek Whop ödeme komisyonunu, affiliate durumunu, aylık sabit gideri ve sağlayıcı başına gerçek görsel/revizyon/karakter/marka maliyetini doğrula.
- [ ] Yıllık indirim ve tüm aylık hakların kullanılması durumunda üç paketin maliyet sınırını kontrol et; doğrulanmamış maliyet sıfır sayılmamalı.
- [ ] Merkezi üretim motorunda Business hak rezervasyonu ve gerçek sağlayıcı maliyet kayıtları atomik olarak bağlanmadan ücretli üretimi açma.

## Video üretimi ve özel teslimat kabulü (1 Aralık)
- [ ] PoYo MAGI-2 hesabının güncel ticari kullanım, kota ve ücret koşullarını doğrula; tek yetkili test ve mutabakat yapılmadan üretim açılmayacak.
- [ ] Test ortamında özel final video bucket'ını Storage API/Dashboard üzerinden oluştur ve public=false, MP4 dosya türü/limit, sahiplik ve service-role erişimini doğrula. Eski canlı depolamaya dokunma.
- [ ] İş kimliği, rezervasyon, sağlayıcı task ID, gerçek fatura maliyeti ve dosya hash eşleşmesi kontrolü; FFmpeg çalışma ortamı, 1080p/format/ses ve süre kabulü.
- [ ] Müşteri Business panelinde video geçmişini, oturum izolasyonunu ve belirsiz sağlayıcı durumunda yeniden gönderimin engellenmesini test et. Sağlayıcı 'finished' cevabı tek başına teslimat sayılmaz.

## Marka ve görsel üretim kabulü
- [ ] Yalnızca crelavo-test veritabanına bağlı preview üzerinde Brand workspace pilotunu aç; CRELAVO_BUSINESS_BRAND_TEST_ENABLED=1 ve CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED=1. Canlı ortam kapalı kalacak.
- [ ] Starter/Growth/Premium marka sınırları (1/3/5) ve kalıcı karakter sınırları (0/1/3), hesap izolasyonu, kütüphane sürüm eşleşmesi, arşivleme/sürüm güncelleme ihtiyaçları kontrol edilmeli.
- [ ] Karakter bağlantısı yüz/ses kullanım izni değildir. Üretim öncesi mevcut medya kütüphanesi izin kaydını, güncel sürümü ve dosya doğrulamasını ayrıca kontrol et.
- [ ] Website pilot tarifelerini Business tarifesi olarak kullanma. Business görsel modeli için güncel ticari fiyat kanıtı, maliyet bütçesi, hak rezervasyonu, gerçek ürün görseli ve özel teslimat doğrulaması gerekli.

## Kampanya ve kanal bağlantıları kabulü
- [ ] Test Business panelinde marka bazında kampanya oluştur, düzenle, içerik onayla ve arşivle. Düzenleme eski onayı geçersiz kılmalı; diğer müşteri hesabı erişememeli.
- [ ] Connections ekranında Instagram, TikTok, YouTube, Meta, Pinterest, Shopify ve WooCommerce için gerçek OAuth/hesap izinlerini ve uygulama onaylarını kontrol et. Test veritabanında connected account tabloları bulunmadı; mevcut bağlantı altyapısının test şemasını ve güvenli token yönetimini ayrıca doğrula.
- [ ] Google Ads, Trendyol, Amazon ve Website hedefleri şimdilik manuel teslimat; doğrudan API entegrasyonu veya yayın varmış gibi gösterilmemeli.
- [ ] İçerik onayı yayın izni değildir. Gerçek medya dosyası, hesap sahipliği, hedef ürün ve ayrı son yayın onayı doğrulanmadan platforma içerik gönderme veya reklam harcaması başlatma.

## Beş dil satış sayfası ve portföy kabulü
- [ ] EN/TR/DE/FR/ZH Business sayfalarında aynı yayınlanmış video portföyünü, filtreleri, mobil oynatıcıyı ve teklif bağlantılarını kontrol et. Video başlıkları/açıklamaları kaynak diliyle kalır; özgün çeviri ve ayrı altyazı onayı gerekiyor.
- [ ] Beş dilde paket karşılaştırması, Premium yıllık planın kullanılamadığı uyarısı, vergi ve teklif koşulları, Pinterest dahil kanal seçimi ve ek üretim formunu kontrol et.
- [ ] Gerçek ürün fotoğrafları ve önce/sonra örneklerini yönetim panelinden onayla. Video kapakları fotoğraf teslimatı gibi sunulmamalı.
- [ ] Canonical/hreflang, mobil ve masaüstü tarayıcı, dil kalitesi ve teklif teslimatı doğrulanana kadar Business sayfaları noindex kalacak; sitemap ve indekslemeye ancak kabulden sonra ekle.

## Marka analiz pilotu ve admin son kontrolleri
- [ ] Yönetim paneli > AI analiz: maliyet onayının sunucuda zorunlu olduğunu, URL sorgusu ve hash bilgisinin dış sağlayıcıya aktarılmadığını doğrula. Web araştırması sadece yöneticiye açık kalır.
- [ ] Ücretsiz brief analiz pilotu: yalnızca test Supabase, preview ve onaylı model ile CRELAVO_FREE_BRAND_ANALYSIS_TEST_ENABLED=1. Bir doğrulanmış hesap/gün, 10 toplam/gün, 20 pilot boyunca; başarısız çağrı da kotayı tüketir. Gerçek maliyet ve çıktı kabulü olmadan bayrağı açma.
- [ ] Pilot formunda açık veri aktarımı onayı, beş yanıt dili, doğru kaynak açıklaması ve ödeme/kredi düşülmediğini kontrol et. Kamuya açık ücretsiz web taraması veya otomatik üretim henüz yok.
- [ ] Admin Business ayar kaydı sonrası beş dilin de yenilendiğini, yayınlanmamış video seçilemediğini ve fiyat değişikliğinin Whop planıyla tutarlılığını kontrol et.

## 1 Aralık son teknik kabul kaydı
- 8d96e39 preview READY: EN/TR/DE/FR/ZH satış sayfalarının tümü HTTP 200; HTML lang, title, canonical, noindex, galeri ve paket karşılaştırması mevcut.
- Oturumsuz GET: /api/business/allowances, /video-history, /brands, /campaigns, /free-brand-analysis HTTP 401.
- crelavo-test: 10 Business tablosunda RLS aktif; anon/authenticated doğrudan okuma ve authenticated insert yetkisi yok. 12 Business RPC'si yalnızca service_role ile çalıştırılabilir.
- HTTP robots başlığı ile HTML noindex arasındaki tutarsızlık a338069 kaydıyla düzeltildi; yeni preview üzerinde beş dilde tekrar kontrol edilecek.
- [ ] Gerçek tarayıcıda 360/390/768/1280/1440 px: menü, video oynatma, filtre, tablo taşması, mobil nav, teklif formu, klavye ve oturumlu müşteri/admin ekranları. HTTP kontrolü görsel kabul değildir.
- [ ] Preview ortamının gerçek test Supabase ve güvenli test kimlikleri ile çalıştığı doğrulanmadan pilot bayrakları açılmamalı. Canlı ödeme/üretim/indeksleme kapalı tutulmalı.

## Özel video deposu ve son SEO kontrolü
- 83b61e1 READY: beş dilde HTTP 200, HTML robots ve HTTP X-Robots-Tag noindex, follow; galeri mevcut. Önceki çelişki giderildi.
- crelavo-test üzerinde business_private_server_only kuralı uygulandı ve pg_policies üzerinden doğrulandı. Anon/authenticated Business bucket nesnelerine doğrudan erişemez; diğer depolar etkilenmez.
- [ ] Yalnızca test projesinde Storage API/Dashboard üzerinden business-creative-private bucket oluştur: private, video/mp4, 50 MiB (52428800 bayt). Var olan bucket'ı değiştirmeden kontrol eden scripts/business-private-storage-preflight.mjs hazır. Güvenli yerel ortamda BUSINESS_TEST_SUPABASE_URL ve BUSINESS_TEST_SUPABASE_SERVICE_ROLE_KEY ayarlanır; anahtar paylaşılmaz. Oluşturmak için node scripts/business-private-storage-preflight.mjs --create-test-bucket, kontrol için bayraksız çalıştır.
- [ ] Test worker, CRELAVO_BUSINESS_PRIVATE_STORAGE_TEST_ENABLED=1 yalnızca test Supabase ile; gerçek provider task ID ve terminal_review işine bağlı MP4 decode, süre, yükleme ve SHA-256 tekrar okuma kabulü. Çözünürlük/ses ve ödeme mutabakatı ayrıca doğrulanmadan teslimat veya download açılmaz.

## Business görsel üretim hakkı ve maliyet rezervasyonu
- Test veritabanında ayrı image tarifeleri, dönem bütçeleri ve iş kayıtları eklendi. Onaysız tarife, maliyet limiti, tekrar talep, belirsiz sonuç, başarısız işin hakkını iade ederken gerçek maliyetini kaydetme, başarılı mutabakat ve müşteri ayrımı testleri geçti. Fixture kayıtları geri alındı.
- [ ] Business görsel sağlayıcısı için gerçek tarife ve kanıt kaydı, dönem maliyet sınırı ve video bütçesiyle birlikte toplam paket maliyet sınırı onaylanmalı; Website tarifesi kullanılmamalı.
- [ ] Marka seçimi, görsel amacı, oran, metin brief ve gerçek kalan haklar ile image-quote endpointi test edilecek. Ürün referans yükleme, ürün doğruluğu, tek sefer dispatch, doğrulanmış görsel teslimatı ve gerçek maliyet mutabakatı henüz bağlanmadı.

## Ortak görsel/video bütçesi kabulü
- Test DB: business_combined_media_budget migration uygulandı. Ortak bütçe yokken reddetme, başarısız rezervasyon rollback, karma görsel/video harcaması, video claim öncesi yeniden maliyet kontrolü ve gerçekleşen maliyet aşımı testleri geçti. Fixture bütçe ve işler sıfırlandı.
- [ ] Her doğrulanmış abonelik dönemi için ödeme komisyonu, affiliate, sabit gider ve diğer hizmet maliyetleri düşüldükten sonra onaylı ortak medya bütçesi tanımlanmalı; ayrı image/video bütçeleri de geçerli olmalı. Gerçek maliyet limitleri otomatik belirlenmedi.
- [ ] Görsel/video teklif endpointlerinde ortak bütçe eksikliği/aşımı gösterilmeli. Teklif rezervasyon değildir; veritabanı rezervasyonda ve video claim aşamasında tekrar kontrol eder. Paralel gerçek istek, görsel dispatch, özel çıktı ve mutabakat kabulü yapılmadı.

## Teknik video kalite kontrolü ve teslimat kanıtı
- Test DB: business_video_artifact_manifest uygulandı. Dosya kanıtı yokken teslimat reddi ve hak rollback, kullanıcı/task eşleşmesi, görüntü oranı/ses süresi, değiştirilmiş hash reddi ve fixture mutabakatı geçti. Test kayıtları geri alındı.
- [ ] FFmpeg kalite smoke testinin son Vercel derlemesinde geçtiğini doğrula. Kod tüm video karelerinde hedef 1080p boyutları ve kare piksel, video ve ses süreleri kontrol ediyor; görsel estetik, marka doğruluğu veya ses içeriği onayı değildir.
- [ ] Test bucket henüz oluşturulmadı. Gerçek sağlayıcı MP4'ü, private upload/readback, hash, kayıt ve bağımsız gerçek fatura mutabakatı uçtan uca doğrulanmalı. Manifest tek başına indirme izni değildir. Müşteri download kapalı.

## Görsel kalite ve teslimat kabulü
- Test DB: business_image_artifact_manifest migration uygulandı; tek claim, belirsiz sonuçta tekrar engeli, dosya kanıtı olmadan mutabakat reddi, hak rollback, müşteri/sağlayıcı kimliği ve boyut kontrolü, değişmez manifest testleri geçti. Fixture kayıtları geri alındı.
- [ ] Test Storage'da ayrı business-creative-images-private bucket oluştur: private, image/png only, 12582912 bayt. Restrictive storage kuralı hazır; video bucket değiştirilmemeli. Gerçek yükleme/okuma/hash ve dosya doğrulama testi yapılmadı.
- [ ] Sekiz oran için PNG decode/hash testlerinin derlemesi, gerçek MiniMax maliyet/receipt mutabakatı, ürün referansı ve görsel marka doğruluğu. Plan hash tam onaylı brief ile yeniden hesaplanmalı; ücretli worker bağlantısı henüz yok.
- [ ] Ortak medya geçmişi, farklı hesap izolasyonu ve gerçek dosya indirme yetkisi kabulü. İndirme henüz kapalı.

## Ürün referansı ve SKU kataloğu
- Test DB: business_product_references uygulandı; izin eksikliği, SKU tekrar/çakışma, hesap ayrımı, hash değişimi, izin iptali ve eski sürüm reddi testleri başarılı. Fixture ürün kaydı kalmadı.
- [ ] Studio object kütüphanesinde gerçek ürün görseli yükle, dosyayı ve original_or_licensed hak kaydını doğrula (yüz/ses izni olmayan ürün-only). Business marka + SKU kataloğuna bağla; image-quote seçimi ve izin/sürüm değişince reddedilmesi kontrol edilmeli.
- [ ] Katalog pilotu hesap başına 100 aktif ürün; bu geçici teknik sınırdır. Ürün arşivleme/sürüm değiştirme arayüzü henüz yok. Referans fotoğrafı gerçek sağlayıcıya aktarılmıyor; güvenli dosya readback, ürün odaklı model kabulü ve görsel marka doğruluğu gerekli.

## Referans dosyası ve video teklif bağlantısı
- 8946759 READY. Test model-original-quarantine bucket private ve 50.000.000 bayt limitli; mevcut referans deposu değişmedi.
- [ ] Gerçek Studio ürün fotoğrafını test worker ile oku; sahiplik, MIME, byte sayısı, SHA-256, tam decode ve izin/sürümün okuma sonrası tekrar doğrulanması. Business referans preflight sınırı 10 MB, 4.194.304 piksel, minimum 64x64, tek kare PNG/JPEG/WebP. Bu teknik pilot sınırıdır, sağlayıcı garantisi değildir.
- [ ] Görsel ve video planında ürün seçimi, değişen referans/ürün/tür nedeniyle plan hash değişimi, farklı hesap ve iptal edilmiş izin reddi. Plan sadece DB kimliğini doğrular; gerçek dosya readback ayrı worker adımıdır. Referans kullanılarak gerçek üretim kapalı. MiniMax character subject_reference ürün garantisi olarak kullanılmamalı; PoYo referans aktarımı için doğrulanmış yetkili teslimat kanalı ve ticari kabul gerekli.

## Onaylı üretim kuyruğu pilotu
- 38f39ab READY; referans dosyası testleri derlemede başarılı. Test DB business_held_media_queue migration: atomik görsel/video hak ve maliyet rezervasyonu, aynı istek tekrarında tek kayıt, çakışma reddi, dönem doğrulama, iki sağlayıcı claim kilidi, hesap ayrımı, iptal ve hak iadesi geçti. Fixture kayıtları geri alındı.
- [ ] Yalnızca test veritabanı + preview + doğrulanmış canary hesap ile CRELAVO_BUSINESS_HELD_QUEUE_TEST_ENABLED=1 ve CRELAVO_BUSINESS_HELD_QUEUE_CANARY_ID ayarları. Gerçek onaylı test abonelik/bütçe ve tarife gereklidir. Üretim kuyruğu sadece metin briefleri için; ürün referansı henüz dahil değil.
- [ ] Onaylı teklifte Confirm reservation, aynı istek tekrarı, held queue Refresh, iptal, kalan hak kontrolü; gerçek tarayıcıda doğrula. İptal edilmiş iş genel medya geçmişinde failed olarak görülebilir; held queue doğru cancelled durumunu gösterir.
- [ ] Held queue DB seviyesinde provider claim engeller; otomatik worker polling/paid dispatch bağlanmadı. Gerçek sağlayıcı çağrısı için ayrı release ve maliyet/teslimat kabulü gerekir. Canlıya geçmeden önce kuyruğun retry/expiry/iptal kullanıcı deneyimi ve paralel talepler test edilmeli.

## Güncelleme — 5 Aralık 2026
- [x] Premium Annual 2500 USD / 365 gün oluşturuldu (Whop kullanıcı teyidi): plan_3Dnq4mZwKxMqP. Eski 3350.40 oluşturma talebi iptal.
- [ ] Vergi dahil toplamın 2500 limitini aşıp aşmadığını Whop destek ile doğrula; limit artışı şimdilik zorunlu değil. Altı planı admin üzerinden GET doğrula, affiliate ve negatif bakiye kontrolü, ödeme/üyelik/webhook kabulü. Satış kapalı.
