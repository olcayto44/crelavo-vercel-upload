import {magi2Capabilities,magiRatios} from "@/lib/studio-agent/poyo-magi-full-contract";
import { StudioConversationFrame } from "@/components/StudioConversationFrame";
import { studioCategoryConfiguration } from "../../studio-design-test/category-config";
import { studioViewTemplate, studioViewController } from "@/lib/studio-agent/studio-view";
import { studioConversationClientScript } from "@/lib/studio-agent/conversation-client";
import { getCategoryContract } from "@/lib/studio-agent/requirements";
import { getCategory } from "@/lib/crelavo/categoryCatalog";
import {paidWebsiteModuleFeatures} from "@/lib/website-paid-scope";
import {centralWebsiteAdapterEnabled} from "@/lib/studio-agent/production-adapter";
import {websitePaidProductionEnabled} from "@/lib/assistant-work/website-paid-production";

export const dynamic = "force-dynamic";

/** The original Studio V2 layout, recovered from the approved handoff branch. */
export default function StudioProductionPage() {
  const configuration = studioCategoryConfiguration();
  const encode = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
  const b2 = {
    websitePaidReady: websitePaidProductionEnabled(),
    centralWebsiteReady: centralWebsiteAdapterEnabled() && websitePaidProductionEnabled(),
    stagedImageWorkspace: true,
    cloudAssets:process.env.VERCEL_ENV==="production"&&process.env.CRELAVO_ASSET_LIBRARY_ENABLED==="true",
    cloudAssetsPreview:process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/crelavo-premium-v3-20261128",
    magiPlanning:process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/crelavo-premium-v3-20261128"?{...magi2Capabilities,ratios:magiRatios}:null,
    websitePacks: (getCategory("website")?.packs || []).filter(pack => typeof pack.credits === "number").map(pack => ({ id:pack.id, label:pack.label, credits:pack.credits })),
    websiteModuleFeatures: paidWebsiteModuleFeatures,
    mockAllowed: false,
    requirements: Object.fromEntries(configuration.categories.map(c => [c.id, getCategoryContract(c.id).fields])),
    defaults: Object.fromEntries(configuration.categories.map(c => [c.id, getCategoryContract(c.id).defaults])),
  };
  const document = studioViewTemplate.replace("<!--STUDIO_SCRIPT-->", () =>
    '<script type="application/json" id="studio-config">'+encode(configuration)+'</script><script>'+studioViewController+';window.__studioB2='+encode(b2)+';'+studioConversationClientScript+'</script>');
  return <StudioConversationFrame document={document} />;
}
