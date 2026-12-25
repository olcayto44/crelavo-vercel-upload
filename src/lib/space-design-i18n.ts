export const spaceLanguages=["en","tr","de","fr","es","ar","zh"] as const;
export type SpaceLanguage=typeof spaceLanguages[number];
export const spaceLanguageNames:Record<SpaceLanguage,string>={en:"English",tr:"Türkçe",de:"Deutsch",fr:"Français",es:"Español",ar:"العربية",zh:"中文"};
const rows:Record<string,string[]>={
  "AI Space Design Studio": [
    "KI-Raumdesign-Studio",
    "Studio de design d’espace IA",
    "Estudio de diseño de espacios con IA",
    "استوديو تصميم المساحات بالذكاء الاصطناعي",
    "AI 空间设计工作室"
  ],
  "Space type": [
    "Raumtyp",
    "Type d’espace",
    "Tipo de espacio",
    "نوع المساحة",
    "空间类型"
  ],
  "Area": [
    "Bereich",
    "Zone",
    "Zona",
    "المنطقة",
    "区域"
  ],
  "Decoration style": [
    "Einrichtungsstil",
    "Style de décoration",
    "Estilo de decoración",
    "نمط الديكور",
    "装修风格"
  ],
  "Furnishing level": [
    "Ausstattungsniveau",
    "Niveau d’aménagement",
    "Nivel de mobiliario",
    "مستوى التأثيث",
    "家具档次"
  ],
  "Economy": [
    "Economy",
    "Économique",
    "Económico",
    "اقتصادي",
    "经济型"
  ],
  "Mid-range": [
    "Mittelklasse",
    "Milieu de gamme",
    "Gama media",
    "متوسط",
    "中档"
  ],
  "Luxury": [
    "Luxus",
    "Luxe",
    "Lujo",
    "فاخر",
    "豪华"
  ],
  "Ultra luxury": [
    "Ultraluxus",
    "Ultra luxe",
    "Ultra lujo",
    "فائق الفخامة",
    "超豪华"
  ],
  "Keep existing furniture": [
    "Vorhandene Möbel behalten",
    "Conserver les meubles existants",
    "Conservar los muebles existentes",
    "الاحتفاظ بالأثاث الحالي",
    "保留现有家具"
  ],
  "Replace movable items": [
    "Bewegliche Gegenstände ersetzen",
    "Remplacer les objets mobiles",
    "Sustituir objetos móviles",
    "استبدال العناصر المتحركة",
    "更换可移动物品"
  ],
  "Brand colors (up to five HEX colors)": [
    "Markenfarben (bis zu fünf HEX-Farben)",
    "Couleurs de marque (cinq codes HEX maximum)",
    "Colores de marca (hasta cinco códigos HEX)",
    "ألوان العلامة التجارية (حتى خمسة رموز HEX)",
    "品牌颜色（最多五种 HEX 颜色）"
  ],
  "Furniture reference photos (up to three)": [
    "Möbelreferenzfotos (bis zu drei)",
    "Photos de référence (trois maximum)",
    "Fotos de referencia (hasta tres)",
    "صور مرجعية للأثاث (حتى ثلاث)",
    "家具参考照片（最多三张）"
  ],
  "Remove reference": [
    "Referenz entfernen",
    "Supprimer la référence",
    "Eliminar referencia",
    "إزالة المرجع",
    "移除参考图"
  ],
  "Compare all four levels": [
    "Alle vier Stufen vergleichen",
    "Comparer les quatre niveaux",
    "Comparar los cuatro niveles",
    "مقارنة المستويات الأربعة",
    "比较四个档次"
  ],
  "Loading…": [
    "Wird geladen…",
    "Chargement…",
    "Cargando…",
    "جارٍ التحميل…",
    "加载中…"
  ],
  "Not generated yet": [
    "Noch nicht erstellt",
    "Pas encore généré",
    "Aún no generado",
    "لم يتم الإنشاء بعد",
    "尚未生成"
  ]
};
export function spaceTranslate(lang:SpaceLanguage,en:string,tr:string){if(lang==="tr")return tr;if(lang==="en")return en;return rows[en]?.[spaceLanguages.indexOf(lang)-2]||en;}
export function parseSpaceLanguage(value:string|null):SpaceLanguage{return spaceLanguages.find(v=>v===value)||"en";}
