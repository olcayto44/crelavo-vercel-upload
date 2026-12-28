"use client";

import {spaceHeaderText} from "@/lib/space-design-header-copy";
import {spaceCommerceLanding,isSpaceExpansionLocale,type SpaceCommerceLocale} from "@/lib/space-commerce-locales";
import {expansionPath} from "@/lib/category-expansion-copy";
import {businessPath} from "@/lib/business-locales";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";
export function AuthHeaderControls({hideProJoin=false,spaceLanguage,businessMode=false}:{hideProJoin?:boolean;spaceLanguage?:SpaceCommerceLocale;businessMode?:boolean}={}) {
  const { user, loading, openAuth, signOut } = useAuth(); const [open, setOpen] = useState(false);
  const path=usePathname();
  const tr=path==="/tr"||path?.startsWith("/tr/");
  if (loading) return null;
  if (!user) return <div className="crelavo-auth-controls">{!hideProJoin&&<a className="crelavo-auth-join" href="https://whop.com/checkout/ch_MTZtuBJl2OuZtL8/">{tr?"Pro başlat · $9.99/ay":"Start Pro · $9.99/mo"}</a>}<button type="button" className="crelavo-auth-signin" onClick={() => openAuth("login")}>{spaceLanguage?spaceHeaderText(spaceLanguage,"signIn"):tr?"Giriş yap":"Sign in"}</button></div>;
  const label = (user.name || user.email || "A").slice(0, 1).toUpperCase();
  return <div className="crelavo-account-control"><button type="button" className="crelavo-avatar" onClick={() => setOpen((value) => !value)} aria-label={spaceLanguage?spaceHeaderText(spaceLanguage,"account"):tr?"Hesap":"Account"}>{user.image ? <img src={user.image} alt="" /> : label}</button>{open ? <div className="crelavo-account-menu"><span>{user.email}</span><a href="/dashboard">{spaceLanguage?spaceHeaderText(spaceLanguage,"dashboard"):tr?"Panel":"Dashboard"}</a><a href={spaceLanguage?(businessMode?(isSpaceExpansionLocale(spaceLanguage)?expansionPath(spaceLanguage,"business"):businessPath(spaceLanguage))+"#production-packages":spaceCommerceLanding(spaceLanguage)+"#space-packages"):tr?"/tr/pricing":"/pricing"}>{spaceLanguage?spaceHeaderText(spaceLanguage,"pricing"):tr?"Fiyatlar":"Pricing"}</a><button type="button" onClick={() => void signOut()}>{spaceLanguage?spaceHeaderText(spaceLanguage,"signOut"):tr?"Çıkış yap":"Sign out"}</button></div> : null}</div>;
}

