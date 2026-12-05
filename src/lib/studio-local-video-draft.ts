// A draft identity is local browser scope, never server authorization.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function localVideoDraftKey(owner:string,category:string|null,draft:string|null,embedded:boolean,sourceKey:string|null,recovery=false){
 if(!owner)throw Error("draft_owner_required");
 if(embedded&&["video_tools","video_clipping","music_video"].includes(category??"")){
  if(!uuid.test(owner)||!draft||!uuid.test(draft))throw Error("draft_scope_required");
  return owner+":studio-edit:"+category+":"+draft.toLowerCase()+(recovery?":recovery":"");
 }
 if(embedded&&sourceKey){
  if(!sourceKey.startsWith(owner+":studio-video:")||!(/^[a-zA-Z0-9_-]{1,100}$/).test(sourceKey.slice((owner+":studio-video:").length)))throw Error("draft_source_scope_required");
  return sourceKey+(recovery?":recovery":"");
 }
 return owner+(recovery?":recovery":"");
}

export function localVideoProjectPrefix(owner:string,category:string|null,embedded:boolean):string|null{
 if(!embedded||!uuid.test(owner)||!["video_tools","video_clipping","music_video"].includes(category??""))return null;
 return owner+":studio-edit:"+category+":";
}
export function localVideoProjectBase(owner:string,category:string|null,embedded:boolean,id:string):string|null{
 const prefix=localVideoProjectPrefix(owner,category,embedded);
 if(!prefix||!id.startsWith(prefix))return null;
 const suffix=id.slice(prefix.length).replace(/:recovery$/,"");
 return uuid.test(suffix)&&suffix===suffix.toLowerCase()?prefix+suffix:null;
}
