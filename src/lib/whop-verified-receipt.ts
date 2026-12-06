import "server-only";
import {whopPaymentAccountMatches,whopPaymentVariantId} from "./whop-payment-state";
export type WhopReceipt=Record<string,unknown>;
const object=(v:unknown):WhopReceipt=>v&&typeof v==="object"&&!Array.isArray(v)?v as WhopReceipt:{};
export function verifiedReceiptEmail(p:WhopReceipt){
 const emails=[object(p.user).email,p.email,p.customer_email].filter(v=>v!==undefined&&v!==null&&v!=="");
 if(!emails.length||emails.some(v=>typeof v!=="string"))return "";
 const normalized=emails.map(v=>String(v).trim().toLowerCase());
 return new Set(normalized).size===1&&normalized[0].length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized[0])?normalized[0]:"";
}
export async function retrieveVerifiedWhopReceipt(id:string,transport:typeof fetch=fetch,env:Record<string,string|undefined>=process.env){
 const key=env.WHOP_API_KEY?.trim(),company=env.WHOP_COMPANY_ID?.trim();
 if(!key||!company||!/^pay_[A-Za-z0-9_-]{3,156}$/.test(id))throw Error("whop_receipt_configuration_required");
 const res=await transport("https://api.whop.com/api/v1/payments/"+encodeURIComponent(id),{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!res.ok){await res.body?.cancel().catch(()=>{});throw Error("whop_receipt_lookup_unconfirmed");}
 const reader=res.body?.getReader();if(!reader)throw Error("whop_receipt_body_missing");
 const parts:Uint8Array[]=[];let size=0;
 try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>262144)throw Error("whop_receipt_too_large");parts.push(next.value);}}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const p=object(JSON.parse(Buffer.concat(parts).toString("utf8")));
 if(p.id!==id||!whopPaymentAccountMatches(p,company)||!whopPaymentVariantId(p))throw Error("whop_receipt_identity_unconfirmed");
 return p;
}
