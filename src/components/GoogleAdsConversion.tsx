"use client";

import { useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ADS_CONSENT_EVENT, captureConsentedClick, readAdsChoice, setAdsChoice } from "@/lib/ads-click-consent";

const conversionId = "AW-18425668664";
const conversionLabel = "X2QhCJeArfAcELjIhdJE";

export function GoogleAdsTag() {
  const pathname = usePathname();
  const [choice,setChoice] = useState<"granted"|"denied"|null>(null);
  const [ready,setReady] = useState(false);
  const [editing,setEditing] = useState(false);
  const tr = pathname === "/tr" || pathname?.startsWith("/tr/");
  useEffect(() => {
    function sync() {
      const next = readAdsChoice();
      setChoice(next);
      setReady(true);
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
  if (!ready || pathname?.startsWith("/admin")) return null;
  const choose = (next:"granted"|"denied") => { setAdsChoice(next);setEditing(false); };
  return <aside aria-label={tr?"Reklam ölçüm tercihleri":"Advertising measurement preferences"} className="crelavo-ad-preferences" style={{position:"relative",width:"100%",boxSizing:"border-box",background:"#101827",color:"#e2e8f0",borderBottom:"1px solid #263348",padding:choice&&!editing?"4px 20px":"12px 20px",fontSize:13}}>
    {choice && !editing ? <button className="crelavo-ad-choice" style={{background:"transparent",border:0,color:"#cbd5e1",fontSize:12,padding:"6px 0",cursor:"pointer"}} type="button" onClick={()=>setEditing(true)}>{tr?"Reklam tercihleri":"Ad preferences"}</button> : <>
      <p style={{margin:"0 0 10px"}}>{tr?"Reklamların satışa etkisini ölçmek için reklam tıklama kimliğini 30 gün saklamamıza ve Google ile paylaşmamıza izin verebilirsiniz. İzin vermeden de satın alabilirsiniz.":"Allow us to store your ad click ID for 30 days and share it with Google to measure advertising sales. You can purchase without agreeing."}</p>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button style={{border:"1px solid #64748b",borderRadius:8,background:"transparent",color:"#f8fafc",padding:"9px 16px",minHeight:40,cursor:"pointer"}} type="button" onClick={()=>choose("denied")}>{tr?"Reddet":"Decline"}</button>
        <button style={{border:"1px solid #64748b",borderRadius:8,background:"transparent",color:"#f8fafc",padding:"9px 16px",minHeight:40,cursor:"pointer"}} type="button" onClick={()=>choose("granted")}>{tr?"İzin ver":"Allow"}</button>
      </div>
    </>}
  </aside>;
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
