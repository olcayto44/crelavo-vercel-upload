const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync('src/components/studio/LocalVideoEditor.tsx', 'utf8');
const start = source.indexOf('function parseSrt(');
const end = source.indexOf('function supportedMime()',start);
assert(start > 0 && end > start, 'Subtitle functions must exist');
const helper = source.slice(start,end);
const js = ts.transpileModule(helper,{
 compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}
}).outputText;
const parser = vm.runInNewContext(js+'; parseSrt;', {}, {timeout:1000});
const captions = parser([
 '1',
 '00:00:01,000 --> 00:00:02,500',
 'Hello <b>world</b>!',
 '',
 '2',
 '00:00:04,250 --> 00:00:06,000',
 'Second caption',
 '',
 '3',
 'this is malformed',
 'Ignored text',
 ''
].join('\r\n'));
assert.equal(captions.length,2,'malformed cues must be rejected');
assert.equal(captions[0].start,1);
assert.equal(captions[0].end,2.5);
assert.equal(captions[0].text,'Hello world!','markup must not be injected');
assert.equal(captions[1].start,4.25);
assert.equal(captions[1].end,6);
assert.equal(captions[1].text,'Second caption');
assert.equal(parser('1\n00:00:01,000 --> 00:00:00,000\nInvalid')[0],undefined,'backwards ranges must be rejected');
assert.match(source,/canvas\.captureStream\(webmFps\)/,'capture must use selected FPS');
assert.match(source,/\[24,25,30,60\]\.map/,'supported FPS choices must be available');
assert.match(source,/videoBitsPerSecond: videoBitrate/,'encoder must use selected quality bitrate');
assert.match(source,/const height = ratio==="9:16"\?Math\.round\(resolution\*16\/9\/2\)\*2:resolution/,'portrait output must use standard long edge');
assert.match(source,/<progress max=\{100\} value=\{progress\}/,'render progress must be visible');
assert.match(source,/download=\{fileBase\+"\.webm"\}/,'download must use selected file name');
assert.match(source,/source\.connect\(inputGain\)/,'source audio gain needs track input');
assert.match(source,/paintOverlay\(ctx,width,height,captionAt\(captionCues,at\),true\)/);
assert.match(source,/musicSource\.start\(\)/);
assert.match(source,/URL\.createObjectURL\(blob\)/);

const css = fs.readFileSync('src/app/dashboard/studio-video-editor/video-workspace.css','utf8');
assert.match(source,/className="studio-export-settings"/,'inspector fields must retain a dedicated settings section');
assert.match(source,/className="studio-export-basics"/,'ratio height and audio toggles must have separate layout');
assert.match(source,/className="studio-export-extras"/,'music title and subtitles must use independent cards');
assert.match(source,/className="studio-setting-card"/,'each export field needs a balanced card');
assert.match(source,/musicPicker\.current\?\.click\(\)/,'music button must activate hidden file input');
assert.match(source,/subtitlePicker\.current\?\.click\(\)/,'SRT button must activate hidden file input');
assert.match(source,/backgroundMusic\?\.name/,'selected music filename must be shown');
assert.match(source,/subtitleName/,'selected subtitle filename must be shown');
assert.match(source,/useState<"mp4"\|"webm">\(mp4Enabled\?"mp4":"webm"\)/,'MP4 must be default only when enabled');
assert.match(source,/onClick=\{\(\)=>\{if\(exportFormat==="mp4"\)void submitMp4\(\);else void exportVideo\(\);\}\}/,'primary export must dispatch MP4 and WebM correctly');
assert.match(source,/aria-pressed=\{exportFormat==="mp4"\}/,'MP4 format selection must be accessible');
assert.match(source,/aria-pressed=\{exportFormat==="webm"\}/,'WebM format selection must be accessible');
assert.match(source,/job.status==="ready"&&<button[^>]*onClick=\{\(\)=>void downloadMp4\(job.id\)\}/,'only ready MP4 jobs may be downloaded');
assert.match(css,/\.studio-export-format\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,'MP4 and WebM cards must line up evenly');
assert.match(css,/@media\(max-width:600px\)[^\n]*\.studio-export-dialog \.studio-export-basics\{grid-template-columns:minmax\(0,1fr\)\}/,'export controls must stack on narrow screens');

assert.match(source,/function advancePreview\(/,'timeline playback must advance between clips');
assert.match(source,/pendingSeek\.current=\{id:next\.clip\.id,time:next\.clip\.start,play:true\}/,'next clip must start at its trimmed source position');
assert.match(source,/video\.currentTime>=segment\.clip\.end-\.025/,'playback must honor trim end');
assert.match(source,/if\(!next\)\{timelinePlaying\.current=false;video\.pause\(\);setPreviewPlaying\(false\);setPlayhead\(duration\)/,'playback must stop at the final clip');
assert.match(source,/onEnded=\{e=>advancePreview\(e\.currentTarget\)\}/,'natural media end must also advance');
assert.match(source,/pending\?\.play&&timelinePlaying\.current/,'new clip must resume only when playback remains requested');

assert.match(source,/<video ref=\{preview\} src=\{chosen\.url\} playsInline preload="auto"/,'preview must preserve the media element across clip changes');
assert.match(source,/onCanPlay=\{e=>resumePreviewWhenReady\(e\.currentTarget\)\}/,'next clip must wait for playable media');
assert.match(source,/onSeeked=\{e=>resumePreviewWhenReady\(e\.currentTarget\)\}/,'next clip must wait for trim seek');
assert.match(source,/video\.seeking\|\|video\.readyState<2/,'resume must not race the media seek or loading');
assert.match(source,/request!==playRequest\.current\|\|!timelinePlaying\.current\|\|video!==preview\.current/,'stale play promise errors must not interrupt a newer clip');
assert.match(css,/\.studio-video-preview-frame:fullscreen canvas\{[^}]*width:min\(100vw,calc\(100vh \* var\(--fullscreen-ratio\)\)\)!important/,'fullscreen canvas must preserve the output aspect ratio');
assert.match(css,/\.studio-video-preview-frame\.is-portrait:fullscreen\{--fullscreen-ratio:0\.5625\}/,'portrait fullscreen must retain 9:16');
assert.match(css,/\.studio-video-preview-frame\.is-landscape:fullscreen\{--fullscreen-ratio:1\.7777777778\}/,'landscape fullscreen must retain 16:9');
assert.match(css,/\.studio-video-preview-frame\.is-square:fullscreen\{--fullscreen-ratio:1\}/,'square fullscreen must retain 1:1');

assert.match(source,/className="studio-export-dialog"/,'export must have a dedicated dialog');
assert.match(source,/exportDialog\.current\?\.showModal\(\)/,'export control must open native modal');
assert.match(css,/\.studio-export-dialog::backdrop/,'modal must have a distinct backdrop');
assert.match(source,/studio-timeline-clip/,'clip selection must be visually distinguishable');
assert.match(source,/studio-timeline-actions/,'reorder/remove controls must use consistent buttons');
assert.match(css,/--ink:#eeeef4/,'editor must retain light foreground color');
assert.match(css,/\.studio-compact-video-editor button\{[^}]*color:var\(--ink\)!important/,'editor buttons must use light foreground');
assert.match(css,/studio-timeline-actions button/,'timeline actions must meet consistent minimum height');
assert.match(source,/useState<"16:9" \| "9:16" \| "1:1">\("9:16"\)/,'new clip editor defaults to vertical Shorts output');
assert.match(source,/studio-video-preview-frame/,'preview must use an aspect-aware centered frame');
assert.match(source,/objectFit:framing==="blur"\?"contain":framing/,'preview must display selected crop or fit mode');
assert.match(source,/framing === "cover" \? Math.max/,'export must actually center-crop wide video for vertical frame');
assert.match(source,/setFraming\(project.framing/,'saved local projects must restore framing');
assert.match(source,/setFraming\(saved.framing==="blur"\?"blur":saved.framing==="cover"\?"cover":"contain"\)/,"saved cloud projects must restore all framing modes");
assert.match(source,/aria-label="Video framing mode"/,'user must be able to switch crop or letterbox');
assert.match(css,/studio-video-preview-frame.is-portrait/,'Shorts preview must be narrow, not full-width');
assert.match(css,/\.studio-video-preview-frame\.is-portrait\{[^}]*width:min\(100cqw,calc\(100cqh \* 9 \/ 16\)\)/,'portrait preview must fit available width and height');
assert.match(source,/studio-video-preview-stage"\+\(ratio===/,'outer video player must change size with aspect ratio');
assert.match(css,/\.studio-video-preview-stage\{[^}]*container-type:size/,'preview stage must provide size query dimensions');
assert.match(source,/function ClipThumbnail\(/,'media library needs actual thumbnail renderer');
assert.match(source,/function ClipFilmstrip\(/,'timeline must render multiple source frames');
assert.match(source,/<ClipFilmstrip clip=\{clip\}/,'video track must use actual filmstrip component');
assert.match(source,/await decodeSourceWave\(clip\)/,'source waveforms must decode automatically');
assert.match(css,/\.studio-film-frames img\{[^}]*object-fit:cover/,'filmstrip frames must remain properly sized');
assert.match(source,/canvas\.toDataURL\("image\/jpeg"/,'thumbnails must be generated from actual clip pixels');
assert.match(source,/onDragStart=\{e=>/,'timeline clips need drag start handler');
assert.match(source,/onDragOver=\{e=>/,'timeline must advertise valid reorder drop target');
assert.match(source,/onDrop=\{e=>\{e\.preventDefault\(\);reorderByDrop\(clip\.id\);\}\}/,'dropping must change timeline order');
assert.match(source,/next\.splice\(to,0,item\)/,'drag-drop must physically reorder source timeline');

assert.match(source,/className=\{"studio-video-track-clip"\+\(dragTargetId===clip\.id\?" is-drop-target":""\)\}/,'timeline clip must indicate drop target');
assert.match(source,/draggable=\{!busy&&!projectSaving&&!mp4Busy\} onDragStart=/,'timeline video track must allow direct dragging when idle');
assert.match(source,/move\(chosen\.id,-1\)/,'selected clip must be movable earlier');
assert.match(source,/move\(chosen\.id,1\)/,'selected clip must be movable later');
assert.match(source,/className="studio-merge-button"[^>]*onClick=\{\(\)=>\{stopPreview\(\);exportDialog\.current\?\.showModal\(\)\}\}>(?:Merge videos|\{t\("Merge videos","Videoları birleştir"\)\})/,'timeline merge must open existing export dialog');
assert.match(css,/\.studio-video-track-clip\.is-drop-target\{/,'timeline drag target must have visible feedback');
assert.match(css,/\.studio-timeline-heading \.studio-merge-button\{/,'merge action must have dedicated styling');

assert.match(source,/aria-pressed=\{ratio===value\}/,'format selection must expose selected orientation');
assert.match(source,/Choose video orientation before uploading/,'format preset must be near upload control');
assert.match(source,/Move clip left/,'keyboard-friendly alternative to drag-drop must remain');
assert.match(css,/studio-timeline-thumb img/,'real thumbnail needs fit-safe styling');
assert.match(css,/studio-timeline-clip\.is-drop-target/,'drag target must show visual feedback');
const cloudTimelineSource=fs.readFileSync('src/lib/studio-cloud-timeline.ts','utf8');
const ffmpegComposeSource=fs.readFileSync('scripts/studio-ffmpeg-compose.mjs','utf8');
assert.match(source,/useState<"cover"\|"contain"\|"blur">\("contain"\)/,'new video projects must preserve full picture instead of cropping by default');
assert.match(source,/Show full video/,'preview needs a clear full-picture option');
assert.match(source,/Fill screen · crop edges/,'preview must explicitly warn about cropping');
assert.match(source,/aria-pressed=\{framing==="contain"\}/,'safe-fit control must be visible and accessible');
assert.match(source,/objectFit:framing==="blur"\?"contain":framing/,'actual preview must use selected fit mode');
assert.match(source,/framing === "cover" \? Math.max/,'export must apply the same selected fit or crop mode');
assert.match(cloudTimelineSource,/t.framing==="blur"\?"blur":t.framing==="cover"\?"cover":"contain"/,"cloud timelines retain blur and default to contain");
assert.match(ffmpegComposeSource,/timeline.framing==="blur"\?"blur":timeline.framing==="cover"\?"cover":"contain"/,"MP4 worker retains blur and defaults to contain");
assert.match(source,/new clip\(s\) added · /,'upload status must distinguish newly imported clips from existing timeline total');
assert.match(source,/addMediaRecorderWebmDuration\(rawBlob,recordedMs\)/,'merged WebM must receive duration metadata repair before download');
assert.match(source,/performance\.now\(\)-recordingStartedAt/,'repair must use actual recorded duration');
assert.match(source,/paintBlurBackground\(ctx,video,width,height\)/,"WebM export must paint blurred background");
assert.match(source,/ref=\{blurCanvas\}/,"preview must render a background canvas");
assert.match(ffmpegComposeSource,/boxblur=[\s\S]*?\[back\][\s\S]*?overlay=x=/,"MP4 worker must composite blurred background and foreground");
const durationSource=fs.readFileSync('src/lib/studio-webm-duration.ts','utf8');
const fixedJs=ts.transpileModule(durationSource,{
 compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
}).outputText;
const addDuration=vm.runInNewContext(fixedJs+'; exports.addMediaRecorderWebmDuration;',{
 exports:{},Blob,DataView,Uint8Array,BigInt,Number,Math
},{timeout:1000});
const bytes=Uint8Array.from([
 // EBML header with zero payload
 0x1a,0x45,0xdf,0xa3,0x80,
 // unknown-size Segment
 0x18,0x53,0x80,0x67,0x01,0xff,0xff,0xff,0xff,0xff,0xff,0xff,
 // Segment/Info with TimecodeScale=1,000,000 ns (1ms)
 0x15,0x49,0xa9,0x66,0x87,0x2a,0xd7,0xb1,0x83,0x0f,0x42,0x40,
 // Valid EBML Void padding makes the synthetic header meet the minimum file size.
 0xec,0x86,0,0,0,0,0,0,
 // Cluster header
 0x1f,0x43,0xb6,0x75,0x80
]);
void (async()=>{
 const blob=new Blob([bytes],{type:'video/webm'});
 const repaired=await addDuration(blob,4321);
 assert.equal(repaired.fixed,true,'valid MediaRecorder EBML duration must be inserted');
 assert.equal(repaired.blob.size,blob.size+11,'insert exactly one EBML Duration float element');
 const out=new Uint8Array(await repaired.blob.arrayBuffer());
 const durationOffset=out.findIndex((b,i)=>b===0x44&&out[i+1]===0x89&&out[i+2]===0x88);
 assert.ok(durationOffset>0,'Duration id 0x4489 must be present');
 assert.equal(new DataView(out.buffer).getFloat64(durationOffset+3,false),4321,'timecode duration should be in ms');
 const repairedAgain=await addDuration(repaired.blob,9999);
 assert.equal(repairedAgain.fixed,true,'already-correct metadata is success');
 assert.equal(repairedAgain.blob.size,repaired.blob.size,'do not duplicate duration field');
 const invalid=await addDuration(new Blob([new Uint8Array(100)]),4321);
 assert.equal(invalid.fixed,false,'unknown container must not be modified');
 console.log('studio-video-editor-smoke ok: WebM duration EBML repair, overlay, soundtrack and media export wiring');
})().catch(error=>{console.error(error);process.exitCode=1;});


assert.match(source,/Clip ended early or timed out/,'partial WebM must be rejected');
assert.match(source,/setExportError\(error instanceof Error/,'export errors must remain visible');
assert.match(source,/previewMp4\(job.id\)/,'ready MP4 jobs must support preview');
assert.match(css,/\.studio-render-result video\{[^}]*object-fit:contain/,'output preview must preserve aspect ratio');
assert.match(source,/window.devicePixelRatio/,'fullscreen must honor display pixel density');


 // Persistence regression checks: source wiring, not an authenticated browser integration test.
 assert.match(source,/indexedDB\.open\(VIDEO_PROJECT_DB,1\)/,'local recovery uses IndexedDB');
 assert.match(source,/id:key[\s\S]*?includeAudio,layerFlags,captionCues,titleOverlay/,'autosave preserves layer flags and caption/title values');
 assert.match(source,/setLayerFlags\(project\.layerFlags\|\|\{\}\)/,'local reopen restores layer flags and supports legacy projects');
 assert.match(source,/setLayerFlags\(saved\.layerFlags\|\|\{\}\)/,'cloud reopen restores layer flags');
 assert.match(cloudTimelineSource,/originalCaptionCues:settings\.captionCues\.slice\(0,500\)/,'hidden captions retain original cues');
 assert.match(cloudTimelineSource,/settings\.layerFlags\?\.captions\?\.hidden\?\[\]:settings\.captionCues/,'hidden captions are excluded from render');
 assert.match(cloudTimelineSource,/originalTitleOverlay:settings\.titleOverlay\.slice\(0,120\)/,'hidden titles retain original text');
 assert.match(cloudTimelineSource,/t\.originalTitleOverlay\?\?t\.titleOverlay/,'reopen restores original hidden title');
 assert.match(cloudTimelineSource,/t\.originalVoiceVolume\?\?t\.voiceVolume/,'reopen restores original voice volume');
 assert.match(cloudTimelineSource,/t\.originalMusicVolume\?\?t\.musicVolume/,'reopen restores original music volume');
 console.log('studio-video-editor persistence wiring checks passed');

assert.match(source,/if\(!mp4Enabled\|\|!cloudSyncEnabled\)return;/,"Disabled cloud render must not dispatch");
{const page=fs.readFileSync("src/app/dashboard/studio-video-editor/page.tsx","utf8");assert(page.includes('process.env.VERCEL_ENV!=="production"')&&page.includes('process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"')&&page.includes('process.env.CRELAVO_STUDIO_VIDEO_EDIT_UI_TEST_ENABLED==="1"'));assert(page.includes("cloudSyncEnabled={isolatedEdit}")&&page.includes("videoEditTestEnabled={isolatedEdit}")&&page.includes("mp4Enabled={false}"));}


assert.match(source,/async function saveTimeline\(draftKey\?:string\):Promise<boolean>/,"Local save reports success explicitly");
assert.equal((source.match(/if\(clips\.length&&!\(await saveTimeline\(\)\)\)return;/g)||[]).length,2,"Both embedded close paths must stop on save failure");
assert.match(source,/await saveProjectLocally\(project\);\s*setState\("Timeline saved[^"]*"\);return true;/,"Success only after persistent save");
assert.match(source,/catch\{setState\("Could not save locally[^"]*"\);return false;\}/,"Storage errors must return failure");

assert.match(cloudTimelineSource,/\.eq\("id",scope\.projectId\)\.eq\("user_id",uid\)\.eq\("category",scope\.category\)/,"Scoped cloud projects require exact owner, category and ID");
assert.match(cloudTimelineSource,/if\(scope\.owner!==uid\|\|!projectUuid\.test\(scope\.projectId\)/,"Reject invalid or foreign cloud scope");
assert.match(cloudTimelineSource,/if\(!create\)throw Error\("No cloud copy exists for this project\."\)/,"Cloud reopen never creates a project");
assert.match(source,/loadCloudTimeline\(cloudProjectScope\(\)\)/,"Cloud reopen uses selected project");
assert.match(source,/const scope=cloudProjectScope\(\);[\s\S]*?\},scope\);/,"Cloud snapshot uses selected project");
assert.match(source,/await mp4Request\("\?preflight=1"\)[\s\S]*?const saved=await saveTimelineCloud\(\)/,"Worker readiness before upload");
const renderPreflightSource=fs.readFileSync("src/app/api/studio/render-jobs/route.ts","utf8");
assert.match(renderPreflightSource,/const user = await verifiedUser\(request\);[\s\S]*?url\.searchParams\.get\("preflight"\) === "1"/,"Preflight requires verified user");
assert.match(renderPreflightSource,/url\.searchParams\.get\("preflight"\) === "1"[\s\S]*?await workerReady\(\)[\s\S]*?ready: true/,"Preflight verifies worker readiness");

assert.match(cloudTimelineSource,/\.eq\("user_id",uid\)\.eq\("category",category\)\.eq\("studio_timeline_versions.user_id",uid\)/,"Cloud listing is scoped to account, category and saved timelines");
assert.match(cloudTimelineSource,/downloadedBytes>MAX_TOTAL/,"Cloud restore bounds cumulative source bytes");
assert.match(source,/setCloudProjects\(await listCloudProjects\(scope.owner,scope.category\)\)/,"Cloud project list uses active category");
assert.match(source,/await reopenTimelineCloud\(\{\.\.\.scope,projectId:id\}\)/,"Selected cloud project opened explicitly");
assert.match(source,/if\(selectedScope\)selectedLocalProject.current=localVideoDraftKey\(projectOwner,selectedScope.category,selectedScope.projectId,true,null\)/,"Restored cloud project retains exact local identity");
assert.match(source,/\{cloudSyncEnabled&&studioReturnCategory!=="music_video"&&<>[\s\S]*?My cloud projects/,"Cloud project picker remains feature gated and excludes local music projects");

{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {frameChange,rankSceneWindows}=load("src/lib/studio-local-scene-analysis.ts");
 const {planVideoEdit,normalizeCaptionSegments}=load("src/lib/studio-video-edit-provider-plan.ts");
 assert.equal(frameChange(new Uint8ClampedArray([0,0,0,255]),new Uint8ClampedArray([255,255,255,255])),1);
 assert.equal(frameChange(new Uint8ClampedArray([10,20,30,255]),new Uint8ClampedArray([10,20,30,0])),0);
 const windows=rankSceneWindows([{at:10,change:.1},{at:25,change:.9},{at:50,change:.5}],0,60,15);
 assert(windows.length>0&&windows.length<=3);assert.equal(windows[0].end-windows[0].start,15);
 assert(windows.every(w=>w.start>=0&&w.end<=60));
 assert.equal(rankSceneWindows([{at:2,change:0}],0,10,5).length,0);
 const media={owner:"test-owner",projectId:"test-project",duration:10,width:1280,height:720,bytes:1000};
 for(const target of ["1080p","2k","4k"]){const p=planVideoEdit(media,{operation:"upscale",target});assert.equal(p.settings.target_resolution,target);assert.equal(p.executionReady,false);assert.equal(p.estimatedCostMicroUSD,null);}
 assert.equal(planVideoEdit(media,{operation:"enhance"}).settings.enhancement_tier,"standard");
 assert.equal(planVideoEdit(media,{operation:"background"}).settings.background_color,"Transparent");
 assert.equal(planVideoEdit(media,{operation:"subtitles"}).settings.timing,"word");
 assert.equal(planVideoEdit(media,{operation:"subtitles"}).model,"fal-ai/elevenlabs/speech-to-text/scribe-v2");
 assert.throws(()=>planVideoEdit(media,{operation:"object"}));
 assert.equal(planVideoEdit(media,{operation:"object",objectPrompt:"chair",backgroundPrompt:"empty room"}).settings.mask_prompt,"chair");
 assert.throws(()=>planVideoEdit({...media,duration:31},{operation:"background"}));
 assert.equal(normalizeCaptionSegments({segments:[{start:0,end:2,text:" test "}]},4)[0].text,"test");
 assert.throws(()=>normalizeCaptionSegments({segments:[{start:2,end:1,text:"invalid"}]},4));
 assert(source.includes("await analyzeLocalScenes(chosen.url,chosen.start,chosen.end,sceneSeconds,controller.signal)"));
 assert(source.includes("clips.length!==1||captionCues.length||imageLayers.length"));
 assert(source.includes('if(vertical){setRatio("9:16");setFraming("blur");}'));
 console.log("video scene analysis and gated AI edit planning smoke passed");
}

{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {combineTimedTranscript,verifySpecialVideoEditResult}=load("src/lib/studio-video-edit-special-proof.ts");
 const result=combineTimedTranscript([{start:0,duration:2,transcript:{segments:[{start:0,end:1,text:"First"}]}},{start:2,duration:2,transcript:{segments:[{start:0,end:1,text:"Second"}]}}],4);
 assert.equal(result[1].start,2);
 assert.throws(()=>combineTimedTranscript([{start:1,duration:2,transcript:{segments:[]}}],3));
 const media={width:1280,height:720,durationMs:4000,hasAudio:true,decoded:true};
 assert.equal(verifySpecialVideoEditResult("background",media,media,{codec:"vp9",mime:"video/webm",sampleCount:3,framesWithMixedAlpha:3,verifiedBy:"worker_decoded_alpha"}).settlementReady,false);
 assert.throws(()=>verifySpecialVideoEditResult("background",media,media,{codec:"vp9",mime:"video/webm",sampleCount:3,framesWithMixedAlpha:0,verifiedBy:"worker_decoded_alpha"}));
 assert.throws(()=>verifySpecialVideoEditResult("object",media,{...media,hasAudio:false},{reviewedFrames:3,targetAbsent:true,backgroundConsistent:true,reviewer:"authorized_human"}));
 const panel=fs.readFileSync("src/components/studio/VideoEditTestPanel.tsx","utf8");
 for(const part of ["/api/studio/video-edit-sources","/api/studio/video-edit-quote","/api/studio/video-edit-status","crypto.subtle.digest","Delivery hash mismatch"])assert(panel.includes(part),part);
 console.log("PASS: transcript alignment, special output proof checks, and isolated UI delivery wiring.");
}
{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {readVideoEditBillingReceipt}=load("src/lib/studio-video-edit-fal-billing.ts");
 const task="11111111-1111-4111-8111-111111111111",now=new Date().toISOString();
 const env={SUPABASE_URL:"https://bwzxdxqgrgbsvndinmrv.supabase.co",STUDIO_VIDEO_EDIT_BILLING_TEST_ENABLED:"1"};
 const model="fal-ai/bytedance-upscaler/upscale/video";
 const item={request_id:task,endpoint_id:model,timestamp:now,cost_total:.0144,cost_estimate_nano_usd:14400000,quantity:2,unit:"second"};
 const fixture=async rows=>await readVideoEditBillingReceipt(task,now,"fixture",async url=>{assert.equal(url.searchParams.get("request_id"),task);assert.equal(url.searchParams.get("endpoint_id"),model);return Response.json({billing_events:rows,has_more:false,next_cursor:null});},env);
 (async()=>{
  assert.equal((await fixture([])).state,"pending");
  assert.equal((await fixture([item])).actualMicroUSD,14400);
  await assert.rejects(()=>fixture([{...item,request_id:"different"}]));
  await assert.rejects(()=>fixture([item,item]));
  console.log("PASS: mocked Fal billing receipt, pending cost, task mismatch and duplicate event rejection.");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {scribeWordsToCaptions,candidateVideoEditCost}=load("src/lib/studio-video-edit-special-provider.ts");
 const word=(text,start,end)=>({type:"word",text,start,end});
 const cues=scribeWordsToCaptions({text:"Merhaba dünya.",words:[word("Merhaba",.1,.6),{type:"spacing",text:" "},word("dünya.",.7,1.2)]},2,60);
 assert.deepEqual(JSON.parse(JSON.stringify(cues)),[{start:60.1,end:61.2,text:"Merhaba dünya."}]);
 assert.throws(()=>scribeWordsToCaptions({text:"bad",words:[word("bad",.1,9)]},2));
 assert.throws(()=>scribeWordsToCaptions({text:"missing",words:[]},2));
 assert.equal(candidateVideoEditCost("upscale",10,"4k").estimatedMicroUSD,288000);
 assert.equal(candidateVideoEditCost("object",10).estimatedMicroUSD,100000);
 assert.equal(candidateVideoEditCost("subtitles",600).estimatedMicroUSD,80000);
 assert.equal(candidateVideoEditCost("background",10).active,false);
 console.log("PASS special provider candidate costs and word-timed captions");
}

{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {prepareSubtitleChunk,submitSubtitleChunkOnce,pollSubtitleChunk}=load("src/lib/studio-video-edit-subtitle-transport.ts");
 const raw={owner:"11111111-1111-4111-8111-111111111111",projectId:"22222222-2222-4222-8222-222222222222",requestId:"33333333-3333-4333-8333-333333333333",sha256:"a".repeat(64),sourceSha256:"b".repeat(64),quoteHash:"c".repeat(64),chunkIndex:1,durationMs:2000,offsetMs:600000};
 const task="44444444-4444-4444-8444-444444444444",origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
 const env={SUPABASE_URL:origin,STUDIO_VIDEO_EDIT_SUBTITLE_TEST_ENABLED:"1"};
 const signed=origin+"/storage/v1/object/sign/studio-video-edit-audio/"+raw.owner+"/"+raw.projectId+"/"+raw.requestId+"/1-"+raw.sha256+".wav?token=fixture";
 const plan=prepareSubtitleChunk(raw,signed);
 assert.equal(plan.input.audio_url,signed);
 assert.throws(()=>prepareSubtitleChunk({...raw,chunkIndex:2},signed));
 assert.notEqual(plan.requestHash,prepareSubtitleChunk({...raw,offsetMs:600001},signed).requestHash);
 (async()=>{
  let calls=0;
  const send=async(url,opts)=>{calls++;assert.equal(url,"https://queue.fal.run/fal-ai/elevenlabs/speech-to-text/scribe-v2");assert.equal(opts.redirect,"error");return Response.json({request_id:task});};
  await assert.rejects(()=>submitSubtitleChunkOnce(raw,signed,"fixture",async()=>false,send,env));assert.equal(calls,0);
  assert.equal((await submitSubtitleChunkOnce(raw,signed,"fixture",async h=>h===plan.requestHash,send,env)).taskId,task);assert.equal(calls,1);
  assert.equal((await submitSubtitleChunkOnce(raw,signed,"fixture",async()=>true,async()=>{throw Error("timeout");},env)).mayResubmit,false);
  await assert.rejects(()=>submitSubtitleChunkOnce(raw,signed,"fixture",async()=>true,send,{...env,VERCEL_ENV:"production"}));assert.equal(calls,1);
  const result=await pollSubtitleChunk(raw,task,"fixture",async url=>url.endsWith("/status")?Response.json({request_id:task,status:"COMPLETED"}):Response.json({text:"Merhaba.",language_code:"tur",language_probability:1,words:[{type:"word",text:"Merhaba.",start:0,end:1}]}),env);
  assert.equal(result.state,"completed_review");assert.equal(result.cues[0].start,600);assert.equal(result.cues[0].end,601);assert.equal(result.settlementReady,false);
  await assert.rejects(()=>pollSubtitleChunk(raw,task,"fixture",async()=>Response.json({request_id:raw.owner,status:"COMPLETED"}),env));
  await assert.rejects(()=>pollSubtitleChunk(raw,task,"fixture",async url=>url.endsWith("/status")?Response.json({request_id:task,status:"COMPLETED"}):new Response("",{status:503}),env));
  console.log("PASS: mocked Scribe chunk scope, one-claim transport, ambiguous submission, exact task polling and timeline offsets");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {assembleVerifiedSubtitleChunks}=load("src/lib/studio-video-edit-subtitle-assembly.ts");
 const scope={durationMs:4000,sourceSha256:"a".repeat(64),quoteHash:"b".repeat(64)};
 const base={sourceSha256:scope.sourceSha256,quoteHash:scope.quoteHash,resultHash:"c".repeat(64),state:"completed_review",durationMs:2000};
 const a={...base,chunkIndex:0,offsetMs:0,taskId:"11111111-1111-4111-8111-111111111111",cues:[{start:.1,end:1.2,text:"Merhaba."}]};
 const b={...base,chunkIndex:1,offsetMs:2000,taskId:"22222222-2222-4222-8222-222222222222",cues:[{start:2.1,end:3.2,text:"Dünya."}]};
 const result=assembleVerifiedSubtitleChunks([b,a],scope);
 assert.equal(result.chunkCount,2);assert.equal(result.editorImportEligible,true);assert.equal(result.settlementReady,false);
 assert(result.srt.includes("00:00:02,100 --> 00:00:03,200"));
 assert.throws(()=>assembleVerifiedSubtitleChunks([a],scope));
 assert.throws(()=>assembleVerifiedSubtitleChunks([a,{...b,taskId:a.taskId}],scope));
 assert.throws(()=>assembleVerifiedSubtitleChunks([a,{...b,offsetMs:1900}],scope));
 assert.throws(()=>assembleVerifiedSubtitleChunks([a,{...b,cues:[{start:1,end:3,text:"Wrong chunk"}]}],scope));
 assert.throws(()=>assembleVerifiedSubtitleChunks([a,{...b,quoteHash:"d".repeat(64)}],scope));
 console.log("PASS: complete scoped subtitle chunk assembly, SRT timestamps and missing/duplicate/foreign chunk rejection");
}

{
 const overflow=Array.from({length:501},(_,i)=>String(i+1)+"\n00:00:00,000 --> 00:00:01,000\nText "+i).join("\n\n");
 assert.throws(()=>parser(overflow),/500-cue/);
 assert.equal(parser("1\n00:00:60,000 --> 00:01:02,000\nInvalid seconds").length,0);
 assert(source.includes("No valid SRT cues. Existing subtitles kept."));
 assert(source.includes("Subtitle timing exceeds the current timeline. Existing subtitles kept."));
 console.log("PASS: SRT overflow and invalid timestamps cannot silently replace existing captions");
}

{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {prepareSpecialEdit,submitSpecialEditOnce,pollSpecialEdit}=load("src/lib/studio-video-edit-special-transport.ts");
 const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",env={SUPABASE_URL:origin,STUDIO_SPECIAL_EDIT_PROVIDER_TEST_ENABLED:"1"};
 const task="44444444-4444-4444-8444-444444444444";
 const p={owner:"11111111-1111-4111-8111-111111111111",projectId:"22222222-2222-4222-8222-222222222222",requestId:"33333333-3333-4333-8333-333333333333",sha256:"a".repeat(64),quoteHash:"b".repeat(64),durationMs:2000,width:1280,height:720,operation:"background"};
 const signed=origin+"/storage/v1/object/sign/studio-video-edit-transfer/"+p.owner+"/"+p.projectId+"/"+p.requestId+"/"+p.sha256+".mp4?token=fixture";
 const plan=prepareSpecialEdit(p,signed);assert.equal(plan.payload.input.background_color,"Transparent");assert.equal(plan.payload.input.preserve_audio,true);
 assert.throws(()=>prepareSpecialEdit({...p,operation:"object"},signed));
 assert.throws(()=>prepareSpecialEdit({...p,durationMs:30000},signed));
 assert.throws(()=>prepareSpecialEdit({...p,projectId:task},signed));
 const object={...p,operation:"object",mask:"chair",replacement:"empty room"};
 assert.equal(prepareSpecialEdit(object,signed).payload.input.enable_pass2_refinement,false);
 (async()=>{
  let sent=0;
  const submit=async url=>{sent++;assert.equal(url,"https://queue.fal.run/bria/video/background-removal");return Response.json({request_id:task})};
  await assert.rejects(()=>submitSpecialEditOnce(p,signed,"fixture",async()=>false,submit,env));assert.equal(sent,0);
  assert.equal((await submitSpecialEditOnce(p,signed,"fixture",async h=>h===plan.requestHash,submit,env)).taskId,task);assert.equal(sent,1);
  const mock=async url=>{assert(url.startsWith("https://queue.fal.run/bria/video/requests/"+task));return url.endsWith("/status")?Response.json({request_id:task,status:"COMPLETED"}):Response.json({video:{url:"https://v3b.fal.media/files/example.webm"}})};
  assert.equal((await pollSpecialEdit("background",task,"fixture",mock,env)).expectedMime,"video/webm");
  await assert.rejects(()=>pollSpecialEdit("background",task,"fixture",async url=>url.endsWith("/status")?Response.json({request_id:task,status:"COMPLETED"}):Response.json({video:{url:"http://127.0.0.1/private"}}),env));
  await assert.rejects(()=>pollSpecialEdit("background",task,"fixture",async url=>url.endsWith("/status")?Response.json({request_id:task,status:"COMPLETED"}):new Response("",{status:503}),env));
  console.log("PASS: Bria/VOID payload, claim, exact task polling, media origin and unavailable result safety");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const {load}=require("./studio-agent-test-loader.cjs");
 const {preflightFalVideoEdit}=load("src/lib/studio-video-edit-fal-preflight.ts");
 const env={SUPABASE_URL:"https://bwzxdxqgrgbsvndinmrv.supabase.co",STUDIO_FAL_READ_PREFLIGHT_ENABLED:"1"};
 (async()=>{
  let calls=0;
  const mock=async(url,options)=>{calls++;assert.equal(options.method,"GET");assert.equal(url.origin,"https://api.fal.ai");if(url.pathname.endsWith("/pricing"))return Response.json({prices:[{endpoint_id:url.searchParams.get("endpoint_id"),unit_price:.01,unit:"fixture",currency:"USD"}],has_more:false,next_cursor:null});assert.equal(url.pathname,"/v1/models/billing-events");return Response.json({billing_events:[],has_more:false,next_cursor:null});};
  const result=await preflightFalVideoEdit("fixture","fixture-billing",mock,env);assert.equal(calls,5);assert.equal(result.prices.length,4);assert.equal(result.paidRequests,0);assert.equal(result.tariffsActivated,false);
  await assert.rejects(()=>preflightFalVideoEdit("","fixture",mock,env));assert.equal(calls,5);
  await assert.rejects(()=>preflightFalVideoEdit("fixture","fixture",mock,{...env,VERCEL_ENV:"production"}));assert.equal(calls,5);
  await assert.rejects(()=>preflightFalVideoEdit("fixture","fixture",async()=>new Response("",{status:403}),env));
  console.log("PASS: read-only Fal price and billing preflight; missing credentials, denied access and production rejected");
 })().catch(e=>{console.error(e);process.exitCode=1});
}

{
 const encode=vm.runInNewContext(js+"; encodeTimelineSrt;",{TextEncoder},{timeout:1000});
 const original=[{start:60.001,end:62.4,text:"Türkçe altyazı"},{start:0,end:1.25,text:"Merhaba dünya"}];
 const srt=encode(original,63);
 assert(srt.includes("00:01:00,001 --> 00:01:02,400"));
 assert.equal(JSON.stringify(parser(srt)),JSON.stringify([original[1],original[0]]));
 assert.throws(()=>encode([{start:0,end:2,text:"a"},{start:1,end:3,text:"b"}],3));
 assert.throws(()=>encode([{start:0,end:4,text:"outside"}],3));
 assert.throws(()=>encode([{start:0,end:.0001,text:"too short"}],3));
 assert.throws(()=>encode([{start:0,end:1,text:"<b>markup</b>"}],3));
 assert.throws(()=>encode([{start:0,end:1,text:""}],3));
 assert(source.includes("onClick={downloadSubtitles}"));
 console.log("PASS: UTF-8 SRT download, sorted millisecond roundtrip and invalid cue rejection");
}
