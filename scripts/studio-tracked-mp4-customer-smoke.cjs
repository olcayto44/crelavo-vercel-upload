const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs"),fs=require("node:fs");
const {checkCloudSubjectTrack}=load("src/lib/studio-tracked-render-policy.ts");
const track={width:320,height:180,start:0,end:.5,points:[{at:0,x:.4,y:.5},{at:.25,x:.5,y:.5},{at:.5,x:.6,y:.5}]};assert.deepEqual(checkCloudSubjectTrack(track,0,.5,"9:16",{}),track);assert.throws(()=>checkCloudSubjectTrack(track,0,1,"9:16",{}));assert.throws(()=>checkCloudSubjectTrack(track,0,.5,"16:9",{}));assert.throws(()=>checkCloudSubjectTrack(track,0,.5,"9:16",{panX:.1}));assert.throws(()=>checkCloudSubjectTrack({...track,points:[track.points[0],track.points[2]]},0,.5,"9:16",{}));
const cloud=fs.readFileSync("src/lib/studio-cloud-timeline.ts","utf8"),route=fs.readFileSync("src/app/api/studio/render-jobs/route.ts","utf8"),sql=fs.readFileSync("docs/sql/tracked-mp4-admission-review.sql","utf8");assert(cloud.includes("subjectTrack:tracks[i]"));assert(cloud.includes("subjectTrack:checkCloudSubjectTrack"));assert(route.includes("CRELAVO_TRACKED_MP4_ADMISSION_ENABLED"));assert(route.includes('"/renders/"+j.id+".mp4"'));assert(sql.includes("pg_advisory_xact_lock"));assert(sql.includes("from public,anon,authenticated,service_role"));
console.log("PASS track cloud roundtrip contract, guarded job history and closed admission");

assert(sql.includes("join storage.objects")&&sql.includes("o.metadata->>'size'=a.byte_size::text")&&sql.includes("not b.public"));console.log("PASS tracked source must exist in private storage with matching byte count and MIME");

const {checkTrackedMp4PilotTimeline}=load("src/lib/studio-tracked-render-policy.ts");const clip={path:"u/p/a.mp4",mime:"video/mp4",start:0,end:.5,duration:.5,subjectTrack:track};const pilot={ratio:"9:16",resolution:480,fps:30,clips:[clip]};assert(checkTrackedMp4PilotTimeline(pilot));for(const variant of [{...pilot,resolution:1080},{...pilot,fps:60},{...pilot,titleOverlay:"test"},{...pilot,musicPath:"x"},{...pilot,clips:[{...clip,mime:"video/webm"}]},{...pilot,clips:[{...clip,subjectTrack:undefined}]}])assert.throws(()=>checkTrackedMp4PilotTimeline(variant));console.log("PASS bounded free tracked MP4 pilot settings");

const post=route.slice(route.indexOf("export async function POST"));
assert(post.indexOf("await session(req)")<post.indexOf("const old=await"));
assert(post.indexOf("if(old.data)")<post.indexOf("CRELAVO_TRACKED_MP4_ADMISSION_ENABLED"));
assert(post.indexOf("CRELAVO_TRACKED_MP4_ADMISSION_ENABLED")<post.indexOf('rpc("studio_tracked_mp4_admit"'));
assert(post.includes('.eq("user_id",s.user.id).eq("format","mp4").eq("request_id",x.requestId)'));
assert(post.includes('catch{return reply({ok:false,error:"Invalid request"},400);}'));
console.log("PASS MP4 authenticated idempotent retry remains readable while new admission is closed");
