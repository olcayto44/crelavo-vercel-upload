"use client";
import Link from "next/link";
import {useEffect,useRef} from "react";
import {usePathname} from "next/navigation";
const copy={en:["Page not found","This address does not exist or has moved.","Home","AI models","Studio"],tr:["Sayfa bulunamadı","Bu adres mevcut değil veya taşınmış.","Ana sayfa","AI modelleri","Studio"],de:["Seite nicht gefunden","Diese Adresse existiert nicht oder wurde verschoben.","Startseite","KI-Modelle","Studio"],fr:["Page introuvable","Cette adresse n’existe pas ou a été déplacée.","Accueil","Modèles IA","Studio"],zh:["未找到页面","此地址不存在或已迁移。","首页","AI 模型","Studio"]} as const;
export default function NotFound(){const pathname=usePathname()||"/",locale=pathname.split("/")[1] as keyof typeof copy,valid=Object.prototype.hasOwnProperty.call(copy,locale),t=valid?copy[locale]:copy.en,prefix=locale!=="en"&&valid?"/"+locale:"";const sent=useRef("");
 useEffect(()=>{if(sent.current===pathname||/^\/(admin|api|auth|dashboard)(\/|$)/.test(pathname))return;sent.current=pathname;let source="direct";try{source=new URL(document.referrer).hostname||"direct"}catch{}
 const eventId=crypto.randomUUID();void fetch("/api/analytics/not-found",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:pathname,source,eventId}),keepalive:true}).catch(()=>{});},[pathname]);
 return <main data-crelavo-not-found="true" style={{maxWidth:760,margin:"0 auto",padding:"100px 24px",minHeight:"60vh"}}><p style={{color:"var(--muted)"}}>404</p><h1>{t[0]}</h1><p>{t[1]}</p><div style={{display:"flex",gap:16,flexWrap:"wrap",marginTop:24}}><Link className="button primary" href="/">{t[2]}</Link><Link className="button" href={prefix+"/models"}>{t[3]}</Link><Link className="button" href="/studio">{t[4]}</Link></div></main>;
}