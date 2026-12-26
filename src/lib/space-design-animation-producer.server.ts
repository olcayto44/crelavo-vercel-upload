import "server-only";
import {readSpaceAnimationFrames} from "./space-design-animation-media.server";
import {createSpaceFrameToken} from "./space-design-frame-token.server";
import {readSpaceExportOptions} from "./space-design-export-options.server";
import {prepareBoundSpaceAnimation} from "./space-design-animation-export.server";
import {submitSpaceAnimation} from "./space-design-poyo-dispatch.server";
import type {SpaceGeometryReview} from "./space-design-quality";
export async function startBoundSpaceAnimation(userId:string,jobId:string,review:SpaceGeometryReview,ratio:string){
 if(process.env.SPACE_DESIGN_WORKER_ENABLED!=="true")throw Error("worker_disabled");
 const origin=new URL(process.env.SPACE_DESIGN_MEDIA_ORIGIN||"");
 if(origin.protocol!=="https:"||origin.username||origin.password||origin.port||origin.pathname!=="/"||origin.search||origin.hash)throw Error("invalid_media_origin");
 const apiKey=process.env.POYO_API_KEY;
 if(!apiKey)throw Error("provider_not_configured");
 const options=await readSpaceExportOptions(userId,jobId);
 if(options.action!=="animation")throw Error("animation_options_required");
 const frames=await readSpaceAnimationFrames(userId,jobId);
 const url=(frame:"first"|"last")=>origin.origin+"/model-assets/space-animation/"+createSpaceFrameToken({userId,jobId,frame,sha:frames[frame].sha});
 const prepared=await prepareBoundSpaceAnimation(userId,jobId,{originalUrl:url("first"),designUrl:url("last"),originalBytes:frames.first.bytes,designBytes:frames.last.bytes,review},origin.origin,ratio,options.options.duration);
 return submitSpaceAnimation(userId,jobId,prepared.request,apiKey);
}
// Commercial activation remains fail-closed in the dispatch adapter.
// Worker scheduling, provider entitlement, terminal validation and settlement are separate.
