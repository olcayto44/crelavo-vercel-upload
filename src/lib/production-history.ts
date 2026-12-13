export type Row={id:string;source:string;title:string;state:string;created:string;credits:number|null;category:string;delivery:string|null};
export type Snapshot={owner:string;rows:Row[];unavailable:string[];loading:boolean};
export const sources=[
 {name:"MAGI-2",path:"/api/studio/video-live-reservation",category:"video"},
 {name:"Runway",path:"/api/studio/runway-customer",category:"video"},
 {name:"Wan",path:"/api/studio/wan-customer",category:"video"},
 {name:"FLUX",path:"/api/studio/flux-customer",category:"image"},
 {name:"Music",path:"/api/studio/music-customer",category:"music_video"},
 {name:"Voice",path:"/api/studio/spoken-customer?kind=speech",category:"voice_clone"},
 {name:"Voice clone",path:"/api/studio/spoken-customer?kind=voiceclone",category:"voice_clone"},
 {name:"Avatar",path:"/api/studio/spoken-customer?kind=avatar",category:"avatar"},
 {name:"Brand Kit",path:"/api/studio/bundle-customer?kind=brand_kit",category:"brand_kit"},
 {name:"Campaign",path:"/api/studio/bundle-customer?kind=campaign",category:"campaign"}
] as const;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function str(v:unknown,fallback=""){return typeof v==="string"?v.slice(0,240):fallback;}
function count(v:unknown){return typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:null;}
export function parseRows(value:unknown,source:string,category:string):Row[]{
 if(!Array.isArray(value))throw Error("Invalid history");
 return value.flatMap((item:unknown)=>{
  if(!item||typeof item!=="object")throw Error("Invalid history row");
  const x=item as Record<string,unknown>,id=str(x.id);
  if(!uuid.test(id))throw Error("Invalid history id");
  const created=str(x.created_at);
  if(!created||!Number.isFinite(Date.parse(created)))throw Error("Invalid history date");
  const type=str(x.production_type,category);
  const state=str(x.state??x.status,"unknown");
  const output=x.output_json&&typeof x.output_json==="object"?x.output_json as Record<string,unknown>:{};
  let delivery:string|null=null;
  if(source==="Production requests"&&state==="ready"){
   if(type==="website"&&Array.isArray(output.websiteFiles)&&output.websiteFiles.some(f=>f&&f.path==="index.html"&&typeof f.content==="string"&&f.content.trim()))delivery="zip";
   else if(["music_video","voice_clone"].includes(type)&&!output.testAudioUrl&&[output.audioUrl,output.voiceAudioUrl].some(u=>typeof u==="string"&&u.startsWith("https://")))delivery="audio";
   else if(["video","talking_video","documentary","animation","drama","studio","cinematic_video","video_tools","video_clipping","drone_video"].includes(type)&&typeof output.finalVideoUrl==="string"&&output.finalVideoUrl.startsWith("https://"))delivery="mp4";
   else if(["image","visual_clone"].includes(type)&&typeof output.finalImageUrl==="string"&&output.finalImageUrl.startsWith("https://"))delivery="image";
  }else if(state==="settled"&&(x.downloadEnabled===true||source==="Brand Kit"||source==="Campaign"))delivery=source==="FLUX"?"png":source==="Music"||source==="Voice"?"mp3":source==="Voice clone"?"wav":source==="Brand Kit"||source==="Campaign"?"zip":"mp4";
  return [{id,source,delivery,title:source==="Production requests"?str(x.title,type):source,state,created,credits:count(x.credits??x.estimated_credits),category:category||(/website/i.test(type)?"website":"")}];
 });
}

export function verifiedHistoryDeliveryUrl(data:Record<string,unknown>,owner:string,row:Row,mode:"download"|"preview"){
 const video=["MAGI-2","Runway","Wan"].includes(row.source);
 const lanes:Record<string,string>={FLUX:"flux",Music:"music",Voice:"speech","Voice clone":"voiceclone",Avatar:"avatar","Brand Kit":"bundle",Campaign:"bundle"};
 const extensions:Record<string,string>={FLUX:"png",Music:"mp3",Voice:"mp3","Voice clone":"wav",Avatar:"mp4","Brand Kit":"zip",Campaign:"zip"};
 const lane=lanes[row.source],ext=video?"mp4":extensions[row.source];
 if(!uuid.test(owner)||!uuid.test(row.id)||row.state!=="settled"||!ext||row.delivery!==ext||(!video&&!lane)||data.ok!==true||data.id!==row.id||typeof data.sha256!=="string"||!/^[a-f0-9]{64}$/.test(data.sha256)||typeof data.url!=="string"||(video&&data.mode!==mode)||(!video&&mode==="preview"))throw Error("delivery");
 const u=new URL(data.url);
 const expected="/storage/v1/object/sign/"+(video?"studio-video-live-private/":"studio-final-private/"+lane+"/")+owner+"/"+row.id+"/"+data.sha256+"."+ext;
 if(u.origin!=="https://yahegfagwxvixjnybkaw.supabase.co"||u.username||u.password||u.pathname!==expected||!u.searchParams.get("token"))throw Error("scope");
 return u.href;
}
