// Browser-safe private library transfer. A signed link is a temporary bearer capability.
export function assertLibrarySignedUrl(raw:unknown,owner:string,media:string){
 if(typeof raw!=="string"||!(/^[0-9a-f-]{36}$/i.test(owner)&&/^[0-9a-f-]{36}$/i.test(media)))throw Error("Library delivery scope");
 const u=new URL(raw),expected="/storage/v1/object/sign/model-original-quarantine/"+owner+"/"+media+"/original";
 if(u.origin!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||u.pathname!==expected||u.username||u.password||u.hash||!u.searchParams.get("token")||Array.from(u.searchParams.keys()).some(k=>k!=="token")||u.searchParams.getAll("token").length!==1)throw Error("Library delivery scope");
 return u.href;
}
export async function fetchVerifiedLibraryBlob(query:URLSearchParams,owner:string,media:string,options:RequestInit,expected?:{bytes?:number;mime?:string;sha256?:string}){
 const q=new URLSearchParams(query);q.set("delivery","1");
 const ticket=await fetch("/api/studio/image-library?"+q,options),data=await ticket.json(),d=data.delivery;
 if(!ticket.ok||!data.ok||data.dispatchEnabled!==false||!d||d.mediaId!==media||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>25000000||!["image/png","image/jpeg","image/webp"].includes(d.mime)||!(/^[a-f0-9]{64}$/.test(d.sha256))||expected?.bytes!==undefined&&d.bytes!==expected.bytes||expected?.mime!==undefined&&d.mime!==expected.mime||expected?.sha256!==undefined&&d.sha256!==expected.sha256)throw Error("Library delivery unavailable");
 const url=assertLibrarySignedUrl(d.url,owner,media);
 // Never forward the application's bearer token or cookies to storage.
 const r=await fetch(url,{cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(45000)});
 if(!r.ok||!r.body)throw Error("Library download unavailable");
 const reader=r.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let n=0;
 try{for(;;){const p=await reader.read();if(p.done)break;n+=p.value.length;if(n>d.bytes||n>25000000)throw Error("Library size mismatch");parts.push(new Uint8Array(p.value));}}finally{await reader.cancel().catch(()=>{});}
 if(n!==d.bytes)throw Error("Library size mismatch");
 const blob=new Blob(parts,{type:d.mime}),digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join("");
 if(digest!==d.sha256)throw Error("Library content changed");
 return {blob,sha256:digest,bytes:n,mime:d.mime};
}
