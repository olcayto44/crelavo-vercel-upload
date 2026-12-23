import {packageMail} from "./b2b-package-mail";
const messages={
 tr:["Teklifiniz hakkında","Merhaba, yaratıcı içerik paketleriyle ilgili bir sorunuz kaldı mı? Hedefinizi ve yayın tarihinizi paylaşırsanız kapsamı netleştirebiliriz.","Talebinizi aldık. Ürün bağlantısını, hedef kitlenizi ve tercih ettiğiniz formatı paylaşabilir misiniz?","Dosyalarınız hazır. Lütfen Business panelinde ZIP dosyasını inceleyin ve değişiklikleri tek talepte toplayın."],
 en:["Your creative proposal","Hello, do you have any questions about the creative packages? Share your goal and launch date so we can refine the scope.","Thanks for your request. Could you share a product link, audience and preferred format?","Your files are ready. Review the ZIP in Business and group your changes into one revision request."],
 de:["Ihr Angebot","Guten Tag, haben Sie Fragen zu unseren Paketen? Mit Ihrem Ziel und Starttermin können wir den Umfang präzisieren.","Danke für Ihre Anfrage. Bitte senden Sie uns Produktlink, Zielgruppe und Wunschformat.","Ihre Dateien sind bereit. Prüfen Sie die ZIP-Datei in Business und bündeln Sie Ihre Änderungswünsche."],
 ar:["متابعة العرض","مرحباً، هل لديكم أسئلة عن الباقات؟ شاركونا الهدف وتاريخ الإطلاق لتحديد نطاق العمل.","شكراً لطلبكم. هل يمكنكم إرسال رابط المنتج والجمهور المستهدف والتنسيق المطلوب؟","ملفاتكم جاهزة. راجعوا الملف المضغوط في لوحة Business واجمعوا التعديلات في طلب واحد."]
};
export function draft(market:string,kind:string){
 const lang=market==="TR"?"tr":market==="DE"?"de":market==="AE"||market==="QA"?"ar":"en";
 const m=messages[lang];
 if(kind==="offer")return packageMail(market);
 return {subject:kind==="follow"?m[0]:"Crelavo Business",body:[m[kind==="received"?2:kind==="ready"?3:1],kind==="ready"?"https://www.crelavo.com/dashboard/business":"https://www.crelavo.com/business?lang="+lang,"Crelavo Business · business@crelavo.com"].join("\n\n")};
}
export function priority(stage:string,domain:string,branches=1){
 if(["lost","won_reported","do_not_contact"].includes(stage))return 0;
 const base=stage==="negotiation"?80:stage==="quote"?70:stage==="inquiry"?60:stage==="reviewed"?40:20;
 return Math.min(100,base+(domain?10:0)+Math.min(20,5*Math.max(0,branches-1)));
}
export function threadState(rows:{direction:string;receivedAt:string}[]){
 const sorted=rows.filter(x=>Number.isFinite(Date.parse(x.receivedAt))).sort((a,b)=>Date.parse(a.receivedAt)-Date.parse(b.receivedAt));
 const last=sorted[sorted.length-1];
 if(!last)return "Tarih bilgisi yok";
 if(last.direction==="inbound")return sorted.some(x=>x.direction==="outbound")?"Yanıt geldi · inceleyin":"Gelen talep";
 return Date.now()-Date.parse(last.receivedAt)>=72*3600000?"72 saat geçti · takip iznini kontrol edin":"Yanıt bekleniyor";
}