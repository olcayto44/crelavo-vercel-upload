const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs"),fs=require("node:fs");
const {localVideoDraftKey:k}=load("src/lib/studio-local-video-draft.ts");
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222",p="33333333-3333-4333-8333-333333333333",q="44444444-4444-4444-8444-444444444444";
assert.notEqual(k(a,"video_tools",p,true,null),k(a,"video_tools",q,true,null));assert.notEqual(k(a,"video_tools",p,true,null),k(a,"video_clipping",p,true,null));assert.notEqual(k(a,"video_tools",p,true,null),k(b,"video_tools",p,true,null));assert.notEqual(k(a,"video_tools",p,true,null),k(a,"video_tools",p,true,null,true));assert.throws(()=>k(a,"video_tools",null,true,null));assert.throws(()=>k(b,"video",null,true,a+":studio-video:private-"+p));
assert.equal(k(a,"video",null,true,a+":studio-video:private-"+p),a+":studio-video:private-"+p);
assert.equal(k(a,"video",null,false,null,true),a+":recovery");
const editor=fs.readFileSync("src/components/studio/LocalVideoEditor.tsx","utf8"),parent=fs.readFileSync("src/lib/studio-agent/conversation-client.ts","utf8");
for(const x of ["key={props.isolateAccount?(user?.id","localKey(true)","draftKey||localKey()","localKey(recovery)"])assert(editor.includes(x),x);
assert(parent.includes("studioDraftId="));assert(parent.includes("localCategoryKey()+':draft-id'"));
console.log("PASS: local draft key separation, recovery separation, scoped editor wiring; browser acceptance pending.");

const {localVideoProjectPrefix:prefix,localVideoProjectBase:base}=load("src/lib/studio-local-video-draft.ts");
const manual=k(a,"video_tools",p,true,null),recovery=k(a,"video_tools",p,true,null,true);
assert.equal(prefix(a,"video_tools",true),a+":studio-edit:video_tools:");
assert.equal(base(a,"video_tools",true,manual),manual);
assert.equal(base(a,"video_tools",true,recovery),manual);
assert.equal(base(b,"video_tools",true,manual),null);
assert.equal(base(a,"video_clipping",true,manual),null);
assert.equal(base(a,"video_tools",false,manual),null);
assert.equal(base(a,"video_tools",true,manual+":recovery:recovery"),null);
assert.equal(base(a,"video_tools",true,k(a,"video",null,true,null)),null);
assert.equal(prefix(a,"video",true),null);
for(const x of ["p.owner===owner","p.id===cursor.key","selectedLocalProject.current=selectedBase","return selected+(recovery?", "if(!(await saveTimeline()))return;", "await reopenTimeline(false,false,id,true)", "My saved projects (this browser)"])assert(editor.includes(x),x);
console.log("PASS: account/category-scoped local project listing and selected project identity wiring.");

assert.notEqual(k(a,"music_video",p,true,null),k(a,"video_tools",p,true,null));assert.equal(prefix(a,"music_video",true),a+":studio-edit:music_video:");assert.equal(base(a,"music_video",true,k(a,"music_video",p,true,null)),k(a,"music_video",p,true,null));assert.equal(base(b,"music_video",true,k(a,"music_video",p,true,null)),null);assert.throws(()=>k(a,"music_video",null,true,null));
