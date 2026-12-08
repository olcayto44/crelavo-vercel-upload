export type CaptionCue = {start:number;end:number;text:string};
export function parseSrt(source: string): CaptionCue[] {
  // Strict bounded parsing: do not interpret markup or run HTML from subtitles.
  if(typeof source!=="string"||new TextEncoder().encode(source).length>250000)return [];
  const cues: CaptionCue[] = [];
  const time = (value: string) => {
    const match = value.trim().match(/^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/);
    if (!match || Number(match[2])>=60 || Number(match[3])>=60) return NaN;
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
  };
  for (const block of source.replace(/\r/g, "").trim().split(/\n\s*\n/)) {
    const lines = block.split("\n");
    const lineIndex = lines.findIndex(line => line.includes("-->"));
    if (lineIndex < 0) continue;
    const parts = lines[lineIndex].split("-->");
    const start = time(parts[0] || ""), end = time(parts[1] || "");
    const text = lines.slice(lineIndex + 1).join(" ").replace(/<[^>]*>/g, "").trim().slice(0, 240);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end > 7200 || !text) continue;
    cues.push({ start, end, text });
    if (cues.length >= 500) break;
  }
  return cues.sort((a,b) => a.start - b.start);
}
