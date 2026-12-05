"use client";
import Link from "next/link";
import {useWorkspaceLanguage} from "@/components/assistant-work/useWorkspaceLanguage";
import {useEffect} from "react";
import {usePathname} from "next/navigation";
import {SiteBrandLogo} from "@/components/SiteBrandLogo";
const destinations = [
 ["Overview", "/dashboard"], ["Business services", "/dashboard/business"], ["Studio", "/dashboard/studio"], ["My projects", "/dashboard/productions"], ["Credits", "/dashboard/credits"], ["Billing", "/dashboard/billing"], ["Settings", "/dashboard/settings"], ["Support","/dashboard/contact"]
] as const;
export function CustomerText({text}:{text:string}){const {t}=useWorkspaceLanguage();return <>{t(text)}</>}
export function CustomerNav({active}:{active?:string}) {
 const {t}=useWorkspaceLanguage();
 return <nav aria-label="Customer dashboard" className="customer-navigation">
  {destinations.map(([label,href])=><Link key={href} href={href} aria-current={href===active?"page":undefined}>{t(label)}</Link>)}
 </nav>;
}
export function CustomerPage({active,title,description,children}:{active:string;title:string;description?:string;children:React.ReactNode}) {
 const {t,language}=useWorkspaceLanguage();const pathname=usePathname();useEffect(()=>{window.scrollTo(0,0)},[pathname]);
 return <><style>{`
 html:has(.cr-customer-shell),html:has(.cr-customer-shell) body,html:has(.cr-customer-shell) #__next{background:var(--cr-bg,#0a0c13)!important;background-image:none!important;color-scheme:dark}
 html body main.cr-customer-shell.container.section{display:block!important;width:100%!important;max-width:none!important;min-height:calc(100dvh - 90px)!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:var(--cr-bg)!important;background-image:none!important;box-shadow:none!important;color:var(--cr-text)!important}
 .cr-customer-head{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:14px clamp(16px,4vw,48px);border-bottom:1px solid var(--cr-line);background:var(--cr-bg)}
 .cr-customer-head .logo{display:inline-flex;align-items:center;min-width:0;max-width:150px}
 .cr-customer-head .logo img,.cr-customer-head .logo svg{max-width:140px;max-height:34px}
 .cr-customer-head-links{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
 html body .cr-customer-shell .cr-customer-head-links a{padding:9px 12px;border:1px solid var(--cr-line);border-radius:8px;color:var(--cr-text)!important;text-decoration:none;font-size:13px}
 .cr-customer-layout{max-width:1380px;margin:auto;padding:clamp(16px,3vw,40px);display:grid;grid-template-columns:210px minmax(0,1fr);gap:clamp(16px,3vw,36px);align-items:start}
 .cr-customer-side{min-width:0;position:sticky;top:20px}
 .cr-customer-side>p{font-size:11px;font-weight:700;letter-spacing:.11em;color:var(--cr-muted);margin:8px 10px 14px}
 html body .cr-customer-shell .customer-navigation{display:flex!important;flex-direction:column;gap:5px;margin:0!important;align-items:stretch}
 html body .cr-customer-shell .customer-navigation a{display:flex!important;align-items:center;min-height:44px;padding:10px 14px;border:1px solid transparent;border-radius:9px;background:transparent!important;color:var(--cr-muted)!important;text-decoration:none;font-size:14px;font-weight:600}
 html body .cr-customer-shell .customer-navigation a[aria-current=page]{background:var(--cr-raised)!important;border-color:var(--cr-line);color:var(--cr-text)!important}
 html body .cr-customer-shell .customer-navigation a:hover{background:var(--cr-surface)!important;color:var(--cr-accent)!important}
 .cr-customer-content{min-width:0;display:grid;align-content:start;gap:16px}
 .cr-customer-content>header{margin:0 0 4px}.cr-customer-content>header h1{font-size:clamp(28px,3.4vw,42px);line-height:1.2;margin:0 0 8px}.cr-customer-content>header p{max-width:740px;margin:0}
 html body .cr-customer-shell .card,html body .cr-customer-shell .production-hero-card{background:var(--cr-surface)!important;background-image:none!important;border:1px solid var(--cr-line)!important;border-radius:12px!important;box-shadow:none!important;padding:clamp(14px,2vw,22px)!important;color:var(--cr-text)!important;min-width:0}
 html body .cr-customer-shell .production-hero-card{background:transparent!important;padding:0!important;border:0!important}
 html body .cr-customer-shell :is(h1,h2,h3,strong,label){color:var(--cr-text)!important}
 html body .cr-customer-shell :is(p,small){color:var(--cr-muted)!important}
 html body .cr-customer-shell .btn{background:var(--cr-primary)!important;background-image:none!important;border:1px solid #a18aef!important;box-shadow:none!important;color:#fff!important;min-height:42px;border-radius:9px!important;text-decoration:none!important}
 html body .cr-customer-shell .btn.secondary{background:var(--cr-raised)!important;border-color:var(--cr-line)!important;color:var(--cr-text)!important}
 html body .cr-customer-shell :is(input,select,textarea){background:var(--cr-bg)!important;color:var(--cr-text)!important;border:1px solid var(--cr-line)!important;border-radius:8px!important;padding:10px;min-width:0;max-width:100%;box-sizing:border-box}
 html body .cr-customer-shell :is(a,button,input,select,textarea):focus-visible{outline:2px solid var(--cr-accent);outline-offset:3px}
 .cr-customer-actions{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
 .cr-customer-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr));gap:12px}
 .cr-customer-metrics>div{padding:14px;border:1px solid var(--cr-line);border-radius:10px;background:var(--cr-bg);min-width:0}
 .cr-customer-metrics strong{display:block;font-size:20px;margin-top:5px;overflow-wrap:anywhere}
 .cr-project-filters{display:grid;grid-template-columns:minmax(140px,1fr) minmax(0,2fr);gap:12px}.cr-project-filters label{display:grid;gap:6px;min-width:0}
 .cr-project-list{display:grid;gap:0}.cr-project-row{display:grid;grid-template-columns:42px minmax(0,1fr) minmax(85px,auto) auto;gap:12px;align-items:center;padding:14px 0;border-top:1px solid var(--cr-line)}
 .cr-project-symbol{height:42px;display:grid;place-content:center;border:1px solid var(--cr-line);border-radius:10px;background:var(--cr-raised);font-size:17px;font-weight:700;color:var(--cr-accent)}
 .cr-project-row-name{min-width:0;display:grid;gap:4px}.cr-project-row-name a{display:block;color:var(--cr-text);font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none}
 .cr-status-tag{display:inline-flex;width:fit-content;padding:5px 9px;border:1px solid var(--cr-line);border-radius:7px;font-size:12px;color:var(--cr-muted);white-space:nowrap}
 .cr-status-tag[data-status=ready],.cr-status-tag[data-status=completed]{color:#94d9b0;border-color:#416c59}.cr-status-tag[data-status=failed]{color:#f4a8a8;border-color:#775055}
 .cr-project-detail,.cr-project-summary{display:grid;gap:16px}.cr-project-summary h2{font-size:clamp(23px,3vw,32px);margin:8px 0}.cr-project-summary details,.cr-advanced-project summary{cursor:pointer}.cr-advanced-project[open]>summary{margin-bottom:18px}
 .cr-customer-shell .production-workspace-shell{width:100%;min-width:0;grid-template-columns:minmax(0,1fr)!important;gap:16px}.cr-customer-shell :is(.production-workspace-main,.production-workspace-side){min-width:0;width:100%}.cr-customer-shell .production-workspace-head h1{font-size:26px!important;overflow-wrap:anywhere}.cr-customer-shell :is(.production-job-overview-card,.revision-history-card,.final-delivery-card,.social-share-card,.production-part-card,.dynamic-brief-panel,.workspace-alternatives-card,.production-truth-strip,.production-live-summary){background:var(--cr-surface)!important;background-image:none!important;border-color:var(--cr-line)!important;box-shadow:none!important;min-width:0}
 .cr-customer-shell .contact-form{display:grid;gap:14px;max-width:760px}.cr-customer-shell .contact-form .field{display:grid;gap:6px}.cr-customer-shell .contact-form .btn{justify-self:start}
 @media(max-width:640px){.cr-project-row{grid-template-columns:36px minmax(0,1fr);gap:8px}.cr-project-row .cr-status-tag{grid-column:2}.cr-project-row>.btn{grid-column:2;justify-self:start}.cr-project-filters{grid-template-columns:1fr}}
 @media(max-width:980px){.cr-customer-head{display:none}}
 @media(max-width:820px){.cr-customer-layout{grid-template-columns:minmax(0,1fr);gap:16px}.cr-customer-side{position:static}.cr-customer-side>p{display:none}html body .cr-customer-shell .customer-navigation{flex-direction:row;flex-wrap:wrap}.cr-customer-head{padding:12px 16px}.cr-customer-content>header{margin-bottom:18px}}
 `}</style><main className="container section dashboard-shell-layout dashboard-postlaunch-shell cr-premium cr-customer-shell" lang={language}>
 <header className="cr-customer-head"><Link href="/" className="logo" aria-label="Crelavo home"><SiteBrandLogo/></Link><div className="cr-customer-head-links"><Link href="/models">{t("AI Models")}</Link><Link href="/dashboard/studio">{t("Open Studio")}</Link><Link href="/">{t("Main site")}</Link></div></header>
 <div className="cr-customer-layout"><aside className="cr-customer-side"><p>{t("CRELAVO WORKSPACE")}</p><CustomerNav active={active}/></aside><div className="cr-customer-content"><header><h1>{t(title)}</h1>{description&&<p>{t(description)}</p>}</header>{children}</div></div></main></>;
}
