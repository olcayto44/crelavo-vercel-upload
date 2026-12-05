"use client";
import Script from "next/script";
import {usePathname} from "next/navigation";
import {useLayoutEffect} from "react";

const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();

export function GoogleAnalytics({excluded=false}:{excluded?:boolean}) {
  const path=usePathname();const blocked=excluded||!path||path==="/admin"||path.startsWith("/admin/");
  useLayoutEffect(()=>{if(measurementId)(window as unknown as Record<string,unknown>)["ga-disable-"+measurementId]=blocked},[blocked]);
  if (!measurementId||blocked) return null;

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('js', new Date());
if (!location.pathname.match(/^\\/admin(?:\\/|$)/) && !window['ga-disable-${measurementId}']) gtag('config', '${measurementId}', { anonymize_ip: true });`}
      </Script>
    </>
  );
}
