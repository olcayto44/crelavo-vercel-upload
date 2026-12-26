"use client";
import { useEffect, useState } from "react";
import {spacePageCopy} from "@/lib/space-design-page-copy";
import {parseSpaceLanguage,type SpaceLanguage} from "@/lib/space-design-i18n";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import {isStudioConversationPath} from "@/lib/studio-public-path";
export function RequireFreeAccount({ children, allowStudioPreview = false }: { children: React.ReactNode; allowStudioPreview?: boolean }) {
  const { user, loading, openAuth } = useAuth(); const pathname = usePathname(); const router = useRouter();
  const isAssistantWorkspace = pathname === "/dashboard/assistant-workspace";
  const isDashboardOverview = pathname === "/dashboard" || pathname === "/dashboard/";
  // Read-only Studio shell is inspectable on feature preview deployments only.
  // Real conversation, uploads and cloud project access still require a session.
  const previewStudioShell = allowStudioPreview && ["/dashboard/studio-v2", "/dashboard/studio", "/dashboard/studio-elements", "/dashboard/studio-video-editor", "/dashboard/studio-image-editor", ...(isStudioConversationPath(pathname)?[pathname]:[])].includes(pathname);
  // These editor routes need account authentication, not a Pro checkout.
  const isStudioEditor = isStudioConversationPath(pathname)||["/dashboard/character-library","/dashboard/studio-v2", "/dashboard/studio-elements", "/dashboard/studio-video-editor", "/dashboard/studio-image-editor"].includes(pathname);
  const isPartnerDashboard = pathname === "/dashboard/partners";
  const isBusinessDashboard = pathname === "/dashboard/business" || pathname.startsWith("/dashboard/business/");
  const isSpaceDesign = pathname === "/dashboard/real-estate";
  const [spaceLang,setSpaceLang]=useState<SpaceLanguage>("en");
  useEffect(()=>{if(isSpaceDesign)setSpaceLang(parseSpaceLanguage(new URLSearchParams(window.location.search).get("lang")));},[isSpaceDesign]);
  const signInOnly = isDashboardOverview || isAssistantWorkspace || isStudioEditor || isPartnerDashboard || isSpaceDesign || isBusinessDashboard;
  useEffect(() => {
    if (loading || user || pathname === "/join" || previewStudioShell) return;
    const returnTo = `${pathname}${window.location.search}`;
    if (signInOnly) { openAuth("login", { next: returnTo }); return; }
    router.replace(`/join?returnTo=${encodeURIComponent(returnTo)}`);
  }, [loading, user, pathname, router, openAuth, signInOnly, previewStudioShell]);
  if (previewStudioShell) return <>{children}</>;
  if (loading) return <div className="crelavo-auth-gate" aria-busy="true" />;
  if (!user && isSpaceDesign) return <div className="crelavo-auth-gate" lang={spaceLang} dir={spaceLang==="ar"?"rtl":"ltr"}>{spacePageCopy[spaceLang].gate} <button type="button" onClick={()=>openAuth("login",{next:`${pathname}${window.location.search}`})}>{spacePageCopy[spaceLang].signIn}</button></div>;
  if (!user) return <div className="crelavo-auth-gate">{signInOnly ? <>Sign in to continue to {isDashboardOverview ? "your dashboard" : isStudioEditor ? "Crelavo Studio or its editors" : isPartnerDashboard ? "your partner dashboard" : isBusinessDashboard ? "Crelavo Business" : "the assistant"}. Signing in does not start a paid production or checkout. {!loading ? <button type="button" onClick={() => openAuth("login", { next: `${pathname}${window.location.search}` })}>Sign in</button> : null}</> : <>Create a free Crelavo account to continue. No card required.</>}</div>;
  return <>{children}</>;
}

