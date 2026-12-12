import { optionalEnv, requireProviderEnv } from "./env";

function baseUrl() {
  return optionalEnv("HEYGEN_BASE_URL") || "https://api.heygen.com";
}

function apiKey() {
  return requireProviderEnv("heygen");
}

async function heygenJson<T>(path: string, init?: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(`${baseUrl()}${path}`, {
      ...init,
      signal: init?.signal ?? controller.signal,
      headers: {
        "X-Api-Key": apiKey(),
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(init?.headers || {})
      }
    });

    if (!response.ok) throw new Error(`HeyGen request failed: ${response.status} ${await response.text()}`);
    return response.json() as Promise<T>;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("HeyGen request timed out after 60 seconds.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getHeyGenAvatars() {
  const result=await heygenJson<{data:Record<string,unknown>[];has_more?:boolean;next_token?:string|null}>("/v3/avatars/looks?limit=50&ownership=public");
  if(!Array.isArray(result.data))throw Error("HeyGen avatar catalog response is unconfirmed.");
  // Preserve the existing consumer shape; v3 look IDs, not group IDs, are render IDs.
  return {data:{avatars:result.data.filter(row=>typeof row.id==="string"&&!!row.id).map(row=>({...row,avatar_id:row.id,avatar_name:row.name,preview_image_url:row.preview_image_url,preview_video_url:row.preview_video_url})),talking_photos:[]},has_more:result.has_more,next_token:result.next_token};
}

export async function getHeyGenVoices() {
  const result=await heygenJson<{data:Record<string,unknown>[];has_more?:boolean;next_token?:string|null}>("/v3/voices?limit=50");
  if(!Array.isArray(result.data))throw Error("HeyGen voice catalog response is unconfirmed.");
  return {data:{voices:result.data.filter(row=>typeof row.id==="string"&&!!row.id).map(row=>({...row,voice_id:row.id,display_name:row.name}))},has_more:result.has_more,next_token:result.next_token};
}

export async function getHeyGenVoicesV3(input?: { limit?: number; token?: string }) {
  const params = new URLSearchParams();
  if (input?.limit) params.set("limit", String(input.limit));
  if (input?.token) params.set("token", input.token);
  const query = params.toString();
  return heygenJson(`/v3/voices${query ? `?${query}` : ""}`);
}

export async function getHeyGenVideoStatus(videoId: string) {
  return heygenJson(`/v3/videos/${encodeURIComponent(videoId)}`);
}

export async function createHeyGenTalkingVideo(input: Record<string, unknown>) {
  return heygenJson("/v2/video/generate", { method: "POST", body: JSON.stringify(input) });
}

export type HeyGenVideoAgentAsset =
  | { type: "url"; url: string }
  | { type: "asset_id"; asset_id: string };

export type CreateHeyGenVideoAgentInput = {
  prompt: string;
  mode?: "generate" | "chat";
  avatar_id?: string | null;
  voice_id?: string | null;
  style_id?: string | null;
  brand_kit_id?: string | null;
  orientation?: "portrait" | "landscape" | null;
  files?: HeyGenVideoAgentAsset[] | null;
  callback_url?: string | null;
  callback_id?: string | null;
  incognito_mode?: boolean;
  include_narrator?: boolean;
  include_voice?: boolean;
  scene_type?: "b_roll" | "a_roll" | string;
  clips?: Record<string, unknown>[] | null;
  blueprint?: Record<string, unknown> | null;
};

export type HeyGenAgentArtifact = {
  id: string;
  provider: "heygen";
  providerResourceId: string;
  type: "blueprint" | "image" | "video" | "audio" | "file" | "message";
  title: string;
  status: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  description?: string;
  createdAt?: string;
  raw?: unknown;
};

function firstString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function firstHttpsUrl(value: unknown): string {
  if (typeof value === "string") {
    const direct = value.trim();
    if (/^https?:\/\//i.test(direct)) return direct;
    return direct.match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? "";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = firstHttpsUrl(item);
      if (found) return found;
    }
    return "";
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["captioned_video_url", "captionedVideoUrl", "video_url", "videoUrl", "download_url", "downloadUrl", "preview_url", "previewUrl", "url", "src", "file", "files", "output", "result", "data", "thumbnail_url", "thumbnailUrl"]) {
      const found = firstHttpsUrl(record[key]);
      if (found) return found;
    }
  }
  return "";
}

function inferArtifactType(record: Record<string, unknown>, id: string, url: string): HeyGenAgentArtifact["type"] {
  const signal = `${id} ${firstString(record, ["type", "resource_type", "resourceType", "kind", "mime_type", "mimeType"])} ${url}`.toLowerCase();
  if (/video|\.mp4|\.mov|\.webm/.test(signal)) return "video";
  if (/image|avatar|poster|thumbnail|\.png|\.jpe?g|\.webp|\.gif/.test(signal)) return "image";
  if (/audio|voice|\.mp3|\.wav|\.m4a|\.aac/.test(signal)) return "audio";
  if (/draft|blueprint|storyboard|plan|script/.test(signal)) return "blueprint";
  if (/message|assistant|chat/.test(signal)) return "message";
  return url ? "file" : "message";
}

function artifactStatus(record: Record<string, unknown>) {
  return firstString(record, ["status", "state", "resource_status", "resourceStatus", "video_status", "videoStatus"]) || "available";
}

function walkObjects(value: unknown, visit: (record: Record<string, unknown>) => void, seen = new WeakSet<object>()) {
  if (!value || typeof value !== "object") return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) walkObjects(item, visit, seen);
    return;
  }
  const record = value as Record<string, unknown>;
  visit(record);
  for (const nested of Object.values(record)) walkObjects(nested, visit, seen);
}

function resourceIdsFrom(record: Record<string, unknown>) {
  const values = record.resource_ids ?? record.resourceIds ?? record.resources;
  if (!Array.isArray(values)) return [];
  return values
    .map((value) => typeof value === "string" || typeof value === "number" ? String(value).trim() : "")
    .filter(Boolean);
}

function inferResourceIdType(id: string): HeyGenAgentArtifact["type"] {
  const normalized = id.toLowerCase();
  if (/^video_/.test(normalized)) return "video";
  if (/^image_/.test(normalized)) return "image";
  if (/^audio_/.test(normalized)) return "audio";
  if (/^draft_|^blueprint_/.test(normalized)) return "blueprint";
  return "file";
}

function upsertArtifact(byId: Map<string, HeyGenAgentArtifact>, artifact: HeyGenAgentArtifact) {
  const previous = byId.get(artifact.providerResourceId);
  if (!previous || (!previous.previewUrl && artifact.previewUrl) || (previous.type !== "video" && artifact.type === "video") || String(previous.createdAt ?? "") < String(artifact.createdAt ?? "")) byId.set(artifact.providerResourceId, artifact);
}

export function normalizeHeyGenVideoAgentArtifacts(sessionPayload: unknown): HeyGenAgentArtifact[] {
  const byId = new Map<string, HeyGenAgentArtifact>();
  walkObjects(sessionPayload, (record) => {
    const resourceIds = resourceIdsFrom(record);
    for (const resourceId of resourceIds) {
      const type = inferResourceIdType(resourceId);
      upsertArtifact(byId, {
        id: resourceId,
        provider: "heygen",
        providerResourceId: resourceId,
        type,
        title: firstString(record, ["title", "name", "label"]) || (type === "video" ? "HeyGen video" : type === "image" ? "HeyGen visual" : type === "blueprint" ? "HeyGen blueprint" : "HeyGen artifact"),
        status: artifactStatus(record),
        description: firstString(record, ["description", "text", "content", "message"]),
        createdAt: firstString(record, ["created_at", "createdAt", "updated_at", "updatedAt"]),
        raw: record
      });
    }

    const providerResourceId = firstString(record, ["resource_id", "resourceId", "asset_id", "assetId", "video_id", "videoId", "id"]);
    const url = firstHttpsUrl(record);
    const hasResourceSignal = Boolean(providerResourceId && (/^(video|image|audio|draft|resource|asset|file|message)_/i.test(providerResourceId) || url || record.resource_id || record.resourceId || record.video_id || record.videoId));
    if (!hasResourceSignal) return;
    const type = inferArtifactType(record, providerResourceId, url);
    const title = firstString(record, ["title", "name", "label"]) || (type === "video" ? "HeyGen video" : type === "image" ? "HeyGen visual" : type === "blueprint" ? "HeyGen blueprint" : "HeyGen artifact");
    const thumbnailUrl = firstHttpsUrl(record.thumbnail_url ?? record.thumbnailUrl ?? record.cover_url ?? record.coverUrl);
    upsertArtifact(byId, {
      id: providerResourceId,
      provider: "heygen",
      providerResourceId,
      type,
      title,
      status: artifactStatus(record),
      previewUrl: type === "video" || type === "image" || type === "audio" || type === "file" ? url || undefined : undefined,
      thumbnailUrl: thumbnailUrl || undefined,
      description: firstString(record, ["description", "text", "content", "message"]),
      createdAt: firstString(record, ["created_at", "createdAt", "updated_at", "updatedAt"]),
      raw: record
    });
  });
  return Array.from(byId.values()).sort((a, b) => String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")) || a.id.localeCompare(b.id));
}

export function latestHeyGenVideoArtifact(artifacts: HeyGenAgentArtifact[]) {
  const videos = artifacts.filter((artifact) => artifact.type === "video");
  return videos[videos.length - 1] ?? null;
}

export async function createHeyGenVideoAgentSession(input: CreateHeyGenVideoAgentInput) {
  return heygenJson("/v3/video-agents", {
    method: "POST",
    body: JSON.stringify({ mode: "generate", incognito_mode: true, ...input })
  });
}

export async function getHeyGenVideoAgentSession(sessionId: string) {
  return heygenJson(`/v3/video-agents/${encodeURIComponent(sessionId)}`);
}

export async function getHeyGenV3Video(videoId: string) {
  return heygenJson(`/v3/videos/${encodeURIComponent(videoId)}`);
}

export async function searchHeyGenSounds(input: { query: string; type?: "music" | "sound_effects"; limit?: number; token?: string }) {
  const params = new URLSearchParams();
  params.set("query", input.query || "upbeat electronic");
  params.set("type", input.type || "music");
  params.set("limit", String(Math.min(50, Math.max(1, input.limit ?? 20))));
  if (input.token) params.set("token", input.token);
  return heygenJson(`/v3/audio/sounds?${params.toString()}`);
}

export async function listHeyGenVideoAgentStyles(input?: { tag?: string; limit?: number; token?: string }) {
  const params = new URLSearchParams();
  if (input?.tag) params.set("tag", input.tag);
  if (input?.limit) params.set("limit", String(input.limit));
  if (input?.token) params.set("token", input.token);
  const query = params.toString();
  return heygenJson(`/v3/video-agents/styles${query ? `?${query}` : ""}`);
}

export async function listHeyGenAvatarLooks(input?: { group_id?: string; avatar_type?: "studio_avatar" | "digital_twin" | "photo_avatar"; ownership?: "public" | "private"; limit?: number; token?: string }) {
  const params = new URLSearchParams();
  if (input?.group_id) params.set("group_id", input.group_id);
  if (input?.avatar_type) params.set("avatar_type", input.avatar_type);
  if (input?.ownership) params.set("ownership", input.ownership);
  if (input?.limit) params.set("limit", String(input.limit));
  if (input?.token) params.set("token", input.token);
  const query = params.toString();
  return heygenJson(`/v3/avatars/looks${query ? `?${query}` : ""}`);
}

function firstPaginationToken(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as Record<string, unknown>;
  const direct = firstString(record, ["next_token", "nextToken", "next_page_token", "nextPageToken", "token"]);
  if (direct) return direct;
  for (const key of ["data", "result", "pagination", "page", "meta"]) {
    const nested = record[key];
    if (nested && typeof nested === "object") {
      const found = firstPaginationToken(nested);
      if (found) return found;
    }
  }
  return "";
}

export async function listHeyGenAvatarLooksExpanded(input?: { limit?: number }) {
  const limit = Math.min(50, Math.max(1, input?.limit ?? 50));
  const combos: Array<{ ownership?: "public" | "private"; avatar_type?: "studio_avatar" | "digital_twin" | "photo_avatar" }> = [
    {},
    { ownership: "public" },
    { ownership: "private" },
    { avatar_type: "studio_avatar" },
    { avatar_type: "digital_twin" },
    { avatar_type: "photo_avatar" },
    { ownership: "public", avatar_type: "studio_avatar" },
    { ownership: "private", avatar_type: "studio_avatar" }
  ];
  const fetchCombo = async (combo: { ownership?: "public" | "private"; avatar_type?: "studio_avatar" | "digital_twin" | "photo_avatar" }) => {
    const pages: unknown[] = [];
    let token = "";
    for (let page = 0; page < 2; page += 1) {
      try {
        const result = await listHeyGenAvatarLooks({ ...combo, limit, token: token || undefined });
        pages.push({ query: combo, page, result });
        const next = firstPaginationToken(result);
        if (!next || next === token) break;
        token = next;
      } catch (error) {
        pages.push({ query: combo, page, error: error instanceof Error ? error.message : "Avatar look request failed" });
        break;
      }
    }
    return pages;
  };
  const settled = await Promise.allSettled(combos.map(fetchCombo));
  const responses = settled.flatMap((item, index) => item.status === "fulfilled" ? item.value : [{ query: combos[index], error: item.reason instanceof Error ? item.reason.message : "Avatar look request failed" }]);
  return { expanded: true, responses };
}
