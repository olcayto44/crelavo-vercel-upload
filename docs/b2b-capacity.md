# B2B araştırması ve izinli e-posta

Mevcut Supabase projesinde `docs/sql/b2b-capacity.sql` dosyasını SQL Editor üzerinden uygulayın. Mevcut araştırma ve CRM tabloları gereklidir. Araştırma otomasyonu mevcut açma/kapama ayarını korur. Türkiye saatiyle 09.00'da bir ücretli sorgu yapar. 1.000 ham kayıt benzersiz firma garantisi vermez. Eski veritabanı sınırı devam ediyorsa sorgu 250 kayıtla çalışır.

Yalnızca belgeli pazarlama izinlerini `b2b_email_consent` tablosuna küçük harfli e-posta, CRM anahtarı, izin zamanı ve kanıt referansı ile aktarın. İptal edilen izinleri otomatik olarak yeniden açmayın. İzin kaldırıldığında `revoked_at` alanını güncelleyin. CRM araştırma kayıtları ve iç teklif taslakları izin veya gönderim içeriği değildir.

Her onaylı kampanya için `b2b_email_queue` tablosuna campaign, email, subject, body alanlarını girin. İçerik onayından sonra approved_at değerini ayarlayın. Aynı kampanya aynı adrese bir kez eklenebilir. Adresin ülkesi bağlı CRM firmasının araştırma pazarından gelir. ABD için New York, Kanada için Toronto saati kullanılır.

Resend üzerinde business@crelavo.com göndericisini, Vercel Production üzerinde RESEND_API_KEY ve en az 24 karakterli CRON_SECRET ayarlarını doğrulayın. Abonelikten çıkış adresi çalıştıktan sonra B2B_EMAIL_ENABLED=true ile dağıtın. Kapatmak için değeri false yapıp yeniden dağıtın.

Cron her beş dakikada en fazla 10 kayıt ayırır. Yerel 09.00 dahil, 17.00 hariçtir. Tüm pazarlarda İstanbul takvim gününde toplam 500 rezervasyon yapılabilir. Hatalı, engellenen ve sonucu belirsiz denemeler kotaya dahildir. accepted sağlayıcının kabulüdür. failed ve reserved kayıtları yeniden göndermeden önce Resend günlüklerini kontrol edin.

Yerel testler Node 24 kullanır.

```sh
node scripts/b2b-research-smoke.cjs
node scripts/b2b-capacity-smoke.cjs
node scripts/b2b-flow-smoke.cjs
```
