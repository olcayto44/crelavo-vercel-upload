import {customerVideoReadEnabled} from "@/lib/studio-agent/customer-video-config";
import {liveVideoEnabled} from "@/lib/studio-agent/video-live-config";
import { StudioConversationFrame } from "@/components/StudioConversationFrame";
import { studioCategoryConfiguration } from "../../studio-design-test/category-config";
import { studioViewTemplate, studioViewController } from "@/lib/studio-agent/studio-view";
import { studioConversationClientScript } from "@/lib/studio-agent/conversation-client";
import { getCategoryContract } from "@/lib/studio-agent/requirements";
import { videoModels } from "@/lib/studio-agent/central-video-policy";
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
    mediaDeliveryPilot: process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/studio-live-video-settings-20261129"&&process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.STUDIO_MEDIA_DELIVERY_TEST_ENABLED==="1",
    videoLivePilot: liveVideoEnabled() || customerVideoReadEnabled(),
    videoReservationPilot: liveVideoEnabled() || customerVideoReadEnabled() || process.env.VERCEL_ENV==='preview'&&process.env.NEXT_PUBLIC_SUPABASE_URL==='https://bwzxdxqgrgbsvndinmrv.supabase.co'&&process.env.CRELAVO_STUDIO_VIDEO_RESERVATION_TEST_ENABLED==='1'&&process.env.CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED==='1',
    videoReferencePilot: process.env.VERCEL_ENV==='preview'&&process.env.NEXT_PUBLIC_SUPABASE_URL==='https://bwzxdxqgrgbsvndinmrv.supabase.co'&&process.env.CRELAVO_STUDIO_VIDEO_REFERENCE_TEST_ENABLED==='1'&&process.env.CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED==='1'&&process.env.CRELAVO_STUDIO_VIDEO_RESERVATION_TEST_ENABLED==='1',
    videoModels: videoModels.map(({id,label,provider,resolution,durations,aspects,quoteReady,audioVerified})=>({id,label,provider,resolution,durations,aspects,quoteReady,audioVerified})),
    videoPacks: (getCategory("video")?.packs||[]).filter(p=>typeof p.credits==="number").map(({id,label,credits})=>({id,label,credits})),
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
