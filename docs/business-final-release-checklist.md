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
