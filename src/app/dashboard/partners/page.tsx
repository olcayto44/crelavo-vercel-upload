import {DashboardText,DashboardLink} from "@/components/DashboardLanguage";
import { PartnerMemberStats } from "@/components/PartnerMemberStats";
const CLW_CSS = "#clw{grid-column:1/-1;width:100%;--line:rgba(255,255,255,.08);--muted:#9aa8c0;--text:#f8fbff;--cyan:#22d3ee;color:var(--text);font-family:Inter,system-ui,sans-serif;max-width:1180px;margin:0 auto;padding:24px 20px 72px}\n#clw *{box-sizing:border-box}#clw a{text-decoration:none}\n#clw .path{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}\n#clw .path a{color:#d7e3f5;border:1px solid var(--line);background:rgba(255,255,255,.03);border-radius:999px;padding:8px 12px;font:650 13px Inter,sans-serif}\n#clw .path a.on{background:linear-gradient(90deg,#38bdf8,#22d3ee);color:#082032;border:0}\n#clw .kicker{display:inline-flex;height:28px;align-items:center;padding:0 12px;border-radius:999px;border:1px solid var(--line);color:#c9d6ea;font:600 12px Inter,sans-serif}\n#clw h1{margin:12px 0 8px;font-size:clamp(28px,4vw,44px);letter-spacing:-.03em}\n#clw .lead{margin:0 0 22px;max-width:640px;color:var(--muted);font-size:15px;line-height:1.55}\n#clw .grid{display:grid;gap:14px}#clw .g2{grid-template-columns:repeat(2,minmax(0,1fr))}#clw .g3{grid-template-columns:repeat(3,minmax(0,1fr))}#clw .g4{grid-template-columns:repeat(4,minmax(0,1fr))}\n#clw .card{padding:20px;border-radius:18px;background:linear-gradient(180deg,rgba(15,23,42,.92),rgba(2,6,23,.94));border:1px solid var(--line);display:flex;flex-direction:column;min-height:100%}\n#clw .card h3{margin:0 0 6px;font-size:18px}#clw .card p,#clw .note{margin:0 0 12px;color:var(--muted);font-size:13px;line-height:1.5}\n#clw .price{font-size:32px;letter-spacing:-.03em;margin:0 0 8px}#clw .price span{font-size:14px;color:var(--muted);font-weight:600}\n#clw .cta,#clw .ghost{display:flex;align-items:center;justify-content:center;height:42px;border-radius:999px;font:700 14px Inter,sans-serif;margin-top:auto}\n#clw .cta{background:linear-gradient(90deg,#38bdf8,#22d3ee);color:#082032}\n#clw .ghost{border:1px solid rgba(34,211,238,.45);color:#d7fbff}\n@media(max-width:900px){#clw .g2,#clw .g3,#clw .g4{grid-template-columns:1fr}}";

export const dynamic = "force-dynamic";

export default function DashboardPartnersPage() {
  return (
    <main className="container section dashboard-shell-layout dashboard-postlaunch-shell">
      <style id="clw-css">{CLW_CSS}</style>
      <div id="clw">
        <nav className="path" aria-label="Studio">
          <DashboardLink className="" href="/dashboard"><DashboardText value="Overview"/></DashboardLink>
          <DashboardLink className="" href="/dashboard/credits"><DashboardText value="Credits"/></DashboardLink>
          <DashboardLink className="" href="/dashboard/billing"><DashboardText value="Billing"/></DashboardLink>
          <DashboardLink className="" href="/dashboard/productions"><DashboardText value="Productions"/></DashboardLink>
          <DashboardLink className="" href="/dashboard/create?type=AI%20Video&category=video"><DashboardText value="Assistant"/></DashboardLink>
          <DashboardLink className="" href="/dashboard/growth-intelligence"><DashboardText value="Growth Intelligence"/></DashboardLink>
          <DashboardLink className="on" href="/dashboard/partners"><DashboardText value="Partners"/></DashboardLink>
          <DashboardLink className="" href="/pricing"><DashboardText value="Pricing"/></DashboardLink>
        </nav>
        <span className="kicker"><DashboardText value="Partners"/></span>
        <h1><DashboardText value="Partner program"/></h1>
        <p className="lead"><DashboardText value="Share Crelavo. Commission is reviewed against real Whop payments. Sign in after approval to see your code. This page does not show sample customers or bank details."/></p>
        <div className="grid g3">
          <article className="card"><h3><DashboardText value="Apply"/></h3><p><DashboardText value="Public program, terms and application."/></p><DashboardLink className="cta" href="/affiliate"><DashboardText value="Open affiliate"/></DashboardLink></article>
          <article className="card"><h3><DashboardText value="Share INTRO"/></h3><p><DashboardText value="24h preview, then $9.99/mo. Card required."/></p><DashboardLink className="ghost" href="/pricing#clp"><DashboardText value="Pro checkout"/></DashboardLink></article>
          <article className="card"><h3><DashboardText value="Share Growth Intelligence"/></h3><p><DashboardText value="Monthly monitoring service, not credits."/></p><DashboardLink className="ghost" href="/growth-intelligence"><DashboardText value="Growth page"/></DashboardLink></article>
        </div>
        <PartnerMemberStats />
      </div>
    </main>
  );
}
