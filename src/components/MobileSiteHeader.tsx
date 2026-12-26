"use client";
import {stagingLocales,stagingPath} from "@/lib/staging-public";
import {businessPath} from "@/lib/business-locales";
import {isSupportedLanguage} from "@/lib/i18n";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SiteBrandLogo } from "@/components/SiteBrandLogo";
import { LanguagePageLinks } from "@/components/LanguagePageLinks";
import { HeaderCreditPill } from "@/components/HeaderCreditPill";
import { AuthHeaderControls } from "@/components/auth/AuthHeaderControls";
import { useAuth } from "@/components/auth/AuthProvider";
import { mobileNavigationLinks, showMobileSiteHeader } from "@/lib/mobile-navigation";
import styles from "./MobileSiteHeader.module.css";

export function MobileSiteHeader() {
  const pathname = usePathname();
  const { user } = useAuth();
  const prefix = pathname?.split("/")[1] || "";
  const tr = pathname === "/tr" || pathname?.startsWith("/tr/");
  const labels: Record<string,string> = {"Create":"Oluştur","Etsy Sellers":"Etsy satıcıları","Tools":"Araçlar","Pricing":"Fiyatlar","Assistant":"Asistan","Dashboard":"Panel","Studio":"Stüdyo","Video Editor":"Video editörü","Image Editor":"Görsel editörü","Media Library":"Medya kütüphanesi","Character Library":"Karakter kütüphanesi","Profile / Settings":"Profil / Ayarlar","Credits":"Krediler","My Productions":"Üretimlerim","Live Sales":"Canlı satış","Contact":"İletişim"};
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const spacePublic=stagingLocales.some(l=>stagingPath(l)===pathname);
  const visible = showMobileSiteHeader(pathname) && pathname!=="/dashboard/real-estate" && !pathname?.startsWith("/ai-space-design/");
  function closeMenu() { dialog.current?.close(); setOpen(false); }
  function openMenu() { if (dialog.current && !dialog.current.open) { dialog.current.showModal(); setOpen(true); } }
  useEffect(() => { dialog.current?.close(); setOpen(false); }, [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 981px)");
    const resize = () => { if (desktop.matches) { dialog.current?.close(); setOpen(false); } };
    desktop.addEventListener("change", resize);
    return () => desktop.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);
  if (!visible) return null;
  return <>
    <header id="crelavo-mobile-header" className={styles.header} aria-label="Crelavo mobile navigation">
      <Link className={styles.brand} href="/" aria-label="Crelavo home"><SiteBrandLogo compact /></Link>
      <div className={styles.actions}>{user && <div className={styles.account}><AuthHeaderControls hideProJoin={spacePublic}/></div>}<button className={styles.menuButton} type="button" aria-label={tr?"Menüyü aç":"Open menu"} aria-haspopup="dialog" aria-controls="crelavo-mobile-menu" aria-expanded={open} onClick={openMenu}><span aria-hidden="true">☰</span></button></div>
    </header>
    <dialog id="crelavo-mobile-menu" ref={dialog} className={styles.drawer} aria-labelledby="crelavo-mobile-menu-title" onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) closeMenu(); }}>
      <div className={styles.drawerContent}>
        <div className={styles.drawerHeading}><h2 id="crelavo-mobile-menu-title">{tr?"Menü":"Menu"}</h2><button className={styles.closeButton} type="button" aria-label={tr?"Menüyü kapat":"Close menu"} onClick={closeMenu}>{tr?"Kapat":"Close"}</button></div>
        {!spacePublic&&<div className={styles.languages} aria-label="Language pages"><LanguagePageLinks /></div>}
        <div className={styles.credits}>{spacePublic?<Link href={pathname+"#space-packages"} onClick={closeMenu}>{tr?"Mekân Tasarımı kredileri":"Space Design credits"}</Link>:<HeaderCreditPill />}</div>
        <nav className={styles.links} aria-label="Mobile menu"><Link href={isSupportedLanguage(prefix)?businessPath(prefix):"/business"} onClick={closeMenu}>Crelavo Business</Link><Link href={tr?"/tr/ai-mekan-tasarimi":"/ai-space-design"} onClick={closeMenu}>{tr?"AI Mekân Tasarımı":"AI Space Design"}</Link>{mobileNavigationLinks.filter(link=>!spacePublic||link.href!=="/pricing").map(link => <Link key={link.href} href={tr&&link.href==="/dashboard/character-library"?"/dashboard/character-library?uiLang=tr":tr&&link.href==="/pricing"?"/tr/pricing":tr&&link.href==="/etsy-sellers"?"/tr/etsy-saticilari":link.href} aria-current={pathname === link.href ? "page" : undefined} onClick={closeMenu}>{tr?labels[link.label]||link.label:link.label}</Link>)}</nav>
        <nav className={styles.links}><Link href={tr?"/tr/models":"/models"} onClick={closeMenu}>{tr?"Yapay zekâ modelleri":"AI Models"}</Link></nav>
        <div className={styles.drawerAccount}><AuthHeaderControls hideProJoin={spacePublic}/></div>
      </div>
    </dialog>
  </>;
}

