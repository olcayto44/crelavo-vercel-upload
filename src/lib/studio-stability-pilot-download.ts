// Browser-only transfer of fixed synthetic pilot outputs, not settled customer files.
export const stabilityPilotOps=["core","remove_background","erase_object","upscale"] as const;
export type StabilityPilotOp=typeof stabilityPilotOps[number];
export async function fetchStabilityPilotBlob(operation:StabilityPilotOp,token:string,signal?:AbortSignal,send:typeof fetch=fetch){
 if(!stabilityPilotOps.includes(operation)||!token)throw Error("Pilot operation invalid");
 const response=await send("/api/studio/stability-editor-pilot?operation="+encodeURIComponent(operation),{headers:{Authorization:"Bearer "+token},cache:"no-store",signal,redirect:"error"});
 if(!response.ok)throw Error("Pilot not available");
 const data=await response.json(),d=data.delivery;
 if(data.ok!==true||data.fixtureOnly!==true||data.settlementReady!==false||data.dispatchEnabled!==false||!d||d.operation!==operation||d.mime!=="image/png"||!/^[a-f0-9]{64}$/.test(d.sha256)||!Number.isSafeInteger(d.bytes)||d.bytes<16||d.bytes>12582912||!Number.isInteger(d.width)||!Number.isInteger(d.height)||d.width<1||d.height<1||d.width>4096||d.height>4096)throw Error("Pilot proof invalid");
 const url=new URL(d.url),path="/storage/v1/object/sign/studio-stability-pilot-private/stability-acceptance-20261204-v1/"+operation+"-"+d.sha256+".png";
 if(url.origin!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||url.pathname!==path||url.username||url.password||url.hash||!url.searchParams.get("token")||url.searchParams.getAll("token").length!==1||Array.from(url.searchParams.keys()).some(k=>k!=="token"))throw Error("Pilot scope invalid");
 const result=await send(url.href,{credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal});
 if(!result.ok||!result.body||result.headers.get("content-type")?.split(";")[0]!=="image/png")throw Error("Pilot download unavailable");
 const reader=result.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let total=0;
 try{for(;;){const n=await reader.read();if(n.done)break;total+=n.value.length;if(total>d.bytes||total>12582912)throw Error("Pilot size mismatch");parts.push(new Uint8Array(n.value));}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 if(total!==d.bytes)throw Error("Pilot size mismatch");
 const blob=new Blob(parts,{type:"image/png"}),sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join("");
 if(sha!==d.sha256)throw Error("Pilot hash mismatch");
 return {blob,width:d.width as number,height:d.height as number};
}
