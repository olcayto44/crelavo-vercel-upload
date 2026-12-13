import { DashboardText } from "@/components/DashboardLanguage";
import { StudioDiscovery } from "@/components/StudioDiscovery";
const CLW_CSS = "#clw{grid-column:1/-1;width:100%;--line:rgba(255,255,255,.08);--muted:#9aa8c0;--text:#f8fbff;--cyan:#22d3ee;color:var(--text);font-family:Inter,system-ui,sans-serif;max-width:1180px;margin:0 auto;padding:24px 20px 72px}\n#clw *{box-sizing:border-box}#clw a{text-decoration:none}\n#clw .path{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}\n#clw .path a{color:#d7e3f5;border:1px solid var(--line);background:rgba(255,255,255,.03);border-radius:999px;padding:8px 12px;font:650 13px Inter,sans-serif}\n#clw .path a.on{background:linear-gradient(90deg,#38bdf8,#22d3ee);color:#082032;border:0}\n#clw .kicker{display:inline-flex;height:28px;align-items:center;padding:0 12px;border-radius:999px;border:1px solid var(--line);color:#c9d6ea;font:600 12px Inter,sans-serif}\n#clw h1{margin:12px 0 8px;font-size:clamp(28px,4vw,44px);letter-spacing:-.03em}\n#clw .lead{margin:0 0 22px;max-width:640px;color:var(--muted);font-size:15px;line-height:1.55}\n#clw .grid{display:grid;gap:14px}#clw .g2{grid-template-columns:repeat(2,minmax(0,1fr))}#clw .g3{grid-template-columns:repeat(3,minmax(0,1fr))}#clw .g4{grid-template-columns:repeat(4,minmax(0,1fr))}\n#clw .card{padding:20px;border-radius:18px;background:linear-gradient(180deg,rgba(15,23,42,.92),rgba(2,6,23,.94));border:1px solid var(--line);display:flex;flex-direction:column;min-height:100%}\n#clw .card h3{margin:0 0 6px;font-size:18px}#clw .card p,#clw .note{margin:0 0 12px;color:var(--muted);font-size:13px;line-height:1.5}\n#clw .price{font-size:32px;letter-spacing:-.03em;margin:0 0 8px}#clw .price span{font-size:14px;color:var(--muted);font-weight:600}\n#clw .cta,#clw .ghost{display:flex;align-items:center;justify-content:center;height:42px;border-radius:999px;font:700 14px Inter,sans-serif;margin-top:auto}\n#clw .cta{background:linear-gradient(90deg,#38bdf8,#22d3ee);color:#082032}\n#clw .ghost{border:1px solid rgba(34,211,238,.45);color:#d7fbff}\n@media(max-width:900px){#clw .g2,#clw .g3,#clw .g4{grid-template-columns:1fr}}";

export default function DashboardPage() {
  return (
    <main className="container section dashboard-shell-layout dashboard-postlaunch-shell">
      <style id="clw-css">{CLW_CSS}</style>
      <div id="clw">
        <nav className="path" aria-label="Studio">
          <a className="on" href="/dashboard"><DashboardText value={"Overview"}/></a>
          <a className="" href="/dashboard/credits"><DashboardText value={"Credits"}/></a>
          <a className="" href="/dashboard/billing"><DashboardText value={"Billing"}/></a>
          <a className="" href="/dashboard/productions"><DashboardText value={"Productions"}/></a>
          <a className="" href="/dashboard/studio/video"><DashboardText value={"Assistant"}/></a>
          <a className="" href="/dashboard/growth-intelligence"><DashboardText value={"Growth Intelligence"}/></a>
          <a className="" href="/dashboard/partners"><DashboardText value={"Partners"}/></a>
          <a className="" href="/pricing"><DashboardText value={"Pricing"}/></a>
        </nav>
        <span className="kicker"><DashboardText value={"Studio"}/></span>
        <h1><DashboardText value={"Dashboard"}/></h1>
        <p className="lead"><DashboardText value={"Production, credits, billing and partners in one place. Checkout stays on Whop."}/></p>
        <div className="grid g4">
          <article className="card"><h3><DashboardText value={"Assistant"}/></h3><p><DashboardText value={"Start a video, site, campaign or file production."}/></p><a className="cta" href="/dashboard/studio/video"><DashboardText value={"Open assistant"}/></a><a className="ghost" style={{marginTop:8}} href="/dashboard/assistant-workspace?legacy=1"><DashboardText value={"Open legacy drafts"}/></a></article>
          <article className="card"><h3><DashboardText value={"Credits"}/></h3><p><DashboardText value={"Credit plans and one-time packs."}/></p><a className="cta" href="/dashboard/credits"><DashboardText value={"View credits"}/></a></article>
          <article className="card"><h3><DashboardText value={"Billing"}/></h3><p><DashboardText value={"Preview, renewal and cancellation through the active customer portal."}/></p><a className="cta" href="/dashboard/billing"><DashboardText value={"Open billing"}/></a></article>
          <article className="card"><h3><DashboardText value={"Productions"}/></h3><p><DashboardText value={"Previews, files and delivery status."}/></p><a className="cta" href="/dashboard/productions"><DashboardText value={"Open productions"}/></a></article>
        </div>
        <StudioDiscovery privateWorkspace />
        <div className="grid g4" style={{ marginTop: 14 }}>
          <article className="card"><h3><DashboardText value={"Growth Intelligence"}/></h3><p><DashboardText value={"Monthly competitor reports. Not a credit top-up."}/></p><a className="ghost" href="/growth-intelligence"><DashboardText value={"View plans"}/></a></article>
          <article className="card"><h3><DashboardText value={"Partners"}/></h3><p><DashboardText value={"Apply and share Crelavo. No sample ledger."}/></p><a className="ghost" href="/dashboard/partners"><DashboardText value={"Open partners"}/></a></article>
          <article className="card"><h3><DashboardText value={"Live Sales"}/></h3><p><DashboardText value={"Service hours, not production credits."}/></p><a className="ghost" href="/live-sales-credits"><DashboardText value={"Live plans"}/></a></article>
          <article className="card"><h3><DashboardText value={"Drone"}/></h3><p><DashboardText value={"One-time location and satellite packs."}/></p><a className="ghost" href="/drone-credits"><DashboardText value={"Drone packs"}/></a></article>
        </div>
      </div>
    </main>
  );
}
