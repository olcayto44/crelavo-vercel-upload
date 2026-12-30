import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {researchDay} from "@/lib/b2b-calendar";
import {mailPeriodBounds,periods,type MailPeriod,type MailCounters} from "@/lib/b2b-mail-performance";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=30;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 const a=await requireAdminPermission(req,"owner");
 if(!a.ok||a.context.source!=="env-session")return reply({error:"Sahip oturumu gerekli."},403);
 const raw=new URL(req.url).searchParams.get("period")??"today";
 if(!periods.includes(raw as MailPeriod))return reply({error:"Geçersiz tarih aralığı."},400);
 const period=raw as MailPeriod,bounds=mailPeriodBounds(period,researchDay());
 const db=(()=>{try{return supabaseAdmin()}catch{return null}})();
 type Table="b2b_email_queue"|"b2b_space_campaign_queue";
 async function count(table:Table,field?:"state"|"delivery_status",value?:string){
  try{
   if(!db)return null;
   const q=db.from(table).select("id",{count:"exact",head:true}).gte("send_day",bounds.start).lte("send_day",bounds.end);
   if(field==="delivery_status"){q.eq("state","accepted");if(value==="tracked")q.not("delivery_status","is",null);else if(value)q.eq(field,value);}else if(field&&value)q.eq(field,value);
   const r=await q.abortSignal(AbortSignal.timeout(12000));
   return !r.error&&typeof r.count==="number"&&Number.isSafeInteger(r.count)&&r.count>=0?r.count:null;
  }catch{return null;}
 }
 async function read(table:Table):Promise<MailCounters>{
  const [reservedTotal,accepted,failed,blocked,unresolved]=await Promise.all([
   count(table),count(table,"state","accepted"),count(table,"state","failed"),count(table,"state","blocked"),count(table,"state","reserved")
  ]);
  // Coverage is explicit: an accepted record without a signed event is unknown, not delivered.
  const deliveryTracked=reservedTotal!==null?await count(table,"delivery_status","tracked"):null;
  const deliveryUntracked=accepted!==null&&deliveryTracked!==null&&deliveryTracked<=accepted?accepted-deliveryTracked:null;
  const [delayed,delivered,deliveryFailed,bounced,complained,suppressed]=deliveryTracked!==null&&(deliveryTracked>0||accepted===0)?
   await Promise.all(["delayed","delivered","failed","bounced","complained","suppressed"].map(s=>count(table,"delivery_status",s))):[null,null,null,null,null,null];
  return {reservedTotal,accepted,failed,blocked,unresolved,deliveryTracked,deliveryUntracked,delayed,delivered,deliveryFailed,bounced,complained,suppressed};
 }
 const [business,space]=await Promise.all([read("b2b_email_queue"),read("b2b_space_campaign_queue")]);
 return reply({period,...bounds,business,space});
}
