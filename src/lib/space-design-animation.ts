import {preparePoyoMagi} from "./model-poyo-task-contract";
import type {MagiRequest} from "./model-production-contract";
import {assessSpaceGeometry,type SpaceGeometryReview} from "./space-design-quality";
type Frame=MagiRequest["assets"][number]&{assetId:string};
export function prepareSpaceAnimation(original:Frame,design:Frame,review:SpaceGeometryReview,mediaOrigin:string,ratio:string,duration=5){
 if(original.kind!=="image"||design.kind!=="image"||!assessSpaceGeometry(review,original.assetId,design.assetId).approved)throw Error("geometry_review_required");
 if(![5,10,15].includes(duration))throw Error("unsupported_duration");
 return preparePoyoMagi({mode:"image",duration,ratio,audio:false,assets:[original,design],prompt:"Locked camera, same physical space throughout. Begin exactly at the first original frame and end at the second approved design frame. Smoothly introduce movable furniture and decor into their final positions. Preserve walls, windows, doors, columns, floor, ceiling, perspective, fixed structures and safety features. No camera movement, architectural morphing, new openings, people, text or unrelated objects."},mediaOrigin);
}
// Pure preparation only. Worker must authenticate asset ownership, bind review hashes to bytes,
// verify provider entitlement, reserve credits, validate output and settle before delivery.
