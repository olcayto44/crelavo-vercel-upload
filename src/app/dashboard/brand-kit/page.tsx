import {DashboardText} from "@/components/DashboardLanguage";
import { BrandKitPanel } from "@/components/BrandKitPanel";
import { DashboardToolLayout } from "@/components/DashboardToolLayout";

export default function BrandKitPage() {
  return (
    <DashboardToolLayout id="brand-kit" fullBleed>
      <span className="badge"><DashboardText value={"Brand kit planning"}/></span>
      <h1><DashboardText value={"Brand assets for production templates"}/></h1>
      <p className="lead"><DashboardText value={"Collect logo, color, font and brand direction so videos, websites, ads and social export packs can reuse the same visual identity."}/></p>
      <div className="btns"><a className="btn btn-out" href="/dashboard/studio?category=brand_kit"><DashboardText value={"Start brand production"}/></a></div>
      <BrandKitPanel />
    </DashboardToolLayout>
  );
}
