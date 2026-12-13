import type { Metadata } from "next";
import { DashboardNavigation, DashboardLanguageProvider } from "@/components/DashboardLanguage";
import "./dashboard-unified.css";
import { RequireFreeAccount } from "@/components/auth/RequireFreeAccount";

export const metadata: Metadata = {
  title: "Crelavo Dashboard",
  description: "Production, credits, billing and post-launch tools.",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true
    }
  }
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <RequireFreeAccount><DashboardLanguageProvider><DashboardNavigation/>{children}</DashboardLanguageProvider></RequireFreeAccount>;
}
