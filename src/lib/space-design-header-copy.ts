import type {SpaceLanguage} from "./space-design-i18n";
const keys=["create","tools","pricing","assistant","dashboard","space","signIn","account","signOut","menu","openMenu","closeMenu","close","spaceCredits"] as const;
type HeaderKey=typeof keys[number];
const copy:Record<SpaceLanguage,readonly string[]>={
 en:["Create","Tools","Pricing","Assistant","Dashboard","AI Space Design","Sign in","Account","Sign out","Menu","Open menu","Close menu","Close","Space Design credits"],
 tr:["Oluştur","Araçlar","Fiyatlar","Asistan","Panel","AI Mekân Tasarımı","Giriş yap","Hesap","Çıkış yap","Menü","Menüyü aç","Menüyü kapat","Kapat","Mekân Tasarımı kredileri"],
 de:["Erstellen","Werkzeuge","Preise","Assistent","Dashboard","KI-Raumgestaltung","Anmelden","Konto","Abmelden","Menü","Menü öffnen","Menü schließen","Schließen","Raumgestaltung-Credits"],
 fr:["Créer","Outils","Tarifs","Assistant","Tableau de bord","Aménagement IA","Connexion","Compte","Déconnexion","Menu","Ouvrir le menu","Fermer le menu","Fermer","Crédits d’aménagement"],
 es:["Crear","Herramientas","Precios","Asistente","Panel","Diseño de espacios IA","Iniciar sesión","Cuenta","Cerrar sesión","Menú","Abrir menú","Cerrar menú","Cerrar","Créditos de diseño de espacios"],
 ar:["إنشاء","الأدوات","الأسعار","المساعد","لوحة التحكم","تصميم المساحات بالذكاء الاصطناعي","تسجيل الدخول","الحساب","تسجيل الخروج","القائمة","فتح القائمة","إغلاق القائمة","إغلاق","رصيد تصميم المساحات"],
 zh:["创作","工具","价格","助手","控制台","AI 空间设计","登录","账户","退出登录","菜单","打开菜单","关闭菜单","关闭","空间设计积分"]
};
export function spaceHeaderText(lang:SpaceLanguage,key:HeaderKey){return copy[lang][keys.indexOf(key)]||copy.en[keys.indexOf(key)];}
