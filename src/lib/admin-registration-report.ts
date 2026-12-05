// Count actual Auth accounts once, not visits or later profile creation timestamps.
type Account={id:string;email?:string|null;created_at:string;email_confirmed_at?:string|null;last_sign_in_at?:string|null;is_anonymous?:boolean;app_metadata?:Record<string,unknown>};
type Profile={id:string;role?:string|null;full_name?:string|null};
export function registrationDay(value:Date|string){const d=new Date(value);if(!Number.isFinite(d.getTime()))throw Error("invalid_registration_date");return new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(d)}
export function registrationReport(accounts:Account[],profiles:Profile[],adminEmails:string[],days:1|7|30,now=new Date(),page=1){
 const map=new Map(profiles.map(p=>[p.id,p])),admins=new Set(adminEmails.map(x=>x.trim().toLowerCase()).filter(Boolean)),today=registrationDay(now);
 const keys=Array.from({length:30},(_,i)=>new Date(Date.parse(today+"T00:00:00Z")-i*86400000).toISOString().slice(0,10));
 const unique=new Map(accounts.map(a=>[a.id,a]));
 const members=[...unique.values()].filter(a=>!a.is_anonymous&&map.get(a.id)?.role?.toLowerCase()!=="admin"&&!admins.has((a.email??"").toLowerCase())).map(a=>({id:a.id,email:a.email??null,name:map.get(a.id)?.full_name??null,registeredAt:a.created_at,day:registrationDay(a.created_at),confirmed:!!a.email_confirmed_at,provider:typeof a.app_metadata?.provider==="string"?a.app_metadata.provider:"unknown",lastSignIn:a.last_sign_in_at??null})).sort((a,b)=>Date.parse(b.registeredAt)-Date.parse(a.registeredAt)||a.id.localeCompare(b.id));
 const daily=keys.map(date=>({date,count:members.filter(x=>x.day===date).length}));
 const selected=members.filter(x=>keys.slice(0,days).includes(x.day)),pageSize=50;
 return {updatedAt:now.toISOString(),timeZone:"Europe/Istanbul",days,totalMembers:members.length,today:daily[0].count,yesterday:daily[1].count,last7:daily.slice(0,7).reduce((s,x)=>s+x.count,0),last30:daily.reduce((s,x)=>s+x.count,0),selectedCount:selected.length,daily:daily.slice(0,days),page,pageSize,users:selected.slice((page-1)*pageSize,page*pageSize)};
}
