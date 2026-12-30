// Browser-side verified MP4 handoff. Only an exact owner/reservation/hash path is accepted.
type Proof={sha256:unknown;byteLength:unknown};
export function validPrivateVideoImportProof(raw:unknown,owner:string,id:string,url:URL){
 if(!raw||typeof raw!=="object")return false;
 const p=raw as Proof,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(!uuid.test(owner)||!uuid.test(id)||typeof p.sha256!=="string"||! /^[a-f0-9]{64}$/.test(p.sha256)||typeof p.byteLength!=="number"||!Number.isSafeInteger(p.byteLength)||p.byteLength<32||p.byteLength>50*1024*1024)return false;
 return url.origin==="https://yahegfagwxvixjnybkaw.supabase.co"&&!url.username&&!url.password&&!url.hash&&url.pathname==="/storage/v1/object/sign/studio-video-live-private/"+owner+"/"+id+"/"+p.sha256+".mp4"&&Array.from(url.searchParams.keys()).length===1&&!!url.searchParams.get("token");
}
export async function verifyPrivateVideoImportBytes(file:Blob,proof:Proof){
 if(file.type!=="video/mp4"||file.size!==proof.byteLength||file.size<32||file.size>50*1024*1024||typeof proof.sha256!=="string"||! /^[a-f0-9]{64}$/.test(proof.sha256)||!globalThis.crypto?.subtle)return false;
 const hash=await globalThis.crypto.subtle.digest("SHA-256",await file.arrayBuffer());
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("")===proof.sha256;
}

export function validUpscaleEditorImportProof(raw:unknown,owner:string,project:string,id:string,url:URL){
 if(!raw||typeof raw!=="object")return false;
 const p=raw as Proof&{id?:unknown;mime?:unknown},uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(![owner,project,id].every(x=>uuid.test(x))||p.id!==id||p.mime!=="video/mp4"||typeof p.sha256!=="string"||!/^[a-f0-9]{64}$/.test(p.sha256)||typeof p.byteLength!=="number"||!Number.isSafeInteger(p.byteLength)||p.byteLength<32||p.byteLength>50000000)return false;
 return url.origin==="https://yahegfagwxvixjnybkaw.supabase.co"&&!url.username&&!url.password&&!url.hash&&url.pathname==="/storage/v1/object/sign/studio-video-edit-results/"+owner+"/"+project+"/"+id+".mp4"&&Array.from(url.searchParams.keys()).length===1&&!!url.searchParams.get("token");
}

export type StudioPrivateImportTarget={kind:"video"|"assembly";id:string}|{kind:"upscale";id:string;project:string};
export function studioPrivateImportTarget(params:URLSearchParams):StudioPrivateImportTarget|null{
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const keys=["privateReservationId","assemblyBatchId","upscaleReservationId"] as const;
 const selected=keys.filter(k=>params.has(k));
 if(selected.length!==1||params.getAll(selected[0]).length!==1)return null;
 const key=selected[0],id=params.get(key)??"";
 if(!uuid.test(id))return null;
 if(key==="upscaleReservationId"){
  const project=params.get("upscaleProjectId")??"";
  return params.getAll("upscaleProjectId").length===1&&uuid.test(project)?{kind:"upscale",id,project}:null;
 }
 if(params.has("upscaleProjectId"))return null;
 return {kind:key==="assemblyBatchId"?"assembly":"video",id};
}
export function validAssemblyEditorImportProof(raw:unknown,owner:string,id:string,url:URL){
 if(!raw||typeof raw!=="object")return false;
 const p=raw as Proof&{ok?:unknown;id?:unknown;kind?:unknown;mode?:unknown;spend?:unknown};
 return p.ok===true&&p.id===id&&p.kind==="assembly"&&p.mode==="preview"&&p.spend===false&&typeof p.byteLength==="number"&&p.byteLength>=1024&&validPrivateVideoImportProof(p,owner,id,url)&&!!url.searchParams.get("token")?.trim();
}
