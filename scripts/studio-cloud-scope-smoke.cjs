const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {cloudTimelineScope,cloudTimelineSelectionKey}=load("src/lib/studio-cloud-scope.ts");
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222",p="33333333-3333-4333-8333-333333333333";
assert.deepEqual(cloudTimelineScope(a,"video_tools",p),{owner:a,category:"video_tools",projectId:p});
assert.equal(cloudTimelineScope(a,"video",p),null);assert.equal(cloudTimelineScope("preview-local","video_tools",p),null);assert.equal(cloudTimelineScope(a,"video_tools",""),null);
assert.notEqual(cloudTimelineSelectionKey(a,"video_tools"),cloudTimelineSelectionKey(b,"video_tools"));assert.notEqual(cloudTimelineSelectionKey(a,"video_tools"),cloudTimelineSelectionKey(a,"video_clipping"));
const fs=require("node:fs"),editor=fs.readFileSync("src/components/studio/LocalVideoEditor.tsx","utf8"),cloud=fs.readFileSync("src/lib/studio-cloud-timeline.ts","utf8"),client=fs.readFileSync("src/lib/studio-agent/conversation-client.ts","utf8");
assert(editor.includes('key={props.scopedCloud?(user?.id||"signed-out"):"legacy-editor"}'));assert(editor.includes("loadCloudTimeline(scope)")&&editor.includes("cloudScope(true)"));assert(cloud.includes('scope?await exactProject(uid,scope,true')&&cloud.includes('if(scope&&await user()!==uid)'));assert(client.includes("studioCategory='+encodeURIComponent(current.id)"));
console.log("PASS account/category-scoped cloud timeline selection and authenticated save/restore wiring");
