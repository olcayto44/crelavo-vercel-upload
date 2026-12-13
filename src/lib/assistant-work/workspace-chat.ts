export type WorkspaceMessage = { role: "user" | "assistant"; content: string };
export function normalizeWorkspaceMessages(value: unknown): WorkspaceMessage[] {
  return (Array.isArray(value) ? value : []).filter((item) => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string" && item.content.trim()).slice(-30).map((item) => ({ role: item.role, content: item.content.slice(0, 6000) }));
}
export function resolveWorkspaceCategory(category: string, type: string, prompt: string) {
  const current = category.trim().toLowerCase();
  if (current && current !== "general") return current;
  if (/^website$/i.test(type.trim())) return "website";
  if (type.trim() && !/^general$/i.test(type.trim())) return current;
  const text = prompt.toLowerCase();
  const website = /web\s*sitesi|web\s*site|website|landing\s*page|\bsite(?:si|sini|sinin|yi|nin)?\b/.test(text);
  const request = /\byap\b|\bkur\b|oluştur|olustur|kurmak|kuralım|kuralim|tasarla|hazırla|hazirla|istiyorum|ihtiyac|lazım|lazim|yapalım|yapalim|yapmak|create|build|make|design|want|need/.test(text);
  const rejected = /(?:web\s*sitesi|website|site)\s+(?:istemiyorum|yapma|oluşturma|olusturma)|(?:do not|dont|don.t)\s+(?:build|create|make)\s+(?:a\s+)?(?:website|site)/.test(text);
  const media = /(?:tanıtım|tanitim|reklam|promo|promotional)\s+(?:video|film)|(?:video|trailer|fragman)\s+(?:hazırla|hazirla|oluştur|olustur|üret|uret|istiyorum)/.test(text);
  const directSiteRequest = /(?:web\s*sitesi|website|\bsite(?:si|sini|yi)?)\s+(?:oluştur|olustur|kur|tasarla|hazırla|hazirla|yap)|(?:build|create|design|make)\s+(?:a\s+)?(?:website|site)/.test(text);
  return website && request && !rejected && (!media || directSiteRequest) ? "website" : current;
}

export type StudioHandoff="website_builder"|"video_quote"|"video_editor"|"image_editor"|"image_quote"|"spoken_quote"|"planning_only";
export function studioHandoff(category:string):StudioHandoff {
  switch(category){
    case "website":return "website_builder";
    case "video":case "documentary":case "animation":case "music_video":case "drama":case "cinematic_video":case "anime_short_film":case "drone_video":case "stickman_animation":case "studio":return "video_quote";
    case "video_tools":case "video_clipping":return "video_editor";
    case "image":case "brand_kit":return "image_quote";
    case "campaign":return "video_quote";
    case "avatar":case "talking_video":case "voice_clone":return "spoken_quote";
    case "visual_clone":case "virtual_model_studio":return "image_editor";
    default:return "planning_only";
  }
}
// Static application facts, not live provider authorization. The assistant cannot
// manufacture a route or override the existing explicit credit quote/approval.
export function workspaceHandoffInstruction(category:string){
  switch(studioHandoff(category)){
    case "website_builder":return "Website Builder supports static website preview and source ZIP. Paid generation is subject to server release, package and approval checks; hosting, backend and checkout are not promised.";
    case "video_quote":return (category==="music_video"?"The separate MiniMax Music song quote panel supports one original MP3 from user-provided lyrics and style; server availability and explicit credit approval required. It is separate from video generation. ":"")+(category==="campaign"?"Campaign workspace supports individual short video scenes and FLUX illustrations, plus a separate Campaign Starter ZIP of owned, previously paid media and customer-provided advertising copy and calendar. It is not scraping a product URL or publishing a campaign. ":"")+"Use the shared short-scene Video production plan for editable text-to-video quotes: MAGI-2 4s 1080p, Wan 2.2 Turbo 5s 480p 16:9, Runway only the settings shown in its quote panel. Never invent availability, pricing, reference upload or a longer duration; server quote and explicit confirmation are required. In a specialized category, this generates a single short illustrative scene, not a complete documentary, film, song, geographically verified satellite footage, or persistent character. The video library is shared across these categories.";
    case "video_editor":return "Open the video editor to import the source and choose the supported edit or clip tool. Local export and each paid tool have separate conditions; do not claim audio analysis, a cut, a render, or paid availability before confirmation.";
    case "spoken_quote":return category==="voice_clone"?"Use the separate voice quote for one ElevenLabs preset narration MP3 or HeyGen instant-clone WAV from an owned, explicitly authorized reference. No persistent clone ID or provider readiness is promised. Server quote and explicit approval required.":"Use the separate avatar quote for one HeyGen 1080p talking avatar clip from an owned, authorized character image and 2–8 seconds of audio. No identity training, full avatar package or activation is promised. Server quote and explicit approval required.";
    case "image_quote":return (category==="brand_kit"?"Brand Kit workspace supports a standalone concept illustration and a separate custom geometric wordmark ZIP with PNG/SVG logos, palette, typography, icon, banner and guidelines; not a finished brand kit for trademark clearance, identity research or a custom illustrated symbol. ":"")+"Use the FLUX image quote panel for one 1024x1024 text-to-image PNG, subject to server availability and explicit credit approval. No image-reference transfer, logo pack or character cloning is promised. Local image editing is separate.";
    case "image_editor":return "The separate local image editor supports importing, cropping, rotation, color adjustments and PNG export. It is not a verified AI image-generation or identity-training connection. Do not substitute a local edit for the requested AI generation.";
    default:return "This category has planning assistance but no verified production handoff in this chat. Provide a useful plan and explain the limitation. Do not redirect the customer to another category or pretend to render.";
  }
}
