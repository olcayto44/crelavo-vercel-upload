import type { SupportedLanguage } from "./i18n";

type Copy = {
  title:string; intro:string; labels:[string,string,string,string,string,string,string];
  month:string; year:string; discount:string; recommended:string; custom:string;
  agency:string; compare:string; contact:string; buy:string; request:string; seconds:string;
};

export const packageCopy: Record<SupportedLanguage, Copy> = {
 tr:{
  title:"Üretim paketleri", intro:"Paketinizi seçip marka bilgilerinizi, logonuzu ve ürün görsellerinizi paylaşın. Her ay reklamlarınızı üretir, kalite kontrolünü ve revizyonları yapar, kullanıma hazır teslim ederiz.",
  labels:["Profesyonel reklam ve ürün görselleri","Reklam videoları","Video başına süre","Toplam içerik","Marka sayısı","Özel AI karakter","Revizyon hakkı"],
  month:"Ay",year:"Yıl",discount:"Starter / Growth · Yıllık ödemede %20 indirim | Premium · USD 2,500",recommended:"Önerilen paket",custom:"Özel fiyatlandırma",
  agency:"Ajanslar ve büyük şirketler için yüksek hacimli içerik üretimi, ihtiyaca özel üretim ve teslimat planı.",
  compare:"Paketlerin karşılaştırması",contact:"E-postayla teklif al",buy:"Satın al",request:"Paket hakkında bilgi almak istiyorum. Marka ve ürün bağlantım",seconds:"sn"
 },
 en:{
  title:"Production packages",intro:"Choose a plan and send your brand details, logo and product images. Each month we produce your ads, check quality, make revisions and deliver ready-to-use content.",
  labels:["Professional ad and product images","Ad videos","Length per video","Total assets","Brands","Custom AI characters","Revisions"],
  month:"Month",year:"Year",discount:"Starter / Growth · Save 20% with annual billing | Premium · USD 2,500",recommended:"Recommended",custom:"Custom pricing",
  agency:"High-volume production for agencies and large companies with a tailored production and delivery schedule.",
  compare:"Compare packages",contact:"Request a quote by email",buy:"Subscribe",request:"Please send me details. My brand and product link",seconds:"sec"
 },
 de:{
  title:"Produktionspakete",intro:"Wählen Sie ein Paket und senden Sie uns Markeninformationen, Logo und Produktbilder. Jeden Monat erstellen, prüfen und überarbeiten wir Ihre Werbung und liefern einsatzbereite Inhalte.",
  labels:["Professionelle Werbe- und Produktbilder","Werbevideos","Dauer je Video","Inhalte insgesamt","Marken","Individuelle KI-Figuren","Korrekturrunden"],
  month:"Monat",year:"Jahr",discount:"Starter / Growth · 20 % Rabatt bei jährlicher Zahlung | Premium · USD 2,500",recommended:"Empfohlen",custom:"Individuelles Angebot",
  agency:"Hohe Produktionsvolumen für Agenturen und Großunternehmen mit individuellem Produktions- und Lieferplan.",
  compare:"Pakete vergleichen",contact:"Angebot per E-Mail",buy:"Abonnieren",request:"Bitte senden Sie mir Informationen. Marke und Produktlink",seconds:"Sek."
 },
 fr:{
  title:"Forfaits de production",intro:"Choisissez un forfait et envoyez votre identité de marque, votre logo et vos photos produit. Chaque mois, nous créons, vérifions et révisons vos publicités avant de livrer les contenus prêts à publier.",
  labels:["Visuels publicitaires et photos produit professionnels","Vidéos publicitaires","Durée par vidéo","Total des contenus","Marques","Personnages IA sur mesure","Révisions"],
  month:"Mois",year:"An",discount:"Starter / Growth · 20 % de remise sur le paiement annuel | Premium · USD 2,500",recommended:"Recommandé",custom:"Sur devis",
  agency:"Production à grande échelle pour agences et grandes entreprises avec calendrier de production et de livraison personnalisé.",
  compare:"Comparer les forfaits",contact:"Devis par e-mail",buy:"S’abonner",request:"Je souhaite en savoir plus. Marque et lien produit",seconds:"s"
 },
 zh:{
  title:"内容制作套餐",intro:"选择套餐后，请提供品牌资料、标志和产品图片。我们每月制作广告，完成质检和修改后交付可直接使用的内容。",
  labels:["专业广告及产品图片","广告视频","每条视频时长","内容总数","品牌数量","定制 AI 角色","修改次数"],
  month:"月",year:"年",discount:"Starter / Growth · 年付享八折 | Premium · USD 2,500",recommended:"推荐套餐",custom:"定制报价",
  agency:"为代理机构及大型企业提供大批量内容制作服务，按需定制制作和交付计划。",
  compare:"套餐对比",contact:"通过邮件获取报价",buy:"订阅",request:"我想了解套餐详情。品牌及产品链接",seconds:"秒"
 },
 ar:{
  title:"باقات الإنتاج",intro:"اختر الباقة وأرسل معلومات العلامة وشعارها وصور المنتجات. كل شهر ننتج إعلاناتك ونراجع الجودة ونجري التعديلات ونسلمك المحتوى جاهزاً للاستخدام.",
  labels:["صور احترافية للإعلانات والمنتجات","فيديوهات إعلانية","مدة كل فيديو","إجمالي المحتوى","العلامات التجارية","شخصيات ذكاء اصطناعي مخصصة","جولات التعديل"],
  month:"شهر",year:"سنة",discount:"Starter / Growth · خصم ٢٠٪ عند الدفع السنوي | Premium · USD 2,500",recommended:"موصى بها",custom:"تسعير مخصص",
  agency:"إنتاج محتوى بكميات كبيرة للوكالات والشركات الكبرى مع خطة إنتاج وتسليم حسب الطلب.",
  compare:"مقارنة الباقات",contact:"اطلب عرض سعر بالبريد",buy:"اشترك",request:"أرغب في معرفة تفاصيل الباقة. العلامة ورابط المنتج",seconds:"ث"
 },
 es:{
  title:"Paquetes de producción",intro:"Elige un paquete y envíanos los datos de tu marca, el logotipo y las imágenes de producto. Cada mes producimos tus anuncios, revisamos la calidad, hacemos ajustes y entregamos el contenido listo para usar.",
  labels:["Imágenes profesionales de publicidad y producto","Vídeos publicitarios","Duración por vídeo","Total de contenidos","Marcas","Personajes de IA personalizados","Revisiones"],
  month:"Mes",year:"Año",discount:"Starter / Growth · 20 % de descuento con el pago anual | Premium · USD 2,500",recommended:"Recomendado",custom:"Precio a medida",
  agency:"Producción de gran volumen para agencias y grandes empresas con un plan de producción y entrega personalizado.",
  compare:"Comparar paquetes",contact:"Pedir presupuesto por correo",buy:"Suscribirse",request:"Quiero más información. Marca y enlace del producto",seconds:"s"
 }
};
