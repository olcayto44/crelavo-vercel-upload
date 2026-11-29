import {createHash} from "node:crypto";
import {buildLibraryProviderPayload,compileLibraryScene,type LibraryReference} from "./library-model-planning";
type Plan=ReturnType<typeof compileLibraryScene>;
type SignedReference={id:string;url:string};
type RehearsalDeps={origin:string;sign:(path:string)=>Promise<string>;fetchMedia:typeof fetch};
export async function rehearseLibraryPayload(owner:string,plan:Plan,refs:readonly LibraryReference[],deps:RehearsalDeps){
 if(plan.dispatchEnabled!==false||plan.customerTariffApproved!==false)throw Error("dispatch_must_remain_disabled");
 const d=plan.draft,ids=d.mode==="frames"?d.frames:d.mode==="references"?[...d.images,...d.videos,...d.audio]:[];
 if(ids.length<1)throw Error("reference_required_for_rehearsal");
 const chosen=ids.map(id=>{const rows=refs.filter(r=>r.id===id&&r.owner===owner&&r.status==="verified");if(rows.length!==1)throw Error("reference_owner_or_permission");return rows[0]});
 if(chosen.reduce((n,r)=>n+r.bytes,0)>100_000_000)throw Error("rehearsal_byte_limit");
 const origin=new URL(deps.origin);if(origin.protocol!=="https:"||origin.origin!==deps.origin)throw Error("storage_origin");
 const signed:SignedReference[]=[];
 for(const ref of chosen){
  const path=owner+"/"+ref.id+"/original",url=new URL(await deps.sign(path));
  if(url.origin!==origin.origin||url.username||url.password||url.hash||url.pathname!=="/storage/v1/object/sign/model-original-quarantine/"+path||!url.searchParams.get("token"))throw Error("storage_origin");
  const r=await deps.fetchMedia(url.href,{method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!r.ok||r.headers.get("content-type")?.split(";")[0].trim()!==ref.mime)throw Error("reference_storage_unavailable");
  const rd=r.body?.getReader();if(!rd)throw Error("reference_storage_unavailable");
  let total=0;const h=createHash("sha256");
  try{for(;;){const v=await rd.read();if(v.done)break;total+=v.value.byteLength;if(total>ref.bytes)throw Error("reference_integrity");h.update(v.value)}}finally{await rd.cancel().catch(()=>{})}
  if(total!==ref.bytes||h.digest("hex")!==ref.sha256)throw Error("reference_integrity");
  signed.push({id:ref.id,url:url.href});
 }
 const payload=buildLibraryProviderPayload(plan,owner,chosen.map(m=>({id:m.id,owner,kind:m.kind,mime:m.mime,durationSeconds:m.durationMs===null?undefined:m.durationMs/1000,url:signed.find(s=>s.id===m.id)!.url})),origin.origin);
 // Only redacted metadata leaves this boundary. No submit, signed URL, or prompt logging.
 return {model:payload.model,referenceCounts:plan.referenceCounts,verifiedReferences:chosen.length,verifiedBytes:chosen.reduce((n,r)=>n+r.bytes,0),inputFields:Object.keys(payload.input).sort(),planHash:plan.hash,dispatchEnabled:false as const,providerCalled:false as const};
}
