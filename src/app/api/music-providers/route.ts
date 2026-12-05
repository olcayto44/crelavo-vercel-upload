import { adminRequiredResponse, isAdminRequest } from "@/lib/admin-guard";
import { buildMusicProviderRoute } from "@/lib/music-provider-routing";
import { getMubertAccount, getStableAudioAccount } from "@/lib/providers/music";
import { hasProviderEnv, providerEnvNames } from "@/lib/providers/env";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return adminRequiredResponse();
  const provider = new URL(request.url).searchParams.get("provider") || "stable-audio";
  const readiness = {
    primary: "stable-audio",
    secondary: "mubert",
    stableAudioReady: false,
    mubertReady: false,
    stableAudioCredentialConfigured: hasProviderEnv("stableAudio") || hasProviderEnv("stability"),
    mubertCredentialConfigured: hasProviderEnv("mubert"),
    generationVerified: false,
    automaticFallbackAllowed: false,
    required: { stableAudio: ["STABLE_AUDIO_API_KEY or STABILITY_API_KEY"], mubert: providerEnvNames("mubert") },
    guard: "admin_only_music_provider_readiness",
    route: buildMusicProviderRoute()
  };
  if (!["stable-audio", "mubert", "summary"].includes(provider)) return Response.json({ error: "provider must be stable-audio, mubert or summary.", readiness }, { status: 400 });
  if (provider === "summary") return Response.json({ provider, readiness });
  try {
    if (provider === "mubert") await getMubertAccount(); else await getStableAudioAccount();
    return Response.json({provider,readiness,accountEndpointAccessible:true,generationVerified:false},{headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    return Response.json({ provider, error: "Music provider account check could not be verified.", generationVerified:false }, { status: 503, headers:{"Cache-Control":"no-store"} });
  }
}
