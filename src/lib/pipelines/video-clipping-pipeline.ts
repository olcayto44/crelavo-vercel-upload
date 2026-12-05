import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveFfmpegPath } from "@/lib/ffmpeg-runtime";
import { createShotstackRender } from "@/lib/providers/shotstack";
import { uploadProviderAsset } from "@/lib/providers/storage";
import { createSubtitleFile } from "@/lib/providers/subtitles";
import type { ProviderJob } from "@/lib/providers/types";
import {sceneProbeFilter,parseClipProbe,planClipWindows,clippingVerticalRequested,clippingVideoArgs} from "@/lib/studio-clipping-scene-plan";

function runFfmpeg(args: string[], timeoutMs = 120000) {
  return new Promise<{ stderr: string }>((resolve, reject) => {
    const ffmpegBinary = resolveFfmpegPath();
    if (!ffmpegBinary) {
      reject(new Error("FFMPEG_RUNTIME_UNAVAILABLE: ffmpeg-static is not present in the deployed server bundle."));
      return;
    }
    execFile(ffmpegBinary, args, { timeout: timeoutMs, maxBuffer: 20 * 1024 * 1024 }, (error, _stdout, stderr) => {
      if (error) {
        reject(new Error(stderr || error.message));
        return;
      }
      resolve({ stderr: String(stderr ?? "") });
    });
  });
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function cleanText(value: unknown, fallback = "") {
  return String(value ?? fallback).replace(/\s+/g, " ").trim() || fallback;
}

async function downloadSourceVideo(sourceVideoUrl: string) {
  const response = await fetch(sourceVideoUrl, { cache: "no-store" });
  if (!response.ok) throw new Error(`Source video download failed: ${response.status} ${await response.text()}`);
  return Buffer.from(await response.arrayBuffer());
}

async function probeSourceVideo(input: { sourcePath: string }) {
  const probe = await runFfmpeg(["-hide_banner","-nostdin","-i",input.sourcePath,"-map","0:v:0","-an","-sn","-dn","-vf",sceneProbeFilter,"-f","null","-"]);
  return parseClipProbe(probe.stderr);
}

async function extractClip(input: { sourcePath: string; outputPath: string; startSeconds: number; durationSeconds: number; vertical:boolean }) {
  const safeStart = Math.max(0, Number(input.startSeconds.toFixed(2)));
  const safeDuration = Math.max(0.01, Math.floor(input.durationSeconds*100)/100);
  await runFfmpeg([
    "-y",
    "-ss",
    String(safeStart),
    "-i",
    input.sourcePath,
    "-t",
    String(safeDuration),
    ...clippingVideoArgs(input.vertical),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "20",
    "-c:a",
    "aac",
    "-movflags",
    "+faststart",
    "-pix_fmt",
    "yuv420p",
    input.outputPath
  ]);
}

export type VideoClippingHighlight = {
  index: number;
  label: string;
  timestampSeconds: number;
  startSeconds: number;
  durationSeconds: number;
  clipUrl: string;
};

export type VideoClippingRunResult = {
  sourceVideoUrl: string;
  sourceDurationSeconds: number;
  requestedClipCount: number;
  sceneCandidates: number[];
  selectedHighlights: VideoClippingHighlight[];
  clipUrls: string[];
  clipDurations: number[];
  subtitleUrl: string;
  renderJob: ProviderJob | null;
};

export async function runVideoClippingPipeline(input: {
  productionId: string;
  title?: unknown;
  prompt?: unknown;
  requestMetadata?: Record<string, unknown>;
  inputJson?: Record<string, unknown>;
  requestedClipCount?: number;
  targetDurationSeconds?: number;
}): Promise<VideoClippingRunResult> {
  const requestMetadata = input.requestMetadata ?? {};
  const inputJson = input.inputJson ?? {};
  const sourceVideoUrl = cleanText(
    requestMetadata.sourceVideoUrl ??
      requestMetadata.source_video_url ??
      requestMetadata.videoUrl ??
      requestMetadata.video_url ??
      inputJson.sourceVideoUrl ??
      inputJson.source_video_url ??
      inputJson.videoUrl ??
      inputJson.video_url ??
      requestMetadata.finalVideoUrl ??
      inputJson.finalVideoUrl ??
      requestMetadata.previewUrl ??
      inputJson.previewUrl ??
      requestMetadata.preview_url ??
      inputJson.preview_url,
    ""
  );

  if (!sourceVideoUrl || !/^https:\/\//i.test(sourceVideoUrl)) {
    throw new Error("video_clipping requires a secure https sourceVideoUrl or video_url in metadata.");
  }

  const title = cleanText(input.title, "Long video clipping");
  const requestedClipCount = Math.max(1, Math.min(10, Math.floor(Number(input.requestedClipCount ?? requestMetadata.requestedClipCount ?? requestMetadata.outputCount ?? inputJson.requestedClipCount ?? inputJson.outputCount ?? 3) || 3)));
  const targetDurationSeconds = Math.max(5, Number(input.targetDurationSeconds ?? requestMetadata.outputDurationSeconds ?? inputJson.outputDurationSeconds ?? requestedClipCount * 6) || requestedClipCount * 6);

  const vertical=clippingVerticalRequested(requestMetadata.aspect ?? requestMetadata.aspectRatio ?? inputJson.aspect ?? inputJson.aspectRatio);
  const workingDir = await mkdtemp(join(tmpdir(), "crelavo-clipping-"));
  const sourcePath = join(workingDir, "source.mp4");

  try {
    await writeFile(sourcePath, await downloadSourceVideo(sourceVideoUrl));
    const probe = await probeSourceVideo({sourcePath});
    const sourceDurationSeconds=probe.duration;
    const sceneCandidates=probe.candidates;
    const windows=planClipWindows(sourceDurationSeconds,requestedClipCount,targetDurationSeconds,sceneCandidates);
    if(!windows.length)throw Error("clip_windows_unavailable");

    const captionLines: string[] = [];
    const selectedHighlights: VideoClippingHighlight[] = [];
    const clipUrls: string[] = [];
    const clipDurations: number[] = [];

    for (let index=0;index<windows.length;index++){
      const window=windows[index],timestampSeconds=window.timestamp,startSeconds=window.start,actualDuration=window.duration;
      const clipPath = join(workingDir, `clip-${index + 1}.mp4`);
      await extractClip({ sourcePath, outputPath: clipPath, startSeconds, durationSeconds: actualDuration,vertical });
      const clipBytes = await readFile(clipPath);
      const clipUrl = await uploadProviderAsset(`${input.productionId}/clip-${index + 1}.mp4`, clipBytes, "video/mp4");
      const label = (window.selection==="scene_change"?"Scene change ":"Timed excerpt ")+(index+1);
      captionLines.push(`${label}.`);
      selectedHighlights.push({ index: index + 1, label, timestampSeconds, startSeconds, durationSeconds: actualDuration, clipUrl });
      clipUrls.push(clipUrl);
      clipDurations.push(actualDuration);
    }

    const subtitleUrl = await createSubtitleFile({ productionId: input.productionId, lines: captionLines, durationSeconds: clipDurations.reduce((sum, value) => sum + value, 0) });
    const finalDurationSeconds = clipDurations.reduce((sum, value) => sum + value, 0);
    const renderJob = await createShotstackRender({
      title,
      videoUrls: clipUrls,
      videoDurations: clipDurations,
      subtitleUrl,
      subtitleLines: captionLines,
      durationSeconds: finalDurationSeconds
    });

    return {
      sourceVideoUrl,
      sourceDurationSeconds,
      requestedClipCount,
      sceneCandidates,
      selectedHighlights,
      clipUrls,
      clipDurations,
      subtitleUrl,
      renderJob
    };
  } finally {
    await rm(workingDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
