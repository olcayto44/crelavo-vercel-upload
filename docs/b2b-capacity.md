# B2B araştırması ve izinli e-posta

Mevcut Supabase projesinde `docs/sql/b2b-capacity.sql` dosyasını SQL Editor üzerinden uygulayın. Mevcut araştırma ve CRM tabloları gereklidir. Araştırma otomasyonu mevcut açma/kapama ayarını korur. Türkiye saatiyle 09.00'da bir ücretli sorgu yapar. Otomatik sorgu en fazla 250 ham kayıt ister. Yinelenen veya uygun olmayan kayıtlar nedeniyle CRM’e eklenen firma sayısı daha düşük olabilir. Manuel sorgu üst sınırı 1.000 olarak korunur.

Yalnızca belgeli pazarlama izinlerini `b2b_email_consent` tablosuna küçük harfli e-posta, CRM anahtarı, izin zamanı ve kanıt referansı ile aktarın. İptal edilen izinleri otomatik olarak yeniden açmayın. İzin kaldırıldığında `revoked_at` alanını güncelleyin. CRM araştırma kayıtları ve iç teklif taslakları izin veya gönderim içeriği değildir.

Her onaylı kampanya için `b2b_email_queue` tablosuna campaign, email, subject, body alanlarını girin. İçerik onayından sonra approved_at değerini ayarlayın. Aynı kampanya aynı adrese bir kez eklenebilir. Adresin ülkesi bağlı CRM firmasının araştırma pazarından gelir. ABD için New York, Kanada için Toronto saati kullanılır.

Resend üzerinde business@crelavo.com göndericisini, Vercel Production üzerinde RESEND_API_KEY ve en az 24 karakterli CRON_SECRET ayarlarını doğrulayın. Abonelikten çıkış adresi çalıştıktan sonra B2B_EMAIL_ENABLED=true ile dağıtın. Kapatmak için değeri false yapıp yeniden dağıtın.

Cron her beş dakikada en fazla 10 kayıt ayırır. Yerel 09.00 dahil, 17.00 hariçtir. Tüm pazarlarda İstanbul takvim gününde toplam 500 rezervasyon yapılabilir. Hatalı, engellenen ve sonucu belirsiz denemeler kotaya dahildir. accepted sağlayıcının kabulüdür. failed ve reserved kayıtları yeniden göndermeden önce Resend günlüklerini kontrol edin.

Yerel testler Node 24 kullanır.

```sh
node scripts/b2b-research-smoke.cjs
node scripts/b2b-capacity-smoke.cjs
node scripts/b2b-flow-smoke.cjs
node scripts/b2b-mail-admin-smoke.cjs
```

## Yönetim paneli

Önce güncel SQL dosyasını uygulayın. Eski sürüm uygulandıysa aynı dosyayı tekrar çalıştırarak queue_b2b_campaign işlevini kurabilirsiniz. Mevcut izin ve kuyruk kayıtları korunur.

1. Firma detayındaki **E-posta pazarlama izni** bölümüne adres, izin zamanı ve kanıt referansını girin. İzin iptali aynı bölümden yapılır. İptal edilmiş adresin üzerine yeni izin yazılamaz.
2. B2B ayarlarında **İzinli e-posta gönderimi** altında gönderim ayarını ve anahtarların tanımlı olduğunu kontrol edin. Bu göstergeler sağlayıcı erişimini doğrulamaz.
3. **Kampanya oluştur** bölümünde pazarı seçip belgeli izinli adresleri satır başına bir tane girin. Konu ve metni inceleyip onaylayın. Aynı kampanyanın sonraki gruplarında aynı kampanya kimliğini kullanın. Yalnızca seçilen ülkeyle eşleşen, iletişime açık ve geçerli izni bulunan adresler kuyruğa eklenir.
4. Gönderim kapalıyken de onaylı kayıtlar kuyrukta bekler. Ayar açıldığında bu kayıtlar yerel saat aralığında işlenir.

### CRM listesini kampanyaya aktarma

Kampanya oluştur bölümünde pazarı ve isteğe bağlı olarak araştırma gününü seçin. **CRM’den izinli alıcıları getir** seçeneği en fazla 500 adresi incelemeniz için getirir. Boş tarih seçilen pazardaki tüm günleri kapsar. Tarih, firmanın CRM’e ilk aktarıldığı araştırma günüdür. Tekrar bulunan firmaların tarihi değişmez. Pazar veya gün değişirse liste temizlenir.

Listeyi getirmek kampanyayı başlatmaz. Alıcıları, konu ve metni inceleyip onayladığınızda mevcut kuyruk kuralları uygulanır. Aynı kampanya için aynı kimliği koruyun. Önizleme gönderim kotasını ve önceki gönderimleri düşmez. Çıkış yapan veya engellenen adresler kuyrukta tekrar kontrol edilir.

### Yerel 09.00 başlangıcı ve paket teklifi

Supabase üzerinde güncel docs/sql/b2b-capacity.sql dosyasını yeniden uygulayın. Önceden bekleyen kayıtlar da yeni saat kuralına tabidir. Her pazar için seçilen şehirde 09.00'a kadar onaylanan kampanyalar o gün 09.00'dan itibaren, daha geç onaylananlar ertesi yerel gün 09.00'dan itibaren işlenebilir. Beş dakikalık gruplar, kota ve 17.00 kapanışı geçerlidir. Günlük araştırma ayrı olarak İstanbul saatiyle 09.00'da yürür.

Kampanyada pazarı seçtikten sonra Crelavo Business düğmesiyle düzenlenebilir metni doldurun. Pazar değişirse taslağı yeniden oluşturun. Türkiye için Türkçe, Almanya için Almanca, BAE ve Katar için Arapça, diğer pazarlar için İngilizce kullanılır. Müşteri paket adı ve ürün bağlantısıyla yanıt verir. Gelen kutusunda fiyat, kapsam ve teslim tarihini müşteriyle teyit edin. Yanıt otomatik sipariş veya tahsilat oluşturmaz.

### Crelavo Business abonelikleri

Starter, Growth ve Premium için aylık ve yıllık ayrı Whop planları gerekir. Yıllık toplamlar sırasıyla 950,40 USD, 1.910,40 USD ve 3.350,40 USD'dir. Her ay aynı üretim hakları sağlanır. Agency & Enterprise teklif usulüdür.

Her planın tutarını, yenileme aralığını, para birimini ve ödeme sonrası müşteri kaydını doğruladıktan sonra sunucuda WHOP_BUSINESS_{STARTER|GROWTH|PREMIUM}_{MONTHLY|ANNUAL}_PLAN_ID biçimindeki altı değişkeni ayarlayıp yeniden derleyin. Örnek değişken adı WHOP_BUSINESS_GROWTH_ANNUAL_PLAN_ID. Tanımlı olmayan seçenekler e-posta başvurusu açar. Kredi aboneliği kimliklerini kullanmayın. Ödeme sağlayıcısında doğrulanmış aktif abonelikleri kontrol edin. Marka dosyası toplama, aylık üretim, revizyon ve teslimat takibi ekip tarafından yapılır. Otomatik üretim veya kredi tahsisi yapılmaz.
