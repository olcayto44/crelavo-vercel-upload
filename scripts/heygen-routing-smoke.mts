import { readFileSync } from "node:fs";
import {
  hasCinematicActionIntent,
  hasMinimaxPresenterIntent,
  isAllowedMinimaxPresenterProvider,
  sanitizeProviderRouteSignal,
  shouldForceMinimaxPresenterProvider
} from "../src/lib/heygen-routing.ts";

function assertEqual(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
}

const ugcWithNegativeGuardrails = `
production_type talking_video package video_premium
Create a natural UGC-style product ad with one AI presenter speaking directly to camera in Turkish.
Selected setup: AI presenter · Video Agent auto edit · Young energetic creator · UGC-style product script · Vertical 9:16 · With presenter · Adult neutral voice
Thumbnail / cover prompt: Vertical 9:16 UGC ad cover. No text, no fake logo.
Avoid / exclusions: Avoid cartoon, anime, stickman, motion graphics-only video, cinematic action, battle scenes, no-presenter b-roll, silent video, Replicate-style generic visual clip, horizontal 16:9 output.
`;

assertEqual(hasMinimaxPresenterIntent(ugcWithNegativeGuardrails), true, "UGC presenter intent survives negative guardrails");
assertEqual(hasCinematicActionIntent(ugcWithNegativeGuardrails), false, "Avoid cinematic action is not positive cinematic action intent");
assertEqual(shouldForceMinimaxPresenterProvider({ productionType: "talking_video", routeSignal: ugcWithNegativeGuardrails }), true, "talking_video requires dedicated presenter provider");
assertEqual(isAllowedMinimaxPresenterProvider("replicate"), false, "replicate is not allowed for presenter delivery");
assertEqual(isAllowedMinimaxPresenterProvider("heygen_video_agent"), true, "Explicit HeyGen Video Agent remains allowed");
assertEqual(isAllowedMinimaxPresenterProvider("minimax"), true, "MiniMax presenter route is allowed");
assertEqual(isAllowedMinimaxPresenterProvider("runway"), false, "Generic Runway cannot be used as presenter fallback");

const sanitized = sanitizeProviderRouteSignal(ugcWithNegativeGuardrails);
for (const forbidden of ["avoid / exclusions", "replicate-style generic", "cinematic action", "no-presenter b-roll", "horizontal 16:9"]) {
  if (sanitized.includes(forbidden)) throw new Error(`sanitized route signal still contains negative guardrail phrase: ${forbidden}`);
}

const realCinematicAction = "Create a cinematic action battle scene with sci-fi melee fighters and no presenter";
assertEqual(hasCinematicActionIntent(realCinematicAction), true, "real cinematic action still routes as cinematic action");
assertEqual(hasMinimaxPresenterIntent(realCinematicAction), false, "real no-presenter action is not HeyGen presenter");

const startRoute = readFileSync("src/app/api/automation/start/route.ts", "utf8");
const statusRoute = readFileSync("src/app/api/automation/status/route.ts", "utf8");
const productionsRoute = readFileSync("src/app/api/productions/route.ts", "utf8");
const workAssistant = readFileSync("src/components/WorkAssistant.tsx", "utf8");
for (const [label, source] of [["automation/start", startRoute], ["automation/status", statusRoute], ["productions", productionsRoute], ["WorkAssistant", workAssistant]] as const) {
  if (!source.includes("@/lib/heygen-routing")) throw new Error(`${label} must import shared HeyGen routing helper`);
}
if (!startRoute.includes("requestMetadata.provider_route") || !startRoute.includes("explicitHeyGenProviderSignal") || !startRoute.includes("startHeyGenTalkingProduction")) {
  throw new Error("Explicit HeyGen path must remain distinct from MiniMax presenter default");
}
if (!startRoute.includes("presenter_route_block") || !startRoute.includes("holdFailedStart(supabase, currentProduction")) {
  throw new Error("Wrong presenter provider must fail closed");
}
if (!statusRoute.includes("quality_gate_blocked_wrong_presenter_provider")) {
  throw new Error("status route must block generic providers for presenter videos");
}
if (!productionsRoute.includes('provider_route: serverMinimaxPresenterIntent ? "minimax"')) {
  throw new Error("production create route must stamp current MiniMax default");
}
if (!productionsRoute.includes("sanitizeProviderRouteSignal(serverRouteText)")) {
  throw new Error("production create route must sanitize route text before no-presenter/motion checks");
}
if (!workAssistant.includes("const routeSafeInput = sanitizeProviderRouteSignal(cleanInput)")) {
  throw new Error("WorkAssistant must sanitize user prompt before presenter/no-presenter routing");
}
if (workAssistant.includes("no presenter motions/i")) {
  throw new Error("WorkAssistant must not treat 'No presenter motions' as no-presenter mode");
}
if (!productionsRoute.includes("!explicitHeyGenProviderRequested && !directLuxuryProductCommercialRoute") || !productionsRoute.includes("!serverMinimaxPresenterIntent && !effectiveAgentProviderRoutePlan.canStartRealProvider")) {
  throw new Error("Explicit provider choice and dedicated provider readiness must stay distinct");
}
console.log("PASS current presenter routing: MiniMax default, explicit HeyGen path, generic fallback block");
