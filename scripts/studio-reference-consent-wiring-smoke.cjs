const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {studioConversationClientScript}=load("src/lib/studio-agent/conversation-client.ts");
new Function(studioConversationClientScript);
const route=fs.readFileSync("src/app/api/studio/video-reference-reservation/route.ts","utf8");
for(const s of ["confirmReferenceTransfer:z.literal(true)","studio_video_resolve_reference","studio_video_reserve_reference","p.referencePlanHash!==plan.planHash","CRELAVO_STUDIO_VIDEO_REFERENCE_TARIFF_VERIFIED","CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID"])assert(route.includes(s),s);
for(const s of ["videoReferencePilot","!referenceSelectionCount&&models.some","confirmReferenceTransfer:true","referenceRevision===rev","h.referenceBound===true","referenceStage==='review'"])assert(studioConversationClientScript.includes(s),s);
console.log("PASS: reference quote and consent wiring, text/reference separation, parent script syntax; browser acceptance pending.");
