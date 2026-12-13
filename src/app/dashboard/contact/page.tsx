import {DashboardText} from "@/components/DashboardLanguage";
import { DashboardAccountStyles } from "@/components/DashboardAccountStyles";
import { DashboardFooter } from "@/components/DashboardFooter";

export default function DashboardContactPage() {
  return (
    <main className="cdx-full-page">
      <DashboardAccountStyles footer={<DashboardFooter />}>
        

        <nav className="cdx-account" aria-label="Account">
          <a href="/dashboard/settings"><DashboardText value={"Settings"}/></a>
          <a className="is-active" href="/dashboard/contact"><DashboardText value={"Contact"}/></a>
        </nav>

        <div className="cdx-chip"><DashboardText value={"Contact"}/></div>
        <h1><DashboardText value={"Contact Crelavo"}/></h1>
        <p className="cdx-lead"><DashboardText value={"Choose the fastest path for an active production, account help, or a new brief."}/></p>

        <div className="cdx-grid-3">
          <article className="cdx-card">
            <h2><DashboardText value={"Production support"}/></h2>
            <p><DashboardText value={"Active productions, delivery questions, revision status, provider failures, or refund review."}/></p>
            <a className="cdx-btn" href="/dashboard/productions"><DashboardText value={"Open productions"}/></a>
          </article>
          <article className="cdx-card">
            <h2><DashboardText value={"Account and credit help"}/></h2>
            <p><DashboardText value={"Credit balance, package selection, billing, and account checks."}/></p>
            <a className="cdx-btn" href="/dashboard/credits"><DashboardText value={"Open credits"}/></a>
          </article>
          <article className="cdx-card">
            <h2><DashboardText value={"New production brief"}/></h2>
            <p><DashboardText value={"Start a reviewed brief for sites, apps, campaigns, video, voice, or brand kits."}/></p>
            <a className="cdx-btn" href="/dashboard/create?type=AI%20Video&category=video"><DashboardText value={"Start production"}/></a>
          </article>
        </div>

        <aside className="cdx-note">
          <h2><DashboardText value={"Direct support details"}/></h2>
          <p><DashboardText value={"Keep requests in the dashboard so production IDs, credits and delivery context stay together."}/></p>
          <div className="cdx-split">
            <div>
              <h3><DashboardText value={"Email"}/></h3>
              <p>support@crelavo.com</p>
            </div>
            <div>
              <h3><DashboardText value={"Response priority"}/></h3>
              <p><DashboardText value={"Active production issues, delivery blockers, and account access first."}/></p>
            </div>
          </div>
        </aside>
      </DashboardAccountStyles>
    </main>
  );
}
