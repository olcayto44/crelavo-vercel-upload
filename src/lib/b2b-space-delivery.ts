import {createHmac,timingSafeEqual} from "node:crypto";
import {uuid} from "@/lib/b2b-space-dispatch";
const statusMap={ "email.sent":"sent","email.delivery_delayed":"delayed","email.failed":"failed","email.delivered":"delivered","email.suppressed":"suppressed","email.bounced":"bounced","email.complained":"complained"} as const;
export function verifySpaceEvent(raw:string,headers:Headers,secret:string,now=Date.now()){
 const id=headers.get("svix-id")??"",timestamp=headers.get("svix-timestamp")??"",signature=headers.get("svix-signature")??"";
 if(!/^[A-Za-z0-9_-]{1,150}$/.test(id)||!/^\d{10}$/.test(timestamp)||Math.abs(now/1000-Number(timestamp))>300||signature.length>4096||!/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(secret))return null;
 const key=Buffer.from(secret.slice(6),"base64");
 if(key.length<24)return null;
 const expected=createHmac("sha256",key).update(id+"."+timestamp+"."+raw).digest();
 const valid=signature.split(/\s+/).some(s=>{
  if(!/^v1,[A-Za-z0-9+/]+={0,2}$/.test(s))return false;
  const candidate=Buffer.from(s.slice(3),"base64");
  return candidate.length===expected.length&&timingSafeEqual(candidate,expected);
 });
 return valid?id:null;
}
export function parseSpaceEvent(raw:string,id:string){
 const event=JSON.parse(raw),data=event?.data;
 if(!data||typeof event.type!=="string")throw Error("Invalid payload");
 if(data.from!=="space@crelavo.com"||!Object.hasOwn(statusMap,event.type))return null;
 const recipient=Array.isArray(data.to)&&data.to.length===1?data.to[0]:null;
 if(!uuid(data.email_id)||typeof recipient!=="string"||recipient.length>254||recipient!==recipient.trim().toLowerCase()||!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(recipient)||typeof event.created_at!=="string"||!Number.isFinite(Date.parse(event.created_at)))throw Error("Invalid event");
 return {p_event:id,p_provider:data.email_id,p_recipient:recipient,p_status:statusMap[event.type as keyof typeof statusMap],p_at:new Date(event.created_at).toISOString()};
}
