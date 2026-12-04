import {requireVerifiedRequestUser} from "@/lib/supabase";
// The legacy route submitted a paid provider job before any durable reservation.
// Leave the original UI route compatible with an explicit, non-charging hold
// until the central persisted approval and billing adapter is connected.
export async function POST(request:Request){
 const reply=(body:unknown,status:number)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
 try{
  if(Number(request.headers.get("content-length")||0)>4096)return reply({error:"Request too large."},413);
  const reader=request.body?.getReader();if(!reader)return reply({error:"Invalid request."},400);
  const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>4096){await reader.cancel();return reply({error:"Request too large."},413);}chunks.push(p.value);}}finally{reader.releaseLock();}
  const body=JSON.parse(Buffer.concat(chunks,size).toString("utf8")),owner=typeof body?.user_id==="string"?body.user_id:"";
  if(!/^[0-9a-f-]{36}$/i.test(owner))return reply({error:"Verified user required."},400);
  const verified=await requireVerifiedRequestUser(request,owner);if(!verified.ok)return verified.response;
  return reply({error:"Lip Sync requires central production approval and a verified credit reservation. Production was not started.",code:"lip_sync_central_approval_pending",dispatchEnabled:false,chargedCredits:0},503);
 }catch{return reply({error:"Lip Sync request could not be verified."},400);}
}
