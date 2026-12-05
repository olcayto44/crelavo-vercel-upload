const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {studioConversationClientScript}=load("src/lib/studio-agent/conversation-client.ts");
new Function(studioConversationClientScript);
const editor=fs.readFileSync("src/components/studio/LocalVideoEditor.tsx","utf8");
for(const text of ["privateReservationId:row.id","privateImportPending||privateImportSent","&mode=preview","sourceEpoch!==epoch","sourceId:'private-'+privateId","if(!privateId&&event.data?.type==='crelavo-video-editor-ready'"])assert(studioConversationClientScript.includes(text),text);
for(const text of ['event.source!==window.parent','event.data.userId!==owner','event.data.sourceId!=="private-"+privateId','privateSha?50*1024*1024','crypto.subtle.digest("SHA-256"','auth.data.user?.id!==owner','Private source integrity mismatch'])assert(editor.includes(text),text);
console.log("PASS: private timeline wiring and parent script syntax; browser, signed URL and actual import acceptance pending.");
