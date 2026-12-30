import {verifySpaceEvent} from "@/lib/b2b-space-delivery";
import {businessInboxAddress,mailbox} from "@/lib/b2b-inbox";
import {uuid} from "@/lib/b2b-space-dispatch";
export const verifyBusinessEvent=verifySpaceEvent;
const statuses={"email.sent":"sent","email.delivery_delayed":"delayed","email.failed":"failed","email.delivered":"delivered","email.suppressed":"suppressed","email.bounced":"bounced","email.complained":"complained"} as const;
export function parseBusinessEvent(raw:string,id:string){
 const event=JSON.parse(raw),data=event?.data;
 if(!data||typeof event.type!=="string")throw Error("Invalid payload");
 if(mailbox(data.from)!==businessInboxAddress||!Object.hasOwn(statuses,event.type))return null;
 const recipient=Array.isArray(data.to)&&data.to.length===1?data.to[0]:null;
 if(!uuid(data.email_id)||typeof recipient!=="string"||recipient.length>254||recipient!==recipient.trim().toLowerCase()||!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(recipient)||typeof event.created_at!=="string"||!Number.isFinite(Date.parse(event.created_at)))throw Error("Invalid event");
 return {p_event:id,p_provider:data.email_id,p_recipient:recipient,p_status:statuses[event.type as keyof typeof statuses],p_at:new Date(event.created_at).toISOString()};
}
