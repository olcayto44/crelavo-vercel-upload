import { hasProviderEnv, providerEnvNames } from "@/lib/providers/env";

export type MusicProviderRoute = {
  primary: "stable-audio" | "mubert" | "manual";
  fallback: "mubert" | "manual";
  ready: boolean;
  credentialConfigured: boolean;
  generationVerified: false;
  automaticFallbackAllowed: false;
  costGuard: {
    estimatedCredits: number;
    maxCreditsBeforeReview: number;
    policy: string;
  };
  requiredEnv: Record<string, string[]>;
  nextSteps: string[];
};

function numericEnv(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function buildMusicProviderRoute(): MusicProviderRoute {
  const stableReady = hasProviderEnv("stableAudio") || hasProviderEnv("stability");
  const mubertReady = hasProviderEnv("mubert");
  const estimatedCredits = numericEnv("MUSIC_GENERATION_ESTIMATED_CREDITS", 350);
  const maxCreditsBeforeReview = numericEnv("MUSIC_GENERATION_REVIEW_CREDIT_LIMIT", 1200);
  return {
    primary: stableReady ? "stable-audio" : mubertReady ? "mubert" : "manual",
    fallback: mubertReady ? "mubert" : "manual",
    ready: false,
    credentialConfigured: stableReady || mubertReady,
    generationVerified: false,
    automaticFallbackAllowed: false,
    costGuard: {
      estimatedCredits,
      maxCreditsBeforeReview,
      policy: "Credential availability is not generation readiness. Generated instrumental audio requires an explicitly approved provider, tariff, rights, reservation and verified result. Never automatically retry on a second provider."
    },
    requiredEnv: {
      stableAudio: ["STABLE_AUDIO_API_KEY or STABILITY_API_KEY", ...providerEnvNames("stableAudio")],
      mubert: providerEnvNames("mubert")
    },
    nextSteps: stableReady
      ? ["Verify Stable Audio instrumental generation in isolation; do not claim full vocal song generation", "Measure duration/cost after generation", "Store only reviewed provider receipt and private artifact metadata"]
      : mubertReady
        ? ["Verify Mubert separately before any explicitly approved routing", "Keep Stable Audio marked as primary target", "Store provider response in production output_json"]
        : ["Keep music as manual licensed fallback", "Do not promise generated music until one API provider is ready"]
  };
}
