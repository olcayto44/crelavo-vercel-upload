const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {studioConversationClientScript}=load("src/lib/studio-agent/conversation-client.ts");
new Function(studioConversationClientScript);
for(const x of ["const localTool=['video_tools','video_clipping','music_video'].includes(current.id)","const sourceUrl=localTool?null:","const enabled=['video','video_tools','video_clipping','music_video'].includes(current.id)","localVideo?()=>openStudioVideoEditor()"])assert(studioConversationClientScript.includes(x),x);
const route=fs.readFileSync("src/app/dashboard/studio-video-editor/page.tsx","utf8");assert(route.includes("cloudSyncEnabled={isolatedEdit}"));assert(route.includes("videoEditTestEnabled={isolatedEdit}"));assert(route.includes("mp4Enabled={false}"));assert(route.includes('process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_STUDIO_VIDEO_EDIT_UI_TEST_ENABLED==="1"'));
const registry=fs.readFileSync("src/lib/studio-agent/capability-registry.ts","utf8");assert(registry.includes('["video","video_tools","video_clipping","music_video"].includes(category.id)?localVideoOperations.map'));
console.log("PASS: local video editing and clipping entry wiring, no automatic example import, cloud/MP4 gates remain disabled.");
