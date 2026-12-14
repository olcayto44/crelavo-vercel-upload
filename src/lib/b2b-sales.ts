export const salesStages=[
 {id:"research",label:"Araştırma"},{id:"reviewed",label:"İncelendi"},{id:"inquiry",label:"Müşteri talebi"},{id:"quote",label:"Teklif"},{id:"negotiation",label:"Görüşme"},{id:"won_reported",label:"Satış bildirildi"},{id:"lost",label:"Kapanan / kayıp"},{id:"do_not_contact",label:"İletişim kurulmasın"}
] as const;
export function offerDraft(input:{name:string;service:string;country:string}){
 return input.country==="TR"?
 `${input.name} için taslak — inceleme gerekli\nÖnerilen hizmet: ${input.service}.\nMüşteri gerçekten talep ederse ürün veya marka bilgileri, hedef kitle, içerik adedi, format, dil ve teslim tarihi netleştirilsin. Fiyat ve teslim taahhüdü verilmeden önce kapsam doğrulansın.\nBu metin iç çalışma taslağıdır; pazarlama izni değildir.`:
 `Internal draft for ${input.name} — review required\nSuggested service: ${input.service}.\nIf the company requests a quote, confirm the product or brand, target audience, asset count, format, language and deadline. Confirm scope before quoting price or delivery commitments.\nInternal research only; not consent to marketing.`;
}
export function validSalesUpdate(input:unknown){
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const x=input as Record<string,unknown>;
 if(typeof x.key!=="string"||x.key.length>300||!x.key||!salesStages.some(s=>s.id===x.stage)||typeof x.notes!=="string"||x.notes.length>3000||typeof x.offerDraft!=="string"||x.offerDraft.length>5000||typeof x.saleReference!=="string"||x.saleReference.length>200)return null;
 if(x.stage==="won_reported"&&!x.saleReference.trim())return null;
 return {key:x.key,stage:String(x.stage),notes:x.notes,offer_draft:x.offerDraft,sale_reference:x.saleReference.trim()};
}
