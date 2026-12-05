import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import ffmpeg from "ffmpeg-static";
import {verifyBusinessVideoArtifact} from "../src/lib/business-video-artifact.ts";
if(!ffmpeg)throw Error("ffmpeg missing");
const dir=mkdtempSync(join(tmpdir(),"business-video-artifact-"));
try{
 const path=join(dir,"fixture.mp4");
 execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s=160x90:r=10:d=5","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart","-y",path]);
 const bytes=readFileSync(path),identity={owner:"11111111-1111-4111-8111-111111111111",jobId:"22222222-2222-4222-8222-222222222222",duration:5};
 const proof=await verifyBusinessVideoArtifact(bytes,ffmpeg,identity);
 assert.equal(proof.status,"decoded_mp4");assert.equal(proof.object,identity.owner+"/"+identity.jobId+"/"+proof.sha256+".mp4");assert.equal(proof.privateStorageVerified,false);assert.equal(proof.deliveryVerified,false);
 await assert.rejects(()=>verifyBusinessVideoArtifact(bytes,ffmpeg,{...identity,duration:10}),/creative_video_duration_mismatch/);
 await assert.rejects(()=>verifyBusinessVideoArtifact(bytes,ffmpeg,{...identity,jobId:"../other"}));
 await assert.rejects(()=>verifyBusinessVideoArtifact(Buffer.from("<html>not a video</html>"),ffmpeg,identity));
 console.log("PASS Business real MP4 fixture: decoded bytes, duration match, owner/job path and no false delivery");
}finally{rmSync(dir,{recursive:true,force:true})}
