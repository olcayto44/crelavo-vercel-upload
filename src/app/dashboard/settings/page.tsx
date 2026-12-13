import {DashboardText} from "@/components/DashboardLanguage";
import { DashboardAdvertisingPreferences } from "@/components/SettingsAccountPanel";
import { DashboardAccountStyles } from "@/components/DashboardAccountStyles";
import { DashboardFooter } from "@/components/DashboardFooter";
import { SettingsAccountPanel } from "@/components/SettingsAccountPanel";

export default function SettingsPage() {
  return (
    <main className="cdx-full-page">
      <DashboardAccountStyles footer={<DashboardFooter />}>
        

        <nav className="cdx-account" aria-label="Account">
          <a className="is-active" href="/dashboard/settings"><DashboardText value={"Settings"}/></a>
          <a href="/dashboard/contact"><DashboardText value={"Contact"}/></a>
        </nav>

        <div className="cdx-chip"><DashboardText value={"Settings"}/></div>
        <h1><DashboardText value={"Account and production settings"}/></h1>
        <p className="cdx-lead"><DashboardText value={"Brand, production, credits and support from one place. Email, password, 2FA, language, notifications and team stay on this page."}/></p>

        <div className="cdx-grid">
          <article className="cdx-card">
            <h2><DashboardText value={"Brand defaults"}/></h2>
            <p><DashboardText value={"Keep logo, colors and font notes ready for videos, sites, ads and social export."}/></p>
            <a className="cdx-btn" href="/dashboard/brand-kit"><DashboardText value={"Open brand kit"}/></a>
          </article>
          <article className="cdx-card">
            <h2><DashboardText value={"Production defaults"}/></h2>
            <p><DashboardText value={"Start a new production with quality, format and credits visible before you confirm."}/></p>
            <a className="cdx-btn" href="/dashboard/create?type=AI%20Video&category=video"><DashboardText value={"Open production studio"}/></a>
          </article>
          <article className="cdx-card">
            <h2><DashboardText value={"Credits and billing"}/></h2>
            <p><DashboardText value={"Review credit balance, subscriptions and top-ups."}/></p>
            <a className="cdx-btn" href="/dashboard/credits"><DashboardText value={"Open credits"}/></a>
          </article>
          <article className="cdx-card">
            <h2><DashboardText value={"Support"}/></h2>
            <p><DashboardText value={"Use contact when account, billing or delivery should stay connected."}/></p>
            <a className="cdx-btn" href="/dashboard/contact"><DashboardText value={"Contact support"}/></a>
          </article>
        </div>

        <SettingsAccountPanel />
        <DashboardAdvertisingPreferences />
      </DashboardAccountStyles>
    </main>
  );
}
