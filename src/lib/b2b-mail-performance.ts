export const periods=["today","7d","30d"] as const;
export type MailPeriod=typeof periods[number];
export type MailCounters={reservedTotal:number|null;accepted:number|null;failed:number|null;blocked:number|null;unresolved:number|null;deliveryTracked:number|null;deliveryUntracked:number|null;delayed:number|null;delivered:number|null;deliveryFailed:number|null;bounced:number|null;complained:number|null;suppressed:number|null};
export function mailPeriodBounds(period:MailPeriod,day:string){
 const days=period==="today"?1:period==="7d"?7:30;
 const start=new Date(Date.parse(day+"T00:00:00Z")-(days-1)*86400000).toISOString().slice(0,10);
 return {start,end:day,days};
}
export const mailMetrics=[
 ["reservedTotal","Toplam rezervasyon"],["accepted","Sağlayıcı kabulü"],["failed","Gönderim hatası"],["blocked","Yerel engel"],["unresolved","Sonuçsuz rezervasyon"],["deliveryTracked","Olay kaydı bulunan"],["deliveryUntracked","Teslimat durumu bilinmeyen"],["delayed","Teslimat gecikmesi"],["delivered","Teslim edildi"],["deliveryFailed","Teslimat hatası"],["bounced","Geri dönen"],["complained","Spam şikâyeti"],["suppressed","Sağlayıcı engeli"]
] as const;
export type MailReport={period:MailPeriod;start:string;end:string;days:number;business:MailCounters;space:MailCounters};
export function sumCounts(a:number|null,b:number|null){return a===null||b===null?null:a+b}
