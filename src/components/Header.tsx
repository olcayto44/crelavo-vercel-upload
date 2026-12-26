import {expansionLocales,expansionPath} from "@/lib/category-expansion-copy";
import {businessPath} from "@/lib/business-locales";
import {stagingPath} from "@/lib/staging-public";
import {isSupportedLanguage} from "@/lib/i18n";
import Link from "next/link";
import { SiteBrandLogo } from "@/components/SiteBrandLogo";
import { HeaderCreditPill } from "@/components/HeaderCreditPill";
import { LocalizedNavLink } from "@/components/LocalizedNavLink";
import { AuthHeaderControls } from "@/components/auth/AuthHeaderControls";
import { SpaceLandingLanguage } from "@/components/SpaceLandingLanguage";
import {spaceHeaderText} from "@/lib/space-design-header-copy";
import { LanguagePageLinks } from "@/components/LanguagePageLinks";
import { footerGroups } from "@/lib/site-content";
import { defaultPublicNavLinks, type PublicNavLink } from "@/lib/site-content-config";

type HeaderProps = {
  navLinks?: PublicNavLink[];
  languageOverride?: string;
  hideLanguageLinks?: boolean;
  spaceDesignMode?: boolean;
  businessMode?: boolean;
};

const canonicalNavLabels: Record<string, string> = {
  ev: "Home",
  home: "Home",
  kategoriler: "Categories",
  categories: "Categories",
  aletler: "Tools",
  tools: "Tools",
  krediler: "Credits",
  credits: "Credits",
  asistan: "Assistant",
  assistant: "Assistant",
  baslangic: "Start",
  başlangıç: "Start",
  start: "Start",
  produksiyonlar: "Productions",
  prodüksiyonlar: "Productions",
  productions: "Productions",
  "kontrol paneli": "Dashboard",
  dashboard: "Dashboard",
  "odeme / iptal": "Billing / Cancel",
  "ödeme / iptal": "Billing / Cancel",
  "abonelik / iptal": "Billing / Cancel",
  "billing / cancel": "Billing / Cancel",
  "temas etmek": "Contact",
  contact: "Contact",
  "blog / icerik": "Blog / Content",
  "blog / içerik": "Blog / Content",
  "blog / content": "Blog / Content"
};

function normalizeNavLabel(label: string) {
  const key = label.trim().toLocaleLowerCase("tr-TR");
  return canonicalNavLabels[key] ?? label;
}

const createGroups = [
  { title: "Build", links: [{ label: "Website Builder", href: "/ai-website-builder" }, { label: "SaaS & App Builder", href: "/ai-app-builder" }, { label: "E-commerce Builder", href: "/ai-ecommerce-builder" }] },
  { title: "Create Media", links: [{ label: "AI Video", href: "/ai-video-generator" }, { label: "Product Ad Video", href: "/ai-product-video-generator" }, { label: "Social Media Content", href: "/join" }] },
  { title: "Grow", links: [{ label: "Brand & Social", href: "/ai-social-media-ai" }, { label: "Etsy Sellers", href: "/etsy-sellers" }, { label: "Ad Performance", href: "/join" }, { label: "Growth Intelligence", href: "/growth-intelligence" }, { label: "Live Sales", href: "/live-sales-credits" }, { label: "Drone", href: "/drone-credits" }] }
];

const trLabels: Record<string,string> = {
  "Create":"Oluştur","Tools":"Araçlar","Pricing":"Fiyatlar","Assistant":"Asistan","Dashboard":"Panel",
  "Build":"Web ve uygulama","Create Media":"Medya üretimi","Grow":"Pazarlama ve büyüme","Website Builder":"Web sitesi oluşturucu","SaaS & App Builder":"SaaS ve uygulama oluşturucu","E-commerce Builder":"E-ticaret sitesi",
  "AI Video":"Yapay zekâ video","Product Ad Video":"Ürün reklam videosu","Social Media Content":"Sosyal medya içeriği","Brand & Social":"Marka ve sosyal medya","Ad Performance":"Reklam performansı","Growth Intelligence":"Büyüme analizi","Live Sales":"Canlı satış","Drone":"Drone","Etsy Sellers":"Etsy satıcıları",
  "Studio & editors":"Stüdyo ve editörler","Studio tools":"Stüdyo araçları","Video Editor":"Video editörü","Image Editor":"Görsel editörü","Media Library":"Medya kütüphanesi","All production categories":"Tüm üretim kategorileri","New Production":"Yeni üretim","My Productions":"Üretimlerim"
};
const trRoutes: Record<string,string> = {
  "/etsy-sellers":"/tr/etsy-saticilari","/pricing":"/tr/pricing","/ai-video-generator":"/tr/yapay-zeka-video-uretici"
};

export function Header({ navLinks = defaultPublicNavLinks, languageOverride, hideLanguageLinks = false, spaceDesignMode = false, businessMode = false }: HeaderProps) {
  const tr = languageOverride === "tr";
  const categoryMode=spaceDesignMode||businessMode;
  const extraLang=expansionLocales.find(l=>l===languageOverride);
  const spaceLang = categoryMode && languageOverride && isSupportedLanguage(languageOverride) ? languageOverride : undefined;
  const label = (value:string) => tr ? trLabels[value] || value : value;
  const route = (value:string) => tr ? trRoutes[value] || value : value;
  const activeNavLinks = navLinks
    .filter((item) => item.active)
    .sort((a, b) => a.order - b.order)
    .map((item) => {
      const label = normalizeNavLabel(item.label);
      if (label === "Assistant") return { ...item, label, href: "/dashboard/studio" };
      if (label === "Dashboard") return { ...item, label, href: "/dashboard" };
      if (label === "Credits") return { ...item, label: "Pricing", href: "/pricing" };
      if (label === "Live Sales Plans") return { ...item, label: "Live Sales Avatar", href: "/live-sales-credits" };
      if (label === "Drone Plans") return { ...item, label: "Drone Packages", href: "/drone-credits" };
      return { ...item, label };
    })
    .filter((item, index, items) => ["Tools", "Pricing", "Assistant", "Dashboard"].includes(item.label) && items.findIndex((candidate) => candidate.label === item.label) === index);
  return (
    <header className="container nav site-main-nav">
      <Link className="logo" href="/">
        <SiteBrandLogo />
      </Link>
      <nav className="nav-links primary-nav-links">
        <div className="tools-mega-wrap create-mega-wrap">
          {spaceLang ? <Link className="tools-mega-trigger" href="/categories">{spaceHeaderText(spaceLang,"create")}</Link> : tr ? <Link className="tools-mega-trigger" href="/categories">Oluştur</Link> : <LocalizedNavLink className="tools-mega-trigger" href="/categories" label="Create" languageOverride={languageOverride} />}
          <div className="tools-mega-menu create-mega-menu">
            {createGroups.map((group) => (
              <div className="tools-mega-group" key={group.title}>
                <strong>{label(group.title)}</strong>
                {group.links.map((link) => <Link href={route(link.href)} key={`${group.title}-${link.label}`}>{label(link.label)}</Link>)}
              </div>
            ))}
            <div className="tools-mega-group">
              <strong>{label("Studio & editors")}</strong>{tr&&<><Link href="/tr/yapay-zeka-gorsel-olusturucu">Yapay zekâ görsel</Link><Link href="/tr/online-video-duzenleme-araclari">Video düzenleme araçları</Link></>}
              <Link href="/studio">Crelavo Studio</Link>
              <Link href={route("/tools/video-editor")}>{label("Video Editor")}</Link>
              <Link href={route("/tools/image-editor")}>{label("Image Editor")}</Link>
              <Link href={route("/tools/media-library")}>{label("Media Library")}</Link>
              <Link href={route("/categories")}>{label("All production categories")}</Link>
              <Link href={route("/join")}>{label("New Production")}</Link>
              <Link href={route("/dashboard/productions")}>{label("My Productions")}</Link>
            </div>
          </div>
        </div>
        {activeNavLinks.map((item) => item.label === "Tools" ? (
          <div className="tools-mega-wrap" key={`${item.href}-${item.label}`}>
            {spaceLang ? <Link className="tools-mega-trigger" href="/tools">{spaceHeaderText(spaceLang,"tools")}</Link> : tr ? <Link className="tools-mega-trigger" href="/tools">Araçlar</Link> : <LocalizedNavLink className="tools-mega-trigger" href="/tools" label="Tools" languageOverride={languageOverride} />}
            <div className="tools-mega-menu">
              <div className="tools-mega-group"><strong>{label("Studio tools")}</strong><Link href="/studio">Crelavo Studio</Link><Link href={["tr","de","fr","zh"].includes(languageOverride||"")?"/"+languageOverride+"/models":"/models"}>{tr?"Yapay zekâ modelleri":"AI Models"}</Link><Link href={route("/tools/video-editor")}>{label("Video Editor")}</Link><Link href={route("/tools/image-editor")}>{label("Image Editor")}</Link><Link href={route("/tools/media-library")}>{label("Media Library")}</Link></div>
              {footerGroups.slice(0, 3).map((group) => (
                <div className="tools-mega-group" key={group.title}>
                  <strong>{group.title}</strong>
                  {group.links.slice(0, 4).map((link) => <Link href={link.href} key={`${group.title}-${link.label}`}>{link.label}</Link>)}
                </div>
              ))}
            </div>
          </div>
        ) : categoryMode && item.label === "Pricing" ? <a href={businessMode?"#production-packages":extraLang?expansionPath(extraLang,"space"):stagingPath(spaceLang||"en")+"#space-packages"} key={`${item.href}-space-pricing`}>{spaceHeaderText(spaceLang||"en","pricing")}</a> : spaceLang && (item.label==="Assistant"||item.label==="Dashboard") ? <Link href={route(item.href)} key={`${item.href}-${item.label}`}>{spaceHeaderText(spaceLang,item.label==="Assistant"?"assistant":"dashboard")}</Link> : tr ? <Link href={route(item.href)} key={`${item.href}-${item.label}`}>{label(item.label)}</Link> : <LocalizedNavLink href={item.href} key={`${item.href}-${item.label}`} label={item.label} languageOverride={languageOverride} />)}
        <Link href={extraLang?expansionPath(extraLang,"business"):languageOverride && isSupportedLanguage(languageOverride) ? businessPath(languageOverride) : "/business"}>Business</Link>
        <Link href={extraLang?expansionPath(extraLang,"space"):languageOverride && isSupportedLanguage(languageOverride)?stagingPath(languageOverride):"/ai-space-design"}>{spaceLang?spaceHeaderText(spaceLang,"space"):languageOverride==="tr"?"AI Mekân Tasarımı":"AI Space Design"}</Link>
      </nav>
      <div className="nav-session-bar" aria-label="Account and credits">
        {categoryMode ? <SpaceLandingLanguage lang={extraLang||spaceLang||"en"} category={businessMode?"business":"space"}/> : !hideLanguageLinks&&<details style={{position:"relative",flexShrink:0}}>
          <summary aria-label={tr?"Dil seçenekleri":"Language options"} style={{cursor:"pointer",whiteSpace:"nowrap",padding:"8px 12px",border:"1px solid #475569",borderRadius:10}}>{languageOverride?.toUpperCase()||"EN"} ▾</summary>
          <div aria-label="Language pages" style={{position:"absolute",insetInlineEnd:0,top:"calc(100% + 8px)",zIndex:100,minWidth:132,maxHeight:"60vh",overflowY:"auto",display:"flex",flexDirection:"column",gap:12,padding:14,background:"#141f34",border:"1px solid #475569",borderRadius:12,boxShadow:"0 12px 30px #0005"}}>
            <LanguagePageLinks />
          </div>
        </details>}
        {!categoryMode&&<HeaderCreditPill />}
        <AuthHeaderControls hideProJoin={categoryMode} spaceLanguage={spaceLang} />
      </div>
    </header>
  );
}


