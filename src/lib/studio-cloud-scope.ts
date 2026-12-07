import type {CloudProjectScope} from "./studio-cloud-timeline";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function valid(owner:string,category:string){return uuid.test(owner)&&(category==="video_tools"||category==="video_clipping")}
export function cloudTimelineSelectionKey(owner:string,category:string){return valid(owner,category)?"crelavo:cloud-timeline:v1:"+owner+":"+category:null;}
export function cloudTimelineScope(owner:string,category:string,projectId:string):CloudProjectScope|null{
 if(!valid(owner,category)||!uuid.test(projectId))return null;
 return {owner,category:category as CloudProjectScope["category"],projectId};
}
