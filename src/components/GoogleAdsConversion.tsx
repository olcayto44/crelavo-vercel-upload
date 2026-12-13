"use client";

import { useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ADS_CONSENT_EVENT, captureConsentedClick, readAdsChoice, setAdsChoice } from "@/lib/ads-click-consent";

const conversionId = "AW-18425668664";
const conversionLabel = "X2QhCJeArfAcELjIhdJE";

export function GoogleAdsTag() {
  const pathname = usePathname();
  useEffect(() => {
    function sync() {
      const next = readAdsChoice();
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
      const permitted = next === "granted";
      window.gtag("consent","update",{ad_storage:permitted?"granted":"denied",ad_user_data:permitted?"granted":"denied",ad_personalization:"denied"});
      if (!permitted) return;
      captureConsentedClick(window.location.search);
      if (!document.getElementById("crelavo-consented-ads-tag")) {
        const script = document.createElement("script");
        script.id = "crelavo-consented-ads-tag";
        script.src = "https://www.googletagmanager.com/gtag/js?id=" + conversionId;
        script.async = true;
        document.head.appendChild(script);
        window.gtag("js",new Date());
        window.gtag("config",conversionId,{allow_ad_personalization_signals:false});
      }
    }
    sync();
    window.addEventListener(ADS_CONSENT_EVENT,sync);
    window.addEventListener("storage",sync);
    window.addEventListener("focus",sync);
    return () => {
      window.removeEventListener(ADS_CONSENT_EVENT,sync);
      window.removeEventListener("storage",sync);
      window.removeEventListener("focus",sync);
    };
  },[pathname]);
  // No global banner or layout shift. Missing/expired consent remains denied.
  return null;
}

export function AdvertisingPreferences({tr=false}:{tr?:boolean}={}) {
  const [choice,setChoice] = useState<"granted"|"denied"|null>(null);
  const [ready,setReady] = useState(false);
  useEffect(()=>{
    const sync=()=>{setChoice(readAdsChoice());setReady(true)};
    sync();
    window.addEventListener(ADS_CONSENT_EVENT,sync);
    window.addEventListener("storage",sync);
    return()=>{window.removeEventListener(ADS_CONSENT_EVENT,sync);window.removeEventListener("storage",sync)};
  },[]);
  const choose=(next:"granted"|"denied")=>setAdsChoice(next);
  return <section id="advertising-preferences" aria-label={tr?"Reklam ölçüm tercihleri":"Advertising measurement preferences"} style={{border:"1px solid #334155",borderRadius:12,padding:16,margin:"16px 0",color:"inherit"}}>
    <h2>{tr?"Reklam ölçüm tercihleri":"Advertising measurement preferences"}</h2>
    <p>{tr?"Reklamların satışa etkisini ölçmek için reklam tıklama kimliğini 30 gün saklamamıza ve Google ile paylaşmamıza izin verebilirsiniz. İzin vermeden de satın alabilirsiniz.":"Allow us to store your ad click ID for 30 days and share it with Google to measure advertising sales. You can purchase without agreeing."}</p>
    <p role="status">{!ready?(tr?"Tercih yükleniyor…":"Loading preference…"):choice==="granted"?(tr?"Ölçüme izin verildi.":"Measurement allowed."):choice==="denied"?(tr?"Ölçüm reddedildi.":"Measurement declined."):(tr?"İzin verilmedi; reklam ölçümü kapalı.":"No consent given; advertising measurement disabled.")}</p>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
      <button className="btn secondary" type="button" disabled={!ready} aria-pressed={choice==="denied"} onClick={()=>choose("denied")}>{tr?"Reddet":"Decline"}</button>
      <button className="btn secondary" type="button" disabled={!ready} aria-pressed={choice==="granted"} onClick={()=>choose("granted")}>{tr?"İzin ver":"Allow"}</button>
    </div>
  </section>;
}

type TrialCtaLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children: ReactNode;
};

export function TrialCtaLink({ href, children, onClick, ...props }: TrialCtaLinkProps) {
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target === "_blank") return;
        event.preventDefault();
        const go = () => window.location.assign(href);
        if (readAdsChoice() !== "granted" || typeof window.gtag !== "function") {
          go();
          return;
        }
        let navigated = false;
        const navigateOnce = () => {
          if (navigated) return;
          navigated = true;
          go();
        };
        window.gtag("event", "conversion", { send_to: `${conversionId}/${conversionLabel}`, event_callback: navigateOnce });
        window.setTimeout(navigateOnce, 700);
      }}
    >
      {children}
    </a>
  );
}
