export const businessInboxId="59b9a205-6a62-4201-9d91-544e12876240";
export const businessInboxAddress="business@crelavo.com";
export const validInboxId=(value:unknown):value is string=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const text=(v:unknown,n=500)=>typeof v==="string"?v.slice(0,n):"";
const strings=(v:unknown)=>Array.isArray(v)?v.filter((s):s is string=>typeof s==="string").map(s=>s.slice(0,320)).slice(0,50):[];
export function mailbox(value:unknown){
 if(typeof value!=="string"||/[\r\n]/.test(value))return null;
 const m=value.trim().match(/^(?:[^<>]*<([^<>]+)>|([^<>]+))$/);
 const address=(m?.[1]??m?.[2]??"").trim().toLowerCase();
 return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(address)&&address.length<=254?address:null;
}
export function replyRecipient(raw:unknown){
 const m=obj(raw);if(m.direction!=="inbound")return null;
 const sender=mailbox(m.from);if(!sender||sender===businessInboxAddress||/^(?:no[-_.]?reply|do[-_.]?not[-_.]?reply|mailer-daemon|postmaster)@/i.test(sender))return null;
 if(!Array.isArray(m.reply_to))return null;
 if(m.reply_to.length&& (m.reply_to.length!==1||mailbox(m.reply_to[0])!==sender))return null;
 return sender;
}
export function normalizeThread(raw:unknown){
 const r=obj(raw);if(!validInboxId(r.id))return null;
 return {id:r.id,subject:text(r.subject),from:text(r.from,320),to:strings(r.to),receivedAt:text(r.received_at,80),folder:text(r.folder,20),count:typeof r.email_count==="number"?r.email_count:null,read:r.read===true,hasDraft:r.has_draft===true,labels:Array.isArray(r.labels)?r.labels.map(x=>text(obj(x).name,64)).filter(Boolean):[]};
}
export function normalizeMessage(raw:unknown){
 const r=obj(raw);if(!validInboxId(r.id)||!["inbound","outbound"].includes(String(r.direction)))return null;
 return {id:r.id,direction:String(r.direction),subject:text(r.subject),from:text(r.from,320),to:strings(r.to),receivedAt:text(r.received_at,80),text:text(r.text,16000),htmlOnly:!r.text&&Boolean(r.html),truncated:typeof r.text==="string"&&r.text.length>16000,attachmentCount:Array.isArray(r.attachments)?r.attachments.length:0,replyRecipient:replyRecipient(r)};
}
