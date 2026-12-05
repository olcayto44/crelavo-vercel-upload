// Server-side, GET-only revalidation immediately before a paid avatar dispatch.
// No fallback to the default voice, another look, engine or provider.
import {z} from "zod";
const id=z.string().regex(/^[A-Za-z0-9_-]{1,160}$/);
const selection=z.object({lookId:id,voiceId:id,engine:z.enum(["avatar_iii","avatar_iv","avatar_v"])});
function envelope(raw:unknown){
 const r=raw as {data?:unknown;next_token?:unknown;pagination?:{next_token?:unknown}};
 if(!r||!Array.isArray(r.data)||r.data.length>100)throw Error("catalogue_unverified");
 return {rows:r.data as Record<string,unknown>[],next:r.next_token??r.pagination?.next_token};
}
export function exactPublicIdentity(raw:unknown,lookPage:unknown,voicePage:unknown){
 const s=selection.parse(raw),l=envelope(lookPage),v=envelope(voicePage);
 const isPublic=(x:Record<string,unknown>)=>x&&(!x.ownership||x.ownership==="public");
 const look=l.rows.find(x=>isPublic(x)&&x.id===s.lookId&&x.status==="completed"&&Array.isArray(x.supported_api_engines)&&x.supported_api_engines.includes(s.engine));
 const voice=v.rows.find(x=>isPublic(x)&&(x.id??x.voice_id)===s.voiceId&&(!x.type||x.type==="public")&&(!x.status||String(x.status).toLowerCase()==="active"));
 return {lookVerified:!!look,voiceVerified:!!voice};
}
async function readPage(path:string,key:string,send:typeof fetch){
 const response=await send("https://api.heygen.com"+path,{method:"GET",headers:{"X-Api-Key":key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(10000),cache:"no-store"});
 if(!response.ok){await response.body?.cancel();throw Error("catalogue_read_failed");}
 const rd=response.body?.getReader();if(!rd)throw Error("catalogue_body_missing");let size=0;const parts:Uint8Array[]=[];
 try{for(;;){const x=await rd.read();if(x.done)break;size+=x.value.length;if(size>4000000)throw Error("catalogue_response_limit");parts.push(x.value)}}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}
 return JSON.parse(Buffer.concat(parts).toString("utf8"));
}
export async function requireCurrentHeyGenPublicIdentity(raw:unknown,key:string,send:typeof fetch=fetch){
 const s=selection.parse(raw);if(!key.trim())throw Error("catalogue_key_missing");
 const paths=["/v3/avatars/looks?ownership=public&limit=50","/v3/voices?type=public&limit=50"];
 async function find(path:string,kind:"look"|"voice"){
  let token:unknown=null;const seen=new Set<string>();
  for(let page=0;page<9;page++){
   const data=await readPage(path+(token?"&token="+encodeURIComponent(String(token)):""),key,send);
   const p=envelope(data),proof=exactPublicIdentity(s,kind==="look"?data:{data:[]},kind==="voice"?data:{data:[]});
   if(kind==="look"?proof.lookVerified:proof.voiceVerified)return true;
   token=p.next;if(typeof token!=="string"||!token||token.length>1024||seen.has(token))return false;seen.add(token);
  }return false;
 }
 const [look,voice]=await Promise.all([find(paths[0],"look"),find(paths[1],"voice")]);
 if(!look||!voice)throw Error("selected_identity_unavailable_review_required");
 return {lookVerified:true,voiceVerified:true,renderCompatibilityVerified:false,maySubstitute:false};
}
