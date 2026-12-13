"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {SiteBrandLogo} from "@/components/SiteBrandLogo";
import {isStudioConversationPath} from "@/lib/studio-public-path";
import {translateWorkspaceText} from "@/lib/assistant-work/workspace-i18n";

export const dashboardLanguages=["en","tr","de","fr","zh","es","ar"] as const;
type Locale=typeof dashboardLanguages[number];
const titles:Record<Locale,string>={en:"English",tr:"Türkçe",de:"Deutsch",fr:"Français",zh:"简体中文",es:"Español",ar:"العربية"};
const key="clipora_language";
const valid=(value:string|null):value is Locale=>dashboardLanguages.includes(value as Locale);
function preferred():Locale{
 try{const url=new URL(window.location.href),explicit=url.searchParams.get("uiLang"),saved=localStorage.getItem(key);return valid(explicit)?explicit:valid(saved)?saved:"en"}catch{return "en"}
}
const rows:Record<string,string[]> = {
 "Dashboard":["Panel","Übersicht","Tableau de bord","控制台","Panel","لوحة التحكم"],
 "Overview":["Genel bakış","Übersicht","Vue d’ensemble","概览","Resumen","نظرة عامة"],
 "Studio":["Stüdyo","Studio","Studio","工作室","Estudio","الاستوديو"],
 "Media Library":["Medya Kütüphanesi","Medienbibliothek","Médiathèque","媒体库","Biblioteca multimedia","مكتبة الوسائط"],
 "Character Library":["Karakter Kütüphanesi","Charakterbibliothek","Bibliothèque de personnages","角色库","Biblioteca de personajes","مكتبة الشخصيات"],
 "Credits":["Krediler","Guthaben","Crédits","点数","Créditos","الأرصدة"],
 "Billing":["Faturalandırma","Abrechnung","Facturation","账单","Facturación","الفوترة"],
 "Productions":["Üretimler","Produktionen","Productions","制作项目","Producciones","الإنتاجات"],
 "Growth Intelligence":["Büyüme Analizi","Wachstumsanalyse","Analyse de croissance","增长分析","Análisis de crecimiento","تحليل النمو"],
 "Partners":["İş ortakları","Partner","Partenaires","合作伙伴","Socios","الشركاء"],
 "Pricing":["Fiyatlandırma","Preise","Tarifs","价格","Precios","الأسعار"],
 "Assistant":["Asistan","Assistent","Assistant","助手","Asistente","المساعد"],
 "Settings":["Ayarlar","Einstellungen","Paramètres","设置","Ajustes","الإعدادات"],
 "Language":["Dil","Sprache","Langue","语言","Idioma","اللغة"],
 "Save a reference":["Referans kaydet","Referenz speichern","Enregistrer une référence","保存参考素材","Guardar referencia","حفظ مرجع"],
 "Reference type":["Referans türü","Referenztyp","Type de référence","参考类型","Tipo de referencia","نوع المرجع"],
 "Reference name":["Referans adı","Referenzname","Nom de référence","参考名称","Nombre de referencia","اسم المرجع"],
 "Preview":["Önizleme","Vorschau","Aperçu","预览","Vista previa","معاينة"],
 "Delete":["Sil","Löschen","Supprimer","删除","Eliminar","حذف"],
 "All":["Tümü","Alle","Tout","全部","Todo","الكل"],
 "Description":["Açıklama","Beschreibung","Description","描述","Descripción","الوصف"],
 "Checkout":["Ödemeye geç","Zur Kasse","Commander","结账","Pagar","الدفع"]
};
const tr:Record<string,string>={
 "Production, credits, billing and partners in one place. Sign in to load your balance. Checkout stays on Whop.":"Üretim, krediler, faturalandırma ve iş ortakları tek yerde. Bakiyenizi görmek için giriş yapın. Ödeme Whop üzerinden yapılır.",
 "Start a video, site, campaign or file production.":"Video, web sitesi, kampanya veya dosya üretimine başlayın.",
 "Open assistant":"Asistanı aç","Credit plans and one-time packs.":"Kredi abonelikleri ve tek seferlik paketler.","View credits":"Kredileri görüntüle",
 "Preview, renewal and cancellation through the active customer portal.":"Önizleme, yenileme ve iptal işlemleri müşteri portalından yönetilir.",
 "Open billing":"Faturalandırmayı aç","Previews, files and delivery status.":"Önizlemeler, dosyalar ve teslimat durumu.","Open productions":"Üretimleri aç",
 "Monthly competitor reports. Not a credit top-up.":"Aylık rakip raporları. Kredi yükleme değildir.","View plans":"Paketleri görüntüle",
 "Apply and share Crelavo. No sample ledger.":"Başvurun ve Crelavo'yu paylaşın. Örnek hesap hareketleri gösterilmez.","Open partners":"İş ortaklarını aç",
 "Live Sales":"Canlı Satış","Service hours, not production credits.":"Hizmet saatleri; üretim kredisi değildir.","Live plans":"Canlı satış paketleri","Drone":"Drone",
 "One-time location and satellite packs.":"Tek seferlik konum ve uydu paketleri.","Drone packs":"Drone paketleri",
 "Subscriptions and packs check out on Whop. Cancel in the customer portal before the 24-hour preview ends if you do not want the plan to start.":"Abonelik ve paket ödemeleri Whop üzerinden yapılır. Paketin başlamasını istemiyorsanız 24 saatlik önizleme bitmeden müşteri portalından iptal edin.",
 "Cancel in Whop":"Whop üzerinden iptal edin","Preview and renewal are managed in your Whop billing hub.":"Önizleme ve yenileme Whop faturalandırma merkezinden yönetilir.",
 "Open Whop hub":"Whop merkezini aç","Credit balance":"Kredi bakiyesi","Plans and one-time packs live on Credits.":"Abonelikler ve tek seferlik paketler Krediler sayfasındadır.","Plans":"Paketler","/mo":"/ay","/mo after 24h":"/ay (24 saat sonra)","Need help?":"Yardıma mı ihtiyacınız var?","Contact":"İletişim",
 "Public sources only":"Yalnızca herkese açık kaynaklar","Monthly competitor reports from public pages, ad libraries and reviews. Not a credit top-up. No private dashboards, logins or paywall bypass. Checkout stays on the public plans page.":"Herkese açık sayfalar, reklam kütüphaneleri ve yorumlardan aylık rakip raporları. Kredi yüklemesi değildir. Özel panellere, girişlere veya ödeme duvarlarına erişilmez. Ödeme paketler sayfasında yapılır.",
 "Starter $179/mo · Growth $499/mo · Enterprise $1,999/mo. Reports after entitlement.":"Starter 179 $/ay · Growth 499 $/ay · Enterprise 1.999 $/ay. Raporlar erişim hakkı tanımlandıktan sonra sunulur.",
 "Open GI plans":"Büyüme analizi paketlerini aç","Studio home":"Stüdyo ana sayfası","Credits, billing and productions stay on the main dashboard.":"Krediler, faturalandırma ve üretimler ana panelde yer alır.","Back to dashboard":"Panele dön",
 "Growth":"Büyüme","Share":"Paylaş","Export":"Dışa aktar","Shorts":"Kısa videolar","Ads":"Reklamlar","Premium":"Premium","GI":"Büyüme analizi",
 "Studio & editing tools":"Stüdyo ve düzenleme araçları","Plan a production or work directly with your own media.":"Üretim planlayın veya kendi medyanızla doğrudan çalışın.",
 "Browse trained fictional characters, reference poses and their actual readiness.":"Eğitilmiş kurgusal karakterleri, referans pozlarını ve gerçek hazırlık durumlarını inceleyin.","Open workspace":"Çalışma alanını aç",
 "Crelavo Exclusive Character Library":"Crelavo Exclusive Karakter Kütüphanesi","Browse trained fictional characters and their screened reference poses. Select a model in Studio without starting a paid production.":"Eğitilmiş kurgusal karakterleri ve incelenmiş referans pozlarını görüntüleyin. Ücretli üretim başlatmadan Stüdyo'da bir model seçin.",
 "Open Character Library / Karakter Kütüphanesi":"Karakter Kütüphanesini aç","← Back to Studio V2":"← Studio V2’ye dön","Elements & Reference Library":"Medya ve Referans Kütüphanesi",
 "Create a reusable collection of characters, objects, locations, outfits, visual styles, and authorized voice references.":"Karakter, nesne, mekân, kıyafet, görsel stil ve izinli ses referanslarından tekrar kullanılabilir bir koleksiyon oluşturun.",
 "Character / Twin":"Karakter / Dijital ikiz","Product / Object":"Ürün / Nesne","Location / Environment":"Mekân / Ortam","Outfit / Wardrobe":"Kıyafet / Gardırop","Voice / Audio":"Ses / Ses dosyası","Visual Style":"Görsel Stil","Reference":"Referans",
 "Description and consistency notes":"Açıklama ve tutarlılık notları","e.g. Main Character":"Örn. Ana karakter","Face, freckles, outfit, scene, material, lighting…":"Yüz, çiller, kıyafet, sahne, malzeme, ışık…","Media file (max 25 MB)":"Medya dosyası (en fazla 25 MB)",
 "I have permission to use this person's image or voice.":"Bu kişinin görüntüsünü veya sesini kullanma iznim var.","Save local reference":"Yerel referansı kaydet","View category":"Kategori görüntüle","No references saved for this category.":"Bu kategoride kayıtlı referans yok.",
 "Saved reference preview":"Kayıtlı referans önizlemesi","Loading reference…":"Referans yükleniyor…","No description":"Açıklama yok","Use notes in Studio brief":"Notları Studio özetinde kullan","Delete reference":"Referansı sil",
 "Cloud sync & private references (sign-in required)":"Bulut eşitleme ve özel referanslar (giriş gerekli)","Cloud synchronization is not enabled in this release. Local references remain in this browser.":"Bu sürümde bulut eşitleme etkin değil. Yerel referanslar bu tarayıcıda kalır.",
 "These are real media files stored in IndexedDB on this device, separated by signed-in account. They are not synchronized across devices or connected to AI identity training, motion transfer, or render pipelines yet.":"Bunlar bu cihazda IndexedDB içinde hesap bazında ayrı tutulan gerçek medya dosyalarıdır. Henüz cihazlar arasında eşitlenmez veya AI kimlik eğitimi, hareket aktarımı ya da render süreçlerine bağlanmaz.",
 "Checking your Crelavo account…":"Crelavo hesabınız kontrol ediliyor…","Sign in to access your personal reference library.":"Kişisel referans kütüphanenize erişmek için giriş yapın.","References are saved only in this browser, not the cloud.":"Referanslar bulutta değil, yalnızca bu tarayıcıda saklanır.",
 "The local library is unavailable in this browser.":"Yerel kütüphane bu tarayıcıda kullanılamıyor.","Could not open the selected reference.":"Seçilen referans açılamadı.",
 "Library limit is 80 reference files per account in this browser.":"Bu tarayıcıda hesap başına en fazla 80 referans dosyası saklanabilir.","Reference file must be 25 MB or less.":"Referans dosyası en fazla 25 MB olmalıdır.","Only image, audio and video reference files are accepted.":"Yalnızca görsel, ses ve video referans dosyaları kabul edilir.",
 "Confirm you own or have permission to use this face or voice reference.":"Bu yüz veya ses referansının sahibi olduğunuzu ya da kullanım izniniz olduğunu onaylayın.",
 "Could not store this file. Check browser storage permissions and free space.":"Dosya kaydedilemedi. Tarayıcı depolama izinlerini ve boş alanı kontrol edin.",
 "Reference notes inserted into the Studio prompt. The original file remains on this device and is not uploaded to AI.":"Referans notları Studio komutuna eklendi. Orijinal dosya bu cihazda kalır ve AI sistemine yüklenmez.",
 "Delete this local reference? This cannot be undone.":"Bu yerel referans silinsin mi? İşlem geri alınamaz.","Local reference deleted.":"Yerel referans silindi.","Could not delete the reference.":"Referans silinemedi.",
 "Cloud Reference Library":"Bulut Referans Kütüphanesi","Private Supabase storage for signed-in users. Separate from local device references.":"Giriş yapan kullanıcılar için özel Supabase depolaması. Yerel cihaz referanslarından ayrıdır.",
 "Reference kind":"Referans türü","I have the rights or permission to use this media, including any face or voice.":"Yüz veya ses dahil bu medyayı kullanma hakkım ya da iznim var.","Upload to private cloud":"Özel buluta yükle","Use notes in Studio":"Notları Studio’da kullan","Preview not supported for this file type.":"Bu dosya türü için önizleme desteklenmiyor.","No cloud references saved yet.":"Henüz kayıtlı bulut referansı yok.",
 "character":"Karakter","product":"Ürün","location":"Mekân","wardrobe":"Kıyafet","voice":"Ses","style":"Stil","reference":"Referans",
 "Checking cloud access…":"Bulut erişimi kontrol ediliyor…","Uploading private reference…":"Özel referans yükleniyor…","Reference stored privately in Supabase. It is not automatically attached to an AI model.":"Referans Supabase'de özel olarak saklandı. Otomatik olarak AI modeline eklenmez.","Private preview link expires after 60 seconds.":"Özel önizleme bağlantısı 60 saniye sonra sona erer.","Permanently remove this cloud reference?":"Bu bulut referansı kalıcı olarak silinsin mi?","Cloud reference removed.":"Bulut referansı silindi."
};
export function dashboardText(value:string,lang:Locale){
 const index=dashboardLanguages.indexOf(lang)-1;
 if(lang==="en")return value;
 return rows[value]?.[index]||(lang==="tr"?tr[value]:undefined)||translateWorkspaceText(value,lang);
}
export function useDashboardLanguage(){
 const pathname=usePathname();
 const [language,setLanguage]=useState<Locale>("en");
 useEffect(()=>{const sync=()=>setLanguage(preferred());sync();window.addEventListener("clipora-language-change",sync);window.addEventListener("storage",sync);window.addEventListener("popstate",sync);return()=>{window.removeEventListener("clipora-language-change",sync);window.removeEventListener("storage",sync);window.removeEventListener("popstate",sync)}},[pathname]);
 function choose(next:Locale){try{const url=new URL(window.location.href);url.searchParams.set("uiLang",next);window.history.replaceState(window.history.state,"",url);localStorage.setItem(key,next);window.dispatchEvent(new CustomEvent("clipora-language-change",{detail:next}));}catch{}setLanguage(next);}
 return {language,choose,t:(value:string)=>dashboardText(value,language)};
}
export function DashboardText({value}:{value:string}){const {t}=useDashboardLanguage();return <>{t(value)}</>}
export function DashboardNavigation(){
 const pathname=usePathname()||"";
 const {language,choose,t}=useDashboardLanguage();
 const [embedded,setEmbedded]=useState(true);
 useEffect(()=>setEmbedded(window.parent!==window),[]);
 if(embedded||isStudioConversationPath(pathname)||["/dashboard/character-library","/dashboard/studio-video-editor","/dashboard/studio-image-editor","/dashboard/assistant-workspace"].includes(pathname))return null;
 const links=[["Dashboard","/dashboard"],["Studio","/dashboard/studio"],["Media Library","/dashboard/studio-elements"],["Character Library","/dashboard/character-library"],["Credits","/dashboard/credits"],["Billing","/dashboard/billing"],["Productions","/dashboard/productions"],["Growth Intelligence","/dashboard/growth-intelligence"],["Partners","/dashboard/partners"],["Pricing","/pricing"],["Settings","/dashboard/settings"]];
 return <nav className="crelavo-dashboard-nav" aria-label={t("Dashboard")}><Link href="/" aria-label="Crelavo"><SiteBrandLogo compact/></Link><div className="crelavo-dashboard-nav-links">{links.map(([label,href])=><Link key={href} href={href==='/pricing'&&language==='tr'?'/tr/pricing':href} aria-current={pathname===href?"page":undefined}>{t(label)}</Link>)}</div><label>{t("Language")} <select aria-label={t("Language")} value={language} onChange={e=>choose(e.target.value as Locale)}>{dashboardLanguages.map(l=><option key={l} value={l}>{l.toUpperCase()} · {titles[l]}</option>)}</select></label></nav>
}
