import "server-only";
import {readBoundAnimationResult} from "./space-design-animation-result.server";
import {readSpaceAnimationFrames} from "./space-design-animation-media.server";
import {readSpaceExportOptions} from "./space-design-export-options.server";
import {reviewSpaceAnimation} from "./space-design-animation-review.server";
import {reviewSpaceImages} from "./space-design-review.server";
export async function prepareSpaceAnimationDelivery(userId:string,jobId:string,apiKey:string){
 const options=await readSpaceExportOptions(userId,jobId);
 if(options.action!=="animation")throw Error("animation_options_required");
 const frames=await readSpaceAnimationFrames(userId,jobId);
 const result=await readBoundAnimationResult(userId,jobId,apiKey);
 await reviewSpaceAnimation(result.bytes,frames.first.bytes,frames.last.bytes,options.options.duration);
 const geometry=await reviewSpaceImages(frames.first.bytes,frames.last.bytes);
 if(!geometry.approved)throw Error("source_geometry_rejected");
 return {bytes:result.bytes,original:frames.first.bytes,design:frames.last.bytes,review:geometry.review,providerTaskId:result.taskId,reportedCredits:result.reportedCredits};
}
// Worker-compatible result, not a standalone capture endpoint.
// Async resume, durable video evidence and verified provider cost must be wired before activation.
