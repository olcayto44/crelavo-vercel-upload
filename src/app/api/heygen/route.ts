import { getHeyGenVoicesV3, listHeyGenAvatarLooks, listHeyGenVideoAgentStyles, searchHeyGenSounds } from "@/lib/providers/heygen";
import { bearerTokenFromRequest, supabaseAdmin } from "@/lib/supabase";
import {publicHeyGenVoices} from "@/lib/heygen-public-catalogue";

async function requireSession(request: Request) {
  const token = bearerTokenFromRequest(request);
  if (!token) return Response.json({ error: "Authenticated session is required." }, { status: 401 });
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) return Response.json({ error: "Authenticated session is required." }, { status: 401 });
  if(!(data.user.email_confirmed_at||data.user.confirmed_at))return Response.json({error:"Verified email required."},{status:403});
  return null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "readiness";

  try {
    if (action === "readiness") return Response.json({ ok: true });
    const publicStatusActions = new Set(["brand_avatar_proxy"]);
    if (!publicStatusActions.has(action)) {
      const denied = await requireSession(request);
      if (denied) return denied;
    }
if (action === "brand_avatar_proxy") {
  const directUrl = "https://files2.heygen.ai/aws_pacific/avatar_tmp/7d64cde279b94a299de0eb0a02ea72e4/v05da9514522743039a8c4e8b76c19522/b0578cda37b142c3bcc882bb97efec8d.mp4?response-content-disposition=attachment%3B+filename%2A%3DUTF-8%27%27Crelavo%2520Brand%2520Face%2520-%2520Digital%2520Solution%2520Expert.mp4%3B&x-s=vp&Expires=1787416123&Signature=NYYNfFkNxyNB5OYfOFvmr7f8oqL~4wXHRcpdprqO1zORRpu4tCVJftvmYPNOrc6iqbEiG0xgMGeTuediqqkTjcmgvj9fRHDFMeOQchyb1F4lr0yzo8JGlQUKGOcPSf4fjVg3tempXA10pNUYrXT3bbUrcmhXPieBpzLCRrj4nMwjAG18OupY6WjvcLNYnvp5arzUKaLkBN5zfstwjmO8bWYRUoftdWCiy-Odq~AINifnRmIuxnfHZL1NYlmYDh99EoKKW~ZxkbTp7cFiwyRIjO~hdZUwjGSO~cSC-14GyW~VHe1yIMIRdTbDowX-Qtg96Vrl3TVzmGtuLYDLsb14ql__&Key-Pair-Id=K38HBHX5LX3X2H";
  const videoResponse = await fetch(directUrl, { cache: "no-store" });
  if (!videoResponse.ok || !videoResponse.body) return Response.json({ error: "Brand avatar video fetch failed." }, { status: 502 });
  return new Response(videoResponse.body, {
    headers: {
      "Content-Type": videoResponse.headers.get("content-type") || "video/mp4",
      "Cache-Control": "no-store, max-age=0"
    }
  });
}
    if(action==="voices"){
      if(url.searchParams.has("type")&&url.searchParams.get("type")!=="public")return Response.json({error:"Private voices require owner-bound permission."},{status:403});
      const limit=Math.min(50,Math.max(1,Math.floor(Number(url.searchParams.get("limit"))||50)));
      const token=url.searchParams.get("token")||undefined;
      if(token&&token.length>512)return Response.json({error:"Invalid pagination token."},{status:400});
      const result=publicHeyGenVoices(await getHeyGenVoicesV3({type:"public",limit,token}),"public");
      return Response.json({action:"voices",result},{headers:{"Cache-Control":"no-store"}});
    }
    if(action==="avatar_looks"||action==="looks"||action==="avatars"){
      const limit=Math.min(50,Math.max(1,Math.floor(Number(url.searchParams.get("limit"))||50)));
      const token=url.searchParams.get("token")||undefined;
      if(token&&token.length>512)return Response.json({error:"Invalid pagination token."},{status:400});
      const avatar_type=url.searchParams.get("avatar_type");
      if(avatar_type&&!["studio_avatar","digital_twin","photo_avatar"].includes(avatar_type))return Response.json({error:"Invalid avatar type."},{status:400});
      if(url.searchParams.get("ownership")==="private"||url.searchParams.has("group_id"))return Response.json({error:"Private account avatars require an owner-bound project."},{status:403});
      const looks=await listHeyGenAvatarLooks({ownership:"public",limit,token,avatar_type:avatar_type as "studio_avatar"|"digital_twin"|"photo_avatar"|null||undefined});
      return Response.json({action:"avatar_looks",result:{sources:{looks}}},{headers:{"Cache-Control":"no-store"}});
    }
    if (action === "sounds" || action === "music") {
      const query = String(url.searchParams.get("query") || "upbeat electronic").trim() || "upbeat electronic";
      const type = url.searchParams.get("type") === "sound_effects" ? "sound_effects" : "music";
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 20) || 20));
      return Response.json({ action: "sounds", result: await searchHeyGenSounds({ query, type, limit, token: url.searchParams.get("token") || undefined }) });
    }
    if (action === "video_agent_styles" || action === "styles") {
      return Response.json({ action: "video_agent_styles", result: await listHeyGenVideoAgentStyles({ tag: url.searchParams.get("tag") || undefined, limit: Number(url.searchParams.get("limit") || 50) || 50, token: url.searchParams.get("token") || undefined }) });
    }
    if(["video_agent_status","v3_video_status","status"].includes(action))return Response.json({error:"Use the owner-verified central production status route.",code:"heygen_owner_status_required"},{status:403,headers:{"Cache-Control":"no-store"}});
    return Response.json({ error: `Unsupported HeyGen action: ${action}` }, { status: 400 });
  } catch (error) {
    return Response.json({error:"HeyGen catalogue request could not be verified."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}

// The legacy direct bridge bypassed credit reservation and ownership.
export async function POST(request:Request){
 try{
  const denied=await requireSession(request);if(denied)return denied;
  return Response.json({error:"Central production approval and reservation required.",code:"heygen_central_approval_required",chargedCredits:0,dispatchEnabled:false},{status:503,headers:{"Cache-Control":"no-store"}});
 }catch{return Response.json({error:"Session verification unavailable."},{status:503});}
}
